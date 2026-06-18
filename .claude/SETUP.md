# Portfolio Deployment — Setup & Maintenance

Your personal portfolio: an **Astro static site** served by a **Docker NGINX container** on a Raspberry Pi, exposed through a **Cloudflare Tunnel**. Builds run in **GitHub Actions** and images are published to **GHCR**; **Watchtower** on the Pi pulls and applies new images automatically.

The workflow you wanted: **edit locally → `git push` → site updates on its own.** No SSH-and-edit.

---

## Architecture

```
  you: git push (main)
        │
        ▼
  GitHub Actions ── builds arm64 image ──▶ GHCR (ghcr.io/avelarj/portfolio:latest)
                                                │
                                                ▼  Watchtower polls every 2 min
                          Raspberry Pi: pulls new image, recreates "nginx" container
                                                │
                                                ▼
                   cloudflared tunnel ──▶ nginx container (host :80)
                                                │
                                                ▼
                                  Cloudflare edge ──▶ your domain
```

There is **no host NGINX** in the path (the stuff under `/etc/nginx` on the Pi is unused). Cloudflare terminates TLS at its edge and the tunnel carries traffic to the container on port 80 — you never expose a public port or manage origin certs.

---

## Where everything lives

**In the GitHub repo `AvelarJ/portfolio`** (root = the Astro project):

| File | Purpose |
|------|---------|
| `Dockerfile` | Multi-stage build: Node builds the static site (natively, via `--platform=$BUILDPLATFORM`), NGINX serves it. |
| `nginx.conf` | Container-internal NGINX config (security headers + SPA fallback + gzip). Baked into the image. |
| `.github/workflows/deploy.yml` | On push to `main`: build arm64 image, push to GHCR (`:latest` and `:<sha>`). |
| `package.json` / `package-lock.json` | App deps. `npm ci` requires the lockfile committed and in sync. |
| `.dockerignore` | Keep `node_modules`, `dist`, `.git`, etc. out of the build context. |

**On the Pi at `~/ja-portfolio`:**

| File | Purpose |
|------|---------|
| `docker-compose.yml` | Pulls the GHCR image and runs `nginx` (`:80`) + `watchtower`. **No local build.** |
| `~/.docker/config.json` | GHCR pull credentials (from `docker login`), mounted into Watchtower. |
| `build.sh`, `stop.sh`, `astro/`, `nginx/` | Legacy from the old build-on-Pi flow. Not used anymore; safe to keep as fallback or delete. |

---

## Day-to-day: shipping a change

1. Edit the site locally in the repo.
2. Commit and push to `main`:
   ```bash
   git add -A && git commit -m "Update X" && git push
   ```
3. GitHub Actions builds and pushes the image (~2–3 min). Watch it in the repo's **Actions** tab.
4. Watchtower on the Pi pulls the new image within its 2-minute poll and recreates the container. Done.

**Want it live immediately** (skip the poll wait)? On the Pi:
```bash
cd ~/ja-portfolio && docker compose pull && docker compose up -d
```

---

## Monitoring & health

```bash
cd ~/ja-portfolio
docker compose ps                 # both containers Up; nginx should be (healthy)
docker compose logs -f nginx      # access/error logs
docker compose logs -f watchtower # shows when it checks for / applies updates
curl -I http://localhost:80       # expect HTTP/1.1 200 OK
```

- `nginx` should reach **`(healthy)`** a few seconds after start (the image has a healthcheck).
- `watchtower` should sit at **`Up`**, not `Restarting`. A restart loop almost always means it can't read GHCR creds — see Troubleshooting.

---

## Rollback

Every build is also tagged with its commit SHA, so you can pin any past version.

1. Find the SHA you want — the green run in the **Actions** tab, or the package's version list at `github.com/AvelarJ?tab=packages`.
2. On the Pi, edit `~/ja-portfolio/docker-compose.yml`:
   ```yaml
   image: ghcr.io/avelarj/portfolio:<old-sha>
   ```
3. Apply and **stop Watchtower from overwriting it** (otherwise it'll pull `:latest` back):
   ```bash
   docker compose up -d nginx
   docker stop watchtower        # or remove the watchtower label from nginx temporarily
   ```
4. When ready to resume normal flow, set the image back to `:latest`, `docker compose up -d`, and start Watchtower again.

The fix-forward alternative (usually better): revert the commit and `git push` — CI rebuilds `:latest` and Watchtower deploys it.

---

## Maintenance

**Disk space.** Old images accumulate on the Pi. Watchtower's `--cleanup` removes the previous image after each update, but periodically run:
```bash
docker image prune -f        # remove dangling images
docker system df             # see what Docker is using
```

**Updating the base images.** `Dockerfile` pins `node:22-alpine` and `nginx:1.27-alpine`. Bump these occasionally for security patches, push, and CI rebuilds. Watchtower also auto-updates its own image and any pulled tags it watches.

**GHCR token rotation.** The Pi's `read:packages` PAT (used by `docker login`) expires per the expiry you set. When it does, Watchtower can't pull and logs auth errors. Re-login with a fresh token:
```bash
read -s GHCR_PAT
echo "$GHCR_PAT" | docker login ghcr.io -u AvelarJ --password-stdin
docker compose restart watchtower
```
Consider a long expiry or a calendar reminder. (Making the GHCR package **public** removes the need for Pi-side creds entirely — then you can drop the `config.json` volume from the compose file.)

**Cloudflare Tunnel.** The `cloudflared` connection is independent of this pipeline; deploys don't touch it. If the site is unreachable but `curl localhost:80` works on the Pi, the tunnel — not the container — is the problem. Check however you run it (`systemctl status cloudflared` if it's a service, or the process you started).

**Reboots.** Both containers use `restart: unless-stopped`, so they come back after a Pi reboot. Confirm `cloudflared` is also set to start on boot.

---

## Troubleshooting

| Symptom | Likely cause / fix |
|---------|--------------------|
| CI fails: `repository name must be lowercase` | GHCR needs lowercase. The workflow already lowercases the owner; ensure you didn't hardcode `AvelarJ` in a tag. |
| CI hangs/`qemu: uncaught target signal 4 (Illegal instruction)` on `npm ci` | Node was emulating arm64. Fixed by `FROM --platform=$BUILDPLATFORM node:22-alpine AS build` — the build stage must run on the runner's native arch. |
| CI fails: `npm ci` lockfile error | `package-lock.json` missing or out of sync. Run `npm install` locally, commit the lockfile. |
| CI fails: `astro: not found` / permission denied at build | Add `RUN chmod -R +x ./node_modules/.bin` before `npm run build` in the Dockerfile. |
| Pi: `container name "/watchtower" is already in use` | Orphan container from an earlier run. `docker rm -f watchtower` (and `portfolio` if present), then `docker compose up -d`. |
| `watchtower` stuck `Restarting` | Can't read GHCR creds. Confirm `cat ~/.docker/config.json` has a `ghcr.io` entry; re-`docker login` and `docker compose restart watchtower`. |
| New push doesn't go live | Check Actions is green and the image SHA updated in GHCR; check `docker compose logs watchtower` for pull errors; or force `docker compose pull && docker compose up -d`. |
| Site down but `curl localhost:80` returns 200 | Problem is the Cloudflare Tunnel, not the container. |

---

## Quick command reference

```bash
# Deploy now (skip Watchtower poll)
cd ~/ja-portfolio && docker compose pull && docker compose up -d

# Status & logs
docker compose ps
docker compose logs -f nginx
docker compose logs -f watchtower

# Restart just the web container
docker compose restart se-integrations-nginx

# Refresh GHCR credentials
read -s GHCR_PAT && echo "$GHCR_PAT" | docker login ghcr.io -u AvelarJ --password-stdin

# Clean up old images
docker image prune -f
```
