import type { CreatorInfo } from '../../utils/types'

export function parseYouTube(): CreatorInfo | null {
  const url = window.location.href

  // Video watch page — extract channel from owner renderer
  if (url.includes('/watch')) {
    const channelLink =
      document.querySelector<HTMLAnchorElement>('ytd-video-owner-renderer a.yt-simple-endpoint') ||
      document.querySelector<HTMLAnchorElement>('#owner-name a') ||
      document.querySelector<HTMLAnchorElement>('ytd-channel-name a')

    if (!channelLink) return null

    const displayName = channelLink.textContent?.trim() ?? ''
    const handle = extractYouTubeHandle(channelLink.href) ?? displayName.replace(/\s+/g, '_')
    const avatar = document.querySelector<HTMLImageElement>(
      'ytd-video-owner-renderer img, #owner img',
    )?.src

    return {
      platform: 'youtube',
      handle,
      displayName,
      profilePicUrl: avatar,
      pageUrl: url,
    }
  }

  // Channel page — /@handle or /c/handle or /channel/UCxxx
  const handleFromUrl = extractYouTubeHandle(url)
  if (handleFromUrl) {
    const displayName =
      document.querySelector<HTMLElement>('#channel-name, ytd-channel-name yt-formatted-string')
        ?.textContent?.trim() ?? handleFromUrl
    const avatar = document.querySelector<HTMLImageElement>('#avatar img, #channel-header img')?.src

    return {
      platform: 'youtube',
      handle: handleFromUrl,
      displayName,
      profilePicUrl: avatar,
      pageUrl: url,
    }
  }

  return null
}

function extractYouTubeHandle(href: string): string | null {
  const atMatch = href.match(/\/@([^/?&#]+)/)
  if (atMatch) return atMatch[1]

  const cMatch = href.match(/\/c\/([^/?&#]+)/)
  if (cMatch) return cMatch[1]

  return null
}
