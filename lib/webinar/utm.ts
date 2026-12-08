export type UtmParams = {
  source: string
  medium: string
  campaign: string
  content: string
  term: string
}

type SearchParams = Record<string, string | string[] | undefined>

export function pickUtmParams(params: SearchParams): UtmParams {
  const read = (key: string) => {
    const value = params[key]
    const first = Array.isArray(value) ? value[0] : value
    return (first ?? '').slice(0, 200)
  }

  return {
    source: read('utm_source'),
    medium: read('utm_medium'),
    campaign: read('utm_campaign'),
    content: read('utm_content'),
    term: read('utm_term'),
  }
}
