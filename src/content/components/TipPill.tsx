import React from 'react'
import type { CreatorInfo } from '../../utils/types'

interface Props {
  creator: CreatorInfo
  onClick: () => void
}

const PLATFORM_LABELS: Record<string, string> = {
  youtube: 'YouTube',
  twitter: 'X',
  spotify: 'Spotify',
  substack: 'Substack',
}

export function TipPill({ creator, onClick }: Props) {
  const initial = creator.displayName.charAt(0).toUpperCase()
  const label = PLATFORM_LABELS[creator.platform] ?? creator.platform

  return (
    <button className="tip-pill" onClick={onClick} title={`Tip ${creator.displayName} on Bags`}>
      <span className="tip-pill__avatar">
        {creator.profilePicUrl ? (
          <img
            src={creator.profilePicUrl}
            alt={creator.displayName}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            onError={(e) => {
              ;(e.currentTarget as HTMLImageElement).style.display = 'none'
            }}
          />
        ) : (
          initial
        )}
      </span>
      <span style={{ color: '#fff', fontSize: 13, fontWeight: 600 }}>
        TIP @{creator.handle}
      </span>
      <span className="tip-pill__dot" title="Bags is active on this page" />
    </button>
  )
}
