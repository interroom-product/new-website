import { z } from 'zod'

const optionalText = z.string().trim().max(200).optional().default('')

export const registrationSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().email().max(320),
  marketingConsent: z.boolean(),
  startedAt: z.number().int().positive(),
  website: z.string().max(200).optional().default(''),
  referrer: z.string().max(2048).optional().default(''),
  utm: z
    .object({
      source: optionalText,
      medium: optionalText,
      campaign: optionalText,
      content: optionalText,
      term: optionalText,
    })
    .default({}),
})

export const pollSubmissionSchema = z.object({
  pollId: z.string().min(1).max(64),
  answer: z.string().min(1).max(200),
})

export const engagementSchema = z.object({
  event: z.enum(['started', 'completed', 'cta_clicked']),
})
