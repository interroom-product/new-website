'use client'

import { useId, useRef, useState, type FormEvent } from 'react'
import type { WebinarPoll } from '@/config/webinar'

type PollCardProps = {
  poll: WebinarPoll
  hasAnswered?: boolean
  onSaved?: (pollId: string) => void
}

type PollStatus = 'idle' | 'submitting' | 'saved' | 'error'

export function PollCard({ poll, hasAnswered = false, onSaved }: PollCardProps) {
  const [selectedAnswer, setSelectedAnswer] = useState('')
  const [status, setStatus] = useState<PollStatus>(hasAnswered ? 'saved' : 'idle')
  const submissionInFlightRef = useRef(false)
  const groupId = useId()

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedAnswer || submissionInFlightRef.current) return

    submissionInFlightRef.current = true
    setStatus('submitting')
    const response = await fetch('/api/webinar/poll', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pollId: poll.id, answer: selectedAnswer }),
    }).catch(() => null)

    if (response?.ok) {
      setStatus('saved')
      onSaved?.(poll.id)
    } else {
      setStatus('error')
    }
    submissionInFlightRef.current = false
  }

  return (
    <section aria-labelledby={`${groupId}-question`} className="rounded-2xl border border-white/10 bg-[#151133] p-6">
      <h2 id={`${groupId}-question`} className="text-lg font-semibold text-balance text-white">
        {poll.question}
      </h2>

      {status === 'saved' ? (
        <p role="status" className="mt-3 rounded-lg bg-violet-500/15 px-3 py-2 text-sm text-violet-100">
          Thanks, your answer has been saved.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4">
          <fieldset className="flex flex-col gap-2">
            <legend className="sr-only">{poll.question}</legend>
            {poll.options.map((option) => {
              const inputId = `${groupId}-${option.replace(/\W+/g, '-')}`
              return (
                <label
                  key={option}
                  htmlFor={inputId}
                  className="flex cursor-pointer items-center gap-3 rounded-lg border border-white/10 px-4 py-3 text-violet-100 transition-colors hover:border-violet-400/60 has-[:checked]:border-violet-400 has-[:checked]:bg-violet-500/15"
                >
                  <input
                    id={inputId}
                    type="radio"
                    name={`${groupId}-answer`}
                    value={option}
                    checked={selectedAnswer === option}
                    onChange={() => setSelectedAnswer(option)}
                    className="size-4 accent-violet-500"
                  />
                  <span>{option}</span>
                </label>
              )
            })}
          </fieldset>

          {status === 'error' && (
            <p role="alert" className="text-sm text-red-200">
              We could not save your answer. Please try again.
            </p>
          )}

          <button
            type="submit"
            disabled={!selectedAnswer || status === 'submitting'}
            className="inline-flex h-11 items-center justify-center rounded-lg bg-violet-600 px-5 font-semibold text-white transition-colors hover:bg-violet-500 focus-visible:ring-2 focus-visible:ring-violet-300 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          >
            {status === 'submitting' ? 'Saving…' : 'Submit answer'}
          </button>
        </form>
      )}
    </section>
  )
}
