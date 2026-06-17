# syntax=docker/dockerfile:1

# ---- Build stage: compile the Astro static site ----
# Pin to the builder's NATIVE arch ($BUILDPLATFORM = amd64 on the runner) so
# npm/Node run natively instead of under slow, crash-prone arm64 emulation.
# The output is static HTML/CSS/JS, so it's architecture-independent anyway.
FROM --platform=$BUILDPLATFORM node:22-alpine AS build
WORKDIR /app

# Install deps from lockfile for reproducible builds
COPY package*.json ./
RUN npm ci

# Copy source and build to /app/dist
COPY . .
RUN npm run build

# ---- Serve stage: tiny NGINX image with the static files baked in ----
FROM nginx:1.27-alpine AS serve

# Container-internal NGINX config (static routing, asset caching)
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Static output from the build stage
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -q --spider http://localhost/ || exit 1