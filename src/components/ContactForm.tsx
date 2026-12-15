import React, { useState } from 'react'

const FORMSPREE_ENDPOINT = 'https://formspree.io/f/xlgoegko'

type Status = 'idle' | 'loading' | 'success' | 'error'

export default function ContactForm() {
  const [contact, setContact] = useState('')
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState<Status>('idle')

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (status === 'loading') return

    setStatus('loading')

    try {
      const res = await fetch(FORMSPREE_ENDPOINT, {
        method: 'POST',
        headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: contact, message }),
      })

      if (res.ok) {
        setStatus('success')
      } else {
        setStatus('error')
      }
    } catch {
      setStatus('error')
    }
  }

  const inputClass =
    'w-full border border-border bg-[#0e1216] px-4 py-3 text-sm text-foreground placeholder:text-[#59616b] focus:outline-none focus:border-accent transition-colors'

  if (status === 'success') {
    return (
      <div className="space-y-2">
        <p className="text-sm text-[#7fd99a]">Message sent. I'll be in touch soon.</p>
        <button
          onClick={() => { setContact(''); setMessage(''); setStatus('idle') }}
          className="text-xs text-accent hover:underline underline-offset-4"
        >
          Send another
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 w-full">
      <div className="space-y-1.5">
        <label htmlFor="contact" className="hud-label">
          Your email or contact info
        </label>
        <input
          id="contact"
          name="email"
          type="email"
          required
          placeholder="you@example.com"
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          className={inputClass}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="message" className="hud-label">
          Message
        </label>
        <textarea
          id="message"
          name="message"
          required
          rows={5}
          placeholder="What's on your mind?"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className={`${inputClass} resize-none`}
        />
      </div>

      <div className="flex flex-col items-end gap-2">
        <button type="submit" className="hud-btn" disabled={status === 'loading'}>
          {status === 'loading' ? 'Sending…' : 'Send message →'}
        </button>
        {status === 'error' && (
          <p className="text-xs text-secondary text-right">
            Something went wrong — try emailing directly at{' '}
            <a href="mailto:javelar@uwo.ca" className="text-accent hover:underline underline-offset-4">
              javelar@uwo.ca
            </a>
          </p>
        )}
      </div>
    </form>
  )
}
