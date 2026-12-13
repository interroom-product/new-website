import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getWebinarLead } from '@/lib/webinar/session'
import { RescheduleForm } from '@/components/webinar/reschedule-form'
import { WebinarHeader } from '@/components/webinar/webinar-header'

export const metadata: Metadata = {
  title: 'Change Your Webinar Session | InterRoom',
  robots: { index: false, follow: false },
}

export default async function ReschedulePage() {
  const lead = await getWebinarLead()
  if (!lead?.scheduledStartAt) redirect('/nextplay')

  return (
    <div className="min-h-dvh bg-[#0b0a1f] text-white">
      <WebinarHeader />
      <main className="mx-auto w-full max-w-5xl px-5 py-10 md:px-8 md:py-16">
        <RescheduleForm currentStartMs={Date.parse(lead.scheduledStartAt)} />
      </main>
    </div>
  )
}
