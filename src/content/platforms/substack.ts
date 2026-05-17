import type { CreatorInfo } from '../../utils/types'

export function parseSubstack(): CreatorInfo | null {
  const url = window.location.href
  const hostname = window.location.hostname

  // Pattern: {handle}.substack.com
  const substackMatch = hostname.match(/^([a-zA-Z0-9-]+)\.substack\.com$/)
  if (!substackMatch) return null

  const handle = substackMatch[1]
  if (handle === 'www' || handle === 'substack') return null

  const displayName =
    document.querySelector<HTMLElement>(
      '.publication-name, .navbar-title, [class*="publication"] h1',
    )?.textContent?.trim() ?? handle

  const avatar = document.querySelector<HTMLImageElement>(
    '.publication-logo img, .navbar-logo img',
  )?.src

  return {
    platform: 'substack',
    handle,
    displayName,
    profilePicUrl: avatar,
    pageUrl: url,
  }
}
