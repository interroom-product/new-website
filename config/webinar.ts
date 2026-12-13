export type LearningOutcome = {
  icon: 'compass' | 'target' | 'sparkles'
  title: string
  description: string
}

export type WebinarPoll = {
  id: string
  question: string
  options: string[]
  showAtSeconds: number
}

export type WebinarSchedule = {
  timeZone: string
  /** Grid for the first available session, e.g. 30 starts sessions at :00 and :30. */
  stepMinutes: number
  /** Recurring daily session times in the configured time zone. */
  dailySlots: { hour: number; minute: number }[]
  minimumLeadMinutes: number
  maxDaysAhead: number
}

export type WebinarRecordingVersion = 'legacy' | 'v2'

export type WebinarConfig = {
  title: string
  durationSeconds: number
  schedule: WebinarSchedule
  watchEyebrow: string
  landing: {
    eyebrow: string
    headline: string
    headlineHighlight: string
    subheadline: string
    description: string
    formHeadline: string
    formDescription: string
    formSubmitLabel: string
    formMicrocopy: string
    marketingConsentLabel: string
  }
  learningOutcomes: LearningOutcome[]
  presenter: {
    name: string
    title: string
    /** Public path such as /images/webinar/ash-sheikh.jpg. Leave null to show the placeholder. */
    headshotSrc: string | null
    headshotAlt: string
    biography: string
  }
  video: {
    /** Mux playback ID for the prerecorded webinar. Replace the REPLACE_ placeholder to publish the recording. */
    muxPlaybackId: string
    /** Use a new slot when replacing the recording so historical retention stays isolated. */
    analyticsSlot: number
  }
  polls: WebinarPoll[]
  cta: {
    showAtSeconds: number
    headline: string
    description: string
    buttonLabel: string
    href: string
  }
}

export const webinarConfig: WebinarConfig = {
  title: 'Accelerate Your Job Search',
  durationSeconds: 1959,
  schedule: {
    timeZone: 'America/New_York',
    stepMinutes: 30,
    dailySlots: [
      { hour: 10, minute: 0 },
      { hour: 14, minute: 0 },
      { hour: 19, minute: 0 },
    ],
    minimumLeadMinutes: 1,
    maxDaysAhead: 7,
  },
  watchEyebrow: 'Free Webinar Masterclass',
  landing: {
    eyebrow: 'Free ~35-minute webinar',
    headline: 'Accelerate Your Job Search',
    headlineHighlight: 'Job Search',
    subheadline:
      "Position yourself for high-value roles that pay $150K+ and learn how to stand out in today's competitive job market.",
    description:
      'Join Ash Sheikh, Founder of InterRoom, for a free ~35-minute masterclass on how to strategically position yourself, identify high-value career opportunities, and land more interviews.',
    formHeadline: 'Reserve Your Free Access',
    formDescription: 'Select your preferred webinar time and reserve your free spot.',
    formSubmitLabel: 'Reserve My Free Spot',
    formMicrocopy: '100% free · Recorded masterclass · Scheduled sessions',
    marketingConsentLabel: 'Email me career tips and InterRoom updates (optional)',
  },
  learningOutcomes: [
    {
      icon: 'compass',
      title: 'Define Your Unique Market Positioning',
      description:
        'Identify what makes you valuable in today\'s job market and learn how to communicate your experience in a way that resonates with employers.',
    },
    {
      icon: 'target',
      title: 'Target High-Value Roles That Pay $150K+',
      description:
        'Identify opportunities that align with your skills, experience, and compensation goals so you can focus your job search more effectively.',
    },
    {
      icon: 'sparkles',
      title: 'Stand Out and Land Interviews Faster',
      description:
        'Learn practical strategies to differentiate yourself from other candidates, get noticed by hiring teams, and generate more interview opportunities.',
    },
  ],
  presenter: {
    name: 'Ash Sheikh',
    title: 'Founder of InterRoom',
    headshotSrc: '/images/webinar/ash-sheikh.jpg',
    headshotAlt: 'Ash Sheikh, Founder of InterRoom',
    biography:
      'Ash Sheikh is the founder of InterRoom and a tech industry veteran with over 10 years of experience, including operator roles at Opendoor and other venture-backed companies. Drawing on his experience as both a hiring manager and candidate, he has helped over 280 professionals land career-changing opportunities through a smarter, more strategic approach to the job search.',
  },
  video: {
    muxPlaybackId: '0001nJZUcHKSDibxrcRqYNej01L3DITd6iGF0101JUHse2yY',
    analyticsSlot: 1,
  },
  polls: [
    {
      id: 'job-search-stage',
      question: 'Where are you currently in your job search?',
      options: [
        'Actively applying for jobs',
        'Recently laid off or unemployed',
        'Employed but exploring new opportunities',
        'Looking to make a career transition',
        'Preparing to start my job search',
      ],
      showAtSeconds: 45,
    },
    {
      id: 'biggest-challenge',
      question: 'What is your biggest job search challenge?',
      options: [
        'Identifying the right roles to target',
        'Defining my unique market positioning',
        'Getting responses to my applications',
        'Landing more interviews',
        'Converting interviews into offers',
      ],
      showAtSeconds: 540,
    },
    {
      id: 'target-compensation',
      question: 'What annual compensation are you targeting in your next role?',
      options: ['Under $100K', '$100K to $149K', '$150K to $199K', '$200K to $249K', '$250K+'],
      showAtSeconds: 1345,
    },
  ],
  cta: {
    showAtSeconds: 1800,
    headline: 'Ready to Accelerate Your Job Search?',
    description:
      'Take the next step toward landing your next high-value role. Discover how InterRoom can help you strengthen your positioning, navigate your job search, and prepare for your next opportunity.',
    buttonLabel: 'Book an Intro Call',
    href: 'https://calendly.com/ash-rjc/intro-call-with-ash',
  },
}

export type WebinarRelease = {
  durationSeconds: number
  video: WebinarConfig['video']
  polls: WebinarPoll[]
  cta: WebinarConfig['cta']
}

const legacyPollTimes = [240, 1200, 1800]

export function getWebinarRelease(version: WebinarRecordingVersion): WebinarRelease {
  if (version === 'legacy') {
    return {
      durationSeconds: 60 * 60,
      video: {
        muxPlaybackId: 'buNHVvXEibRUAqg1010101OWZC6q02fP02YG01hS2TOyLiejo',
        analyticsSlot: 0,
      },
      polls: webinarConfig.polls.map((poll, index) => ({ ...poll, showAtSeconds: legacyPollTimes[index] })),
      cta: { ...webinarConfig.cta, showAtSeconds: 1980 },
    }
  }

  return {
    durationSeconds: webinarConfig.durationSeconds,
    video: webinarConfig.video,
    polls: webinarConfig.polls,
    cta: webinarConfig.cta,
  }
}

export const hasMuxPlaybackId = !webinarConfig.video.muxPlaybackId.startsWith('REPLACE_')

export function findWebinarPoll(pollId: string): WebinarPoll | undefined {
  return webinarConfig.polls.find((poll) => poll.id === pollId)
}
