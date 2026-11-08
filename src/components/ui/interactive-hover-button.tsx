'use client'

import React, { useState } from 'react'
import { ArrowRight, Check } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { cn } from '@/lib/utils'

interface InteractiveHoverButtonProps {
  text?: string
  loadingText?: string
  successText?: string
  classes?: string
  href?: string
  target?: string
  rel?: string
  onClick?: () => void
  externalStatus?: 'idle' | 'loading' | 'success'
  type?: 'submit' | 'button' | 'reset'
}

export default function InteractiveHoverButton({
  text = 'Button',
  loadingText = 'Processing...',
  successText = 'Complete!',
  classes,
  href,
  target,
  rel,
  onClick,
  externalStatus,
  type = 'button',
}: InteractiveHoverButtonProps) {
  const [internalStatus, setInternalStatus] = useState<'idle' | 'loading' | 'success'>('idle')
  const status = externalStatus ?? internalStatus
  const isIdle = status === 'idle'

  const handleClick = () => {
    if (href) return
    if (externalStatus !== undefined) return // controlled externally via form
    if (onClick) {
      onClick()
      return
    }
    if (internalStatus !== 'idle') return
    setInternalStatus('loading')
    setTimeout(() => {
      setInternalStatus('success')
      setTimeout(() => setInternalStatus('idle'), 3000)
    }, 2000)
  }

  const className = cn(
    'group bg-background relative flex min-w-40 items-center justify-center overflow-hidden rounded-full border border-border p-2 px-6 font-semibold',
    !href && status === 'loading' && 'px-2',
    classes
  )

  const hoverInner = href || isIdle ? (
    <>
      <span>{text}</span>
      <ArrowRight className="h-4 w-4" />
    </>
  ) : status === 'loading' ? (
    <>
      <div className="border-primary border-t-background h-4 w-4 animate-spin rounded-full border-2" />
      <span className="text-background">{loadingText}</span>
    </>
  ) : (
    <>
      <Check className="h-4 w-4" />
      <span>{successText}</span>
    </>
  )

  const inner = (
    <>
      {/*
        Dot is a direct child of the button (relative + overflow-hidden),
        not nested inside the flex motion.div, so only the button clips it.
        Positioned at left-6 to match the original left-side visual location.
        An invisible spacer in the flex row preserves the layout gap.
      */}
      <div
        className={cn(
          'absolute left-6 top-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-primary transition-all duration-500 group-hover:scale-[50]',
          !href && !isIdle && 'scale-[50]'
        )}
      />
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key="idle"
          className="flex items-center gap-2"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
        >
          {/* Invisible spacer keeps the text in the same position as before */}
          <div className="h-2 w-2 shrink-0" />
          <span
            className={cn(
              'inline-block transition-all duration-500 group-hover:translate-x-20 group-hover:opacity-0',
              !href && !isIdle && 'translate-x-20 opacity-0'
            )}
          >
            {text}
          </span>
          <div
            className={cn(
              'text-primary-foreground absolute top-0 left-0 z-10 flex h-full w-full -translate-x-16 items-center justify-center gap-2 opacity-0 transition-all duration-500 group-hover:translate-x-0 group-hover:opacity-100',
              !href && !isIdle && 'translate-x-0 opacity-100'
            )}
          >
            {hoverInner}
          </div>
        </motion.div>
      </AnimatePresence>
    </>
  )

  if (href) {
    return (
      <motion.a
        href={href}
        target={target}
        rel={rel}
        className={className}
        layout
        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
      >
        {inner}
      </motion.a>
    )
  }

  return (
    <motion.button
      type={type}
      className={className}
      onClick={handleClick}
      layout
      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
    >
      {inner}
    </motion.button>
  )
}
