import type { CreatorInfo } from '../../utils/types'
import { parseYouTube } from './youtube'
import { parseTwitter } from './twitter'
import { parseSpotify } from './spotify'
import { parseSubstack } from './substack'

export function detectCreator(): CreatorInfo | null {
  const host = window.location.hostname

  if (host.includes('youtube.com')) return parseYouTube()
  if (host.includes('x.com') || host.includes('twitter.com')) return parseTwitter()
  if (host.includes('spotify.com')) return parseSpotify()
  if (host.includes('substack.com')) return parseSubstack()

  return null
}
