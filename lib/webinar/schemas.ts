import { z } from 'zod'

const CONTROL_CHARACTERS = /[\u0000-\u001F\u007F]/g
const MARKUP_CHARACTERS = /[<>]/
const LINK_PATTERN = /https?:\/\//i
const EMPTY_UTM = { source: '', medium: '', campaign: '', content: '', term: '' }

function normalizeText(value: string) {
  return value.replace(CONTROL_CHARACTERS, ' ').replace(/\s+/g, ' ').trim()
}

const personNameSchema = z
  .string()
  .max(200)
  .transform(normalizeText)
  .refine(
    (value) => value.length > 0 && value.length <= 100 && !MARKUP_CHARACTERS.test(value) && !LINK_PATTERN.test(value),
    { message: 'Please check your name.' },
  )

/** Tracking values are optional metadata, so invalid input is dropped rather than rejecting the registration. */
const trackingTextSchema = z
  .string()
  .max(500)
  .transform(normalizeText)
  .transform((value) => value.replace(MARKUP_CHARACTERS, '').slice(0, 200))
  .catch('')

const referrerSchema = z
  .string()
  .max(2048)
  .refine((value) => value === '' || /^https?:\/\//i.test(value))
  .catch('')

export const registrationSchema = z.object({
  firstName: personNameSchema,
  lastName: personNameSchema,
  email: z.string().trim().toLowerCase().email().max(320),
  marketingConsent: z.boolean(),
  startedAt: z.number().int().positive(),
  scheduledStartAt: z.number().int().positive(),
  website: z.string().max(200).optional().default(''),
  referrer: referrerSchema,
  utm: z
    .object({
      source: trackingTextSchema,
      medium: trackingTextSchema,
      campaign: trackingTextSchema,
      content: trackingTextSchema,
      term: trackingTextSchema,
    })
    .catch(EMPTY_UTM),
})

export const pollSubmissionSchema = z.object({
  pollId: z.string().min(1).max(64),
  answer: z.string().min(1).max(200),
})

const playbackIntervalSchema = z
  .object({
    startSecond: z.number().int().min(0).max(86_400),
    endSecond: z.number().int().min(1).max(86_400),
  })
  .refine((interval) => interval.endSecond > interval.startSecond, {
    message: 'Invalid playback interval.',
  })
  .refine((interval) => interval.endSecond - interval.startSecond <= 35, {
    message: 'Playback interval is too large.',
  })

const watchProgressSchema = z.object({
  event: z.literal('watch_progress'),
  watchTimeSeconds: z.number().int().min(0).max(86_400),
  lastWatchedSecond: z.number().int().min(0).max(86_400),
  playbackInterval: playbackIntervalSchema.optional(),
})

const engagementEventSchema = z.object({
  event: z.enum(['started', 'completed', 'cta_clicked']),
})

export const engagementSchema = z.discriminatedUnion('event', [
  watchProgressSchema,
  engagementEventSchema,
])
