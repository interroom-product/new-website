import type { WebinarPoll } from '@/config/webinar'
import type { WebinarPollResponse } from '@/lib/webinar/admin-data'

type PollResultsProps = {
  polls: WebinarPoll[]
  responses: WebinarPollResponse[]
}

export function PollResults({ polls, responses }: PollResultsProps) {
  return (
    <section aria-labelledby="poll-results-heading" className="flex flex-col gap-6">
      <h2 id="poll-results-heading" className="text-xl font-semibold text-slate-900">
        Poll results
      </h2>
      <div className="grid gap-6 lg:grid-cols-2">
        {polls.map((poll) => (
          <PollCard key={poll.id} poll={poll} responses={responses.filter((response) => response.pollId === poll.id)} />
        ))}
      </div>
    </section>
  )
}

function PollCard({ poll, responses }: { poll: WebinarPoll; responses: WebinarPollResponse[] }) {
  const total = responses.length

  return (
    <article className="flex flex-col gap-5 rounded-xl border border-slate-200 bg-white p-6">
      <div>
        <h3 className="text-lg font-semibold text-balance text-slate-900">{poll.question}</h3>
        <p className="mt-1 text-sm text-slate-600">{total.toLocaleString('en-US')} responses</p>
      </div>

      <ul className="flex flex-col gap-4">
        {poll.options.map((option) => {
          const count = responses.filter((response) => response.answer === option).length
          const percentage = total === 0 ? 0 : Math.round((count / total) * 100)
          return (
            <li key={option} className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-4 text-sm text-slate-800">
                <span>{option}</span>
                <span className="shrink-0 tabular-nums text-slate-600">
                  {count.toLocaleString('en-US')} ({percentage}%)
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                <div className="h-full rounded-full bg-violet-600" style={{ width: `${percentage}%` }} />
              </div>
            </li>
          )
        })}
      </ul>

      <details className="rounded-lg border border-slate-200">
        <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-slate-700">
          Individual answers ({total.toLocaleString('en-US')})
        </summary>
        {total === 0 ? (
          <p className="px-4 pb-4 text-sm text-slate-500">No responses yet.</p>
        ) : (
          <div className="overflow-x-auto px-4 pb-4">
            <table className="w-full text-left text-sm">
              <thead className="text-slate-500">
                <tr>
                  <th scope="col" className="py-2 pr-4 font-medium">Name</th>
                  <th scope="col" className="py-2 pr-4 font-medium">Email</th>
                  <th scope="col" className="py-2 font-medium">Answer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {responses.map((response) => (
                  <tr key={`${response.leadId}-${response.pollId}`}>
                    <td className="py-2 pr-4">{response.leadName}</td>
                    <td className="py-2 pr-4">{response.email}</td>
                    <td className="py-2">{response.answer}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </details>
    </article>
  )
}
