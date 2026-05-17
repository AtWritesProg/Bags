import type { CreatorInfo } from '../../utils/types'

export function parseSpotify(): CreatorInfo | null {
  const url = window.location.href

  // Artist page: open.spotify.com/artist/{spotifyId}
  const artistMatch = url.match(/open\.spotify\.com\/artist\/([a-zA-Z0-9]+)/)
  if (!artistMatch) return null

  const spotifyId = artistMatch[1]

  // Extract artist name from page title or DOM
  const displayName =
    document.querySelector<HTMLElement>('[data-testid="entityTitle"] h1, .artist-header h1, h1')
      ?.textContent?.trim() ?? 'Unknown Artist'

  const avatar = document.querySelector<HTMLImageElement>(
    '[data-testid="entityImage"] img, .artist-image img',
  )?.src

  // Use the Spotify artist name as the handle (lowercased, underscored)
  const handle = `spotify_${spotifyId}`

  return {
    platform: 'spotify',
    handle,
    displayName,
    profilePicUrl: avatar,
    pageUrl: url,
  }
}
