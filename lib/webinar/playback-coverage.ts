export const PLAYBACK_COVERAGE_SLOT_SECONDS = 90 * 60
export const MAX_PLAYBACK_COVERAGE_SECONDS = 24 * 60 * 60
export const MAX_VERIFIED_INTERVAL_SECONDS = 35

export function getPlaybackCoverageOffset(slot: number, durationSeconds: number) {
  if (
    !Number.isInteger(slot) ||
    slot < 0 ||
    !Number.isInteger(durationSeconds) ||
    durationSeconds < 1 ||
    durationSeconds > PLAYBACK_COVERAGE_SLOT_SECONDS
  ) {
    throw new RangeError('Invalid playback coverage slot or duration.')
  }

  const offset = slot * PLAYBACK_COVERAGE_SLOT_SECONDS
  if (offset + durationSeconds > MAX_PLAYBACK_COVERAGE_SECONDS) {
    throw new RangeError('Playback coverage capacity has been exceeded.')
  }

  return offset
}

export function isPlaybackSecondCovered(coverage: string | null, offset: number, second: number) {
  if (!coverage || !Number.isInteger(second) || second < 0) return false
  return coverage[offset + second] === '1'
}

export function hasPlaybackCoverage(coverage: string | null, offset: number, durationSeconds: number) {
  if (!coverage || durationSeconds < 1) return false
  return coverage.slice(offset, offset + durationSeconds).includes('1')
}

export function getPlaybackCoverageSeconds(coverage: string | null, offset: number, durationSeconds: number) {
  if (!coverage || durationSeconds < 1) return 0
  let coveredSeconds = 0
  const end = Math.min(coverage.length, offset + durationSeconds)
  for (let index = Math.max(0, offset); index < end; index += 1) {
    if (coverage[index] === '1') coveredSeconds += 1
  }
  return coveredSeconds
}

export function isPlaybackCoverageComplete(coverage: string | null, offset: number, durationSeconds: number) {
  return getPlaybackCoverageSeconds(coverage, offset, durationSeconds) >= Math.ceil(durationSeconds * 0.9)
}

export function getFirstCoveredPlaybackSecond(coverage: string | null, offset: number, durationSeconds: number) {
  if (!coverage || durationSeconds < 1) return null
  const end = Math.min(coverage.length, offset + durationSeconds)
  for (let index = Math.max(0, offset); index < end; index += 1) {
    if (coverage[index] === '1') return index - offset
  }
  return null
}

export function getFurthestCoveredSecond(coverage: string | null, offset: number, durationSeconds: number) {
  if (!coverage || durationSeconds < 1) return 0
  return Math.max(0, coverage.slice(offset, offset + durationSeconds).lastIndexOf('1'))
}

export function createPlaybackTimeline(durationSeconds: number, intervalSeconds = 5 * 60) {
  const timeline: number[] = []
  for (let second = 0; second < durationSeconds; second += intervalSeconds) timeline.push(second)
  if (timeline.at(-1) !== durationSeconds) timeline.push(durationSeconds)
  return timeline
}

export function formatPlaybackTime(seconds: number) {
  const wholeSeconds = Math.max(0, Math.floor(seconds))
  const minutes = Math.floor(wholeSeconds / 60)
  const remainingSeconds = wholeSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`
}

export type PlaybackInterval = { startSeconds: number; endSeconds: number; label: string }

export function createPlaybackIntervals(durationSeconds: number, intervalSeconds = 5 * 60): PlaybackInterval[] {
  const intervals: PlaybackInterval[] = []
  for (let start = 0; start < durationSeconds; start += intervalSeconds) {
    const end = Math.min(start + intervalSeconds, durationSeconds)
    intervals.push({ startSeconds: start, endSeconds: end, label: `${formatPlaybackTime(start)}–${formatPlaybackTime(end)}` })
  }
  return intervals
}

export function hasPlaybackCoverageInRange(coverage: string | null, offset: number, startSecond: number, endSecond: number) {
  if (!coverage) return false
  return coverage.slice(offset + startSecond, offset + endSecond).includes('1')
}
