import type { CreatorInfo } from '../../utils/types'

export function parseTwitter(): CreatorInfo | null {
  const url = window.location.href
  const pathname = window.location.pathname

  // Skip non-profile pages
  const reserved = new Set([
    '',
    '/',
    '/home',
    '/explore',
    '/notifications',
    '/messages',
    '/bookmarks',
    '/lists',
    '/search',
    '/i',
    '/settings',
  ])
  if (reserved.has(pathname) || pathname.startsWith('/i/') || pathname.startsWith('/search')) {
    return null
  }

  // Profile page: x.com/@handle or x.com/handle
  // Tweet page:   x.com/handle/status/xxx
  const pathParts = pathname.split('/').filter(Boolean)
  if (pathParts.length === 0) return null

  const handle = pathParts[0]
  if (handle.length < 1 || handle.length > 50) return null
  if (/[^a-zA-Z0-9_]/.test(handle)) return null

  // Extract display name and avatar from DOM
  const displayNameEl = document.querySelector<HTMLElement>(
    '[data-testid="UserName"] span:first-child, [data-testid="UserProfileHeader_Items"] ~ div h1 span',
  )
  const displayName = displayNameEl?.textContent?.trim() || `@${handle}`

  const avatar = document.querySelector<HTMLImageElement>(
    '[data-testid="UserAvatar-Container"] img, [data-testid="UserAvatars"] img',
  )?.src

  return {
    platform: 'twitter',
    handle,
    displayName,
    profilePicUrl: avatar,
    pageUrl: url,
  }
}
