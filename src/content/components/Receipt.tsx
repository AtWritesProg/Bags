import React from 'react'
import type { CreatorInfo, BagsCoin } from '../../utils/types'

interface Props {
  creator: CreatorInfo
  coin: BagsCoin | null
  isGenesis: boolean
  genesisSlot?: number
  txSignature: string
  solAmount: number
  onClose: () => void
}

export function Receipt({ creator, coin, isGenesis, genesisSlot, txSignature, solAmount, onClose }: Props) {
  const solscanUrl = `https://solscan.io/tx/${txSignature}`
  const shortSig = `${txSignature.slice(0, 8)}…${txSignature.slice(-6)}`

  const tweetText = isGenesis
    ? `I just minted @${creator.handle}'s bag on @bagsfm — Genesis #${genesisSlot ?? '?'} forever 🛍️\n\nBe the next — ${window.location.href}`
    : `I just tipped @${creator.handle} on @bagsfm — ${solAmount} SOL 🛍️\n\nJoin the bag — ${window.location.href}`

  const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`

  return (
    <div className="receipt-card">
      <div className="receipt-card__icon">{isGenesis ? '🏆' : '🛍️'}</div>
      <div className="receipt-card__title">
        {isGenesis ? 'Bag Minted!' : 'Tip Sent!'}
      </div>
      <div className="receipt-card__subtitle">
        {isGenesis
          ? `You're Genesis #${genesisSlot ?? '?'} for @${creator.handle} — forever`
          : `${solAmount} SOL → @${creator.handle}`}
      </div>

      <div className="receipt-card__details">
        <div className="receipt-row">
          <span className="receipt-row__label">Creator</span>
          <span className="receipt-row__value">@{creator.handle}</span>
        </div>
        <div className="receipt-row">
          <span className="receipt-row__label">Amount</span>
          <span className="receipt-row__value">{solAmount} SOL</span>
        </div>
        {coin && (
          <div className="receipt-row">
            <span className="receipt-row__label">Coin</span>
            <span className="receipt-row__value">${coin.symbol}</span>
          </div>
        )}
        {isGenesis && genesisSlot && (
          <div className="receipt-row">
            <span className="receipt-row__label">Genesis Slot</span>
            <span className="receipt-row__value" style={{ color: '#a78bfa' }}>#{genesisSlot}</span>
          </div>
        )}
        <div className="receipt-row">
          <span className="receipt-row__label">Transaction</span>
          <a className="tx-link" href={solscanUrl} target="_blank" rel="noreferrer">
            {shortSig}
          </a>
        </div>
      </div>

      <a className="tweet-btn" href={tweetUrl} target="_blank" rel="noreferrer">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.746l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
        </svg>
        Tweet this
      </a>

      <button
        onClick={onClose}
        style={{ background: 'none', border: 'none', color: '#555', fontSize: 13, cursor: 'pointer', marginTop: 4 }}
      >
        Close
      </button>
    </div>
  )
}
