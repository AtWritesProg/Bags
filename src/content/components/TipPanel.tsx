import React, { useCallback, useEffect, useReducer } from 'react'
import type { BagsCoin, BridgeMessage, BridgeResponse, CreatorInfo, TipState } from '../../utils/types'
import { Receipt } from './Receipt'

interface Props {
  creator: CreatorInfo
  onClose: () => void
}

type Action =
  | { type: 'SET_COIN'; coin: BagsCoin | null }
  | { type: 'SET_WALLET'; address: string }
  | { type: 'SET_AMOUNT'; amount: number }
  | { type: 'SET_STATUS'; status: TipState['status']; error?: string }
  | { type: 'SET_SUCCESS'; txSignature: string; isGenesis: boolean; genesisSlot?: number }

function reducer(state: TipState, action: Action): TipState {
  switch (action.type) {
    case 'SET_COIN':
      return { ...state, coin: action.coin, status: 'ready' }
    case 'SET_WALLET':
      return { ...state, walletAddress: action.address }
    case 'SET_AMOUNT':
      return { ...state, solAmount: action.amount }
    case 'SET_STATUS':
      return { ...state, status: action.status, error: action.error }
    case 'SET_SUCCESS':
      return {
        ...state,
        status: 'success',
        txSignature: action.txSignature,
        isGenesis: action.isGenesis,
        genesisSlot: action.genesisSlot,
      }
    default:
      return state
  }
}

const PRESET_AMOUNTS = [0.01, 0.05, 0.1, 0.5]
const PLATFORM_LABELS: Record<string, string> = {
  youtube: 'YouTube',
  twitter: 'X / Twitter',
  spotify: 'Spotify',
  substack: 'Substack',
}

let bridgeMsgId = 0
const pendingBridgeCalls = new Map<string, (response: BridgeResponse) => void>()

function sendBridge(type: string, payload?: unknown): Promise<BridgeResponse> {
  return new Promise((resolve) => {
    const id = String(++bridgeMsgId)
    pendingBridgeCalls.set(id, resolve)
    const msg: BridgeMessage = { __tip__: true, id, type, payload }
    window.postMessage(msg, '*')
    setTimeout(() => {
      if (pendingBridgeCalls.has(id)) {
        pendingBridgeCalls.delete(id)
        resolve({ __tip__: true, id, type: 'TIMEOUT', error: 'Request timed out' })
      }
    }, 30_000)
  })
}

window.addEventListener('message', (event) => {
  if (event.source !== window) return
  const msg = event.data as BridgeResponse
  if (!msg?.__tip__ || !msg.id) return
  const resolver = pendingBridgeCalls.get(msg.id)
  if (resolver) {
    pendingBridgeCalls.delete(msg.id)
    resolver(msg)
  }
})

export function TipPanel({ creator, onClose }: Props) {
  const [state, dispatch] = useReducer(reducer, {
    status: 'loading_coin',
    solAmount: 0.05,
    creator,
  })

  // Load coin info and auto-detect wallet on mount
  useEffect(() => {
    chrome.storage.local.get(['defaultSolAmount'], (result) => {
      const defaultAmount = Number(result?.defaultSolAmount)
      if (!Number.isNaN(defaultAmount) && defaultAmount > 0) {
        dispatch({ type: 'SET_AMOUNT', amount: defaultAmount })
      }
    })

    chrome.runtime.sendMessage(
      { type: 'CHECK_COIN', handle: creator.handle, platform: creator.platform },
      (response) => {
        if (response?.ok) {
          dispatch({ type: 'SET_COIN', coin: response.coin })
        } else {
          dispatch({ type: 'SET_COIN', coin: null })
        }
      },
    )

    // Silently probe for connected wallet
    sendBridge('GET_WALLET_ADDRESS').then((res) => {
      const addr = (res.payload as { address?: string })?.address
      if (addr) dispatch({ type: 'SET_WALLET', address: addr })
    })
  }, [creator.handle, creator.platform])

  const connectWallet = useCallback(async () => {
    dispatch({ type: 'SET_STATUS', status: 'wallet_connecting' })
    const res = await sendBridge('CONNECT_WALLET')
    if (res.error) {
      dispatch({ type: 'SET_STATUS', status: 'ready', error: res.error })
    } else {
      const addr = (res.payload as { address: string }).address
      dispatch({ type: 'SET_WALLET', address: addr })
      dispatch({ type: 'SET_STATUS', status: 'ready' })
    }
  }, [])

  const submitTip = useCallback(async () => {
    if (!state.walletAddress) {
      await connectWallet()
      return
    }

    dispatch({ type: 'SET_STATUS', status: 'building_tx' })

    const msgType = state.coin ? 'BUILD_SWAP_TX' : 'BUILD_MINT_TX'
    const msgPayload = state.coin
      ? { mint: state.coin.mint, walletAddress: state.walletAddress, solAmount: state.solAmount }
      : { creator, walletAddress: state.walletAddress, solAmount: state.solAmount }

    chrome.runtime.sendMessage({ type: msgType, ...msgPayload }, async (buildRes) => {
      if (!buildRes?.ok) {
        dispatch({ type: 'SET_STATUS', status: 'error', error: buildRes?.error ?? 'Failed to build transaction' })
        return
      }

      dispatch({ type: 'SET_STATUS', status: 'signing' })

      const signRes = await sendBridge('SIGN_AND_SEND', { txBase64: buildRes.transaction })

      if (signRes.error) {
        dispatch({ type: 'SET_STATUS', status: 'error', error: signRes.error })
        return
      }

      const signPayload = signRes.payload as { signature?: string; signedTxBase64?: string; needsBroadcast?: boolean }

      if (signPayload.needsBroadcast && signPayload.signedTxBase64) {
        dispatch({ type: 'SET_STATUS', status: 'broadcasting' })
        chrome.runtime.sendMessage(
          { type: 'BROADCAST_TX', signedTx: signPayload.signedTxBase64 },
          (broadcastRes) => {
            if (!broadcastRes?.ok) {
              dispatch({ type: 'SET_STATUS', status: 'error', error: broadcastRes?.error ?? 'Broadcast failed' })
              return
            }
            chrome.runtime.sendMessage({
              type: 'SAVE_RECENT_TIP',
              handle: creator.handle,
              platform: creator.platform,
              txSignature: broadcastRes.signature,
              solAmount: state.solAmount,
              isGenesis: !state.coin,
            })
            dispatch({
              type: 'SET_SUCCESS',
              txSignature: broadcastRes.signature,
              isGenesis: !state.coin,
              // TODO: replace hardcoded slot when mint endpoint returns actual genesis index.
              genesisSlot: 1,
            })
          },
        )
      } else if (signPayload.signature) {
        chrome.runtime.sendMessage({
          type: 'SAVE_RECENT_TIP',
          handle: creator.handle,
          platform: creator.platform,
          txSignature: signPayload.signature,
          solAmount: state.solAmount,
          isGenesis: !state.coin,
        })
        dispatch({
          type: 'SET_SUCCESS',
          txSignature: signPayload.signature,
          isGenesis: !state.coin,
          // TODO: replace hardcoded slot when mint endpoint returns actual genesis index.
          genesisSlot: 1,
        })
      } else {
        dispatch({ type: 'SET_STATUS', status: 'error', error: 'No signature returned from wallet' })
      }
    })
  }, [state.walletAddress, state.coin, state.solAmount, creator, connectWallet])

  const isLoading = [
    'loading_coin',
    'wallet_connecting',
    'building_tx',
    'signing',
    'broadcasting',
  ].includes(state.status)

  const loadingLabel: Record<string, string> = {
    loading_coin: 'Checking coin…',
    wallet_connecting: 'Connecting wallet…',
    building_tx: 'Building transaction…',
    signing: 'Sign in Phantom…',
    broadcasting: 'Broadcasting…',
  }

  return (
    <div className="tip-panel">
      {/* Header */}
      <div className="tip-panel__header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#7c3aed" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 2 3 6l9 14 9-14-3-4z"/>
            <path d="M3 6h18"/>
            <path d="m12 2 3 4-3 14-3-14 3-4z"/>
          </svg>
          <span style={{ color: '#fff', fontSize: 15, fontWeight: 700 }}>TIP</span>
        </div>
        <button className="tip-panel__close" onClick={onClose}>✕</button>
      </div>

      {/* Body */}
      <div className="tip-panel__body">
        {state.status === 'success' && state.txSignature ? (
          <Receipt
            creator={creator}
            coin={state.coin ?? null}
            isGenesis={state.isGenesis ?? false}
            genesisSlot={state.genesisSlot}
            txSignature={state.txSignature}
            solAmount={state.solAmount}
            onClose={onClose}
          />
        ) : (
          <>
            {/* Creator card */}
            <div className="creator-card">
              <div className="creator-card__avatar">
                {creator.profilePicUrl ? (
                  <img
                    src={creator.profilePicUrl}
                    alt={creator.displayName}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none' }}
                  />
                ) : (
                  creator.displayName.charAt(0).toUpperCase()
                )}
              </div>
              <div className="creator-card__info">
                <h3>{creator.displayName}</h3>
                <p>@{creator.handle} · {PLATFORM_LABELS[creator.platform]}</p>
                {state.status === 'loading_coin' ? (
                  <span style={{ color: '#555', fontSize: 12 }}>Checking coin…</span>
                ) : state.coin ? (
                  <span className="badge badge--green">✓ ${state.coin.symbol} exists</span>
                ) : (
                  <span className="badge">✦ No coin yet — you'd be first</span>
                )}
              </div>
            </div>

            {/* Coin info if exists */}
            {state.coin && (
              <div style={{ background: '#111', border: '1px solid #1f1f1f', borderRadius: 10, padding: '12px 14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                  <span style={{ color: '#555' }}>Price</span>
                  <span style={{ color: '#fff' }}>
                    {state.coin.priceUsd ? `$${state.coin.priceUsd.toFixed(6)}` : '—'}
                  </span>
                </div>
                {state.coin.marketCapUsd && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginTop: 8 }}>
                    <span style={{ color: '#555' }}>Market Cap</span>
                    <span style={{ color: '#fff' }}>${(state.coin.marketCapUsd / 1000).toFixed(1)}K</span>
                  </div>
                )}
              </div>
            )}

            {/* Genesis callout for new coins */}
            {!state.coin && state.status !== 'loading_coin' && (
              <div style={{
                background: 'linear-gradient(135deg, rgba(124,58,237,0.15), rgba(79,70,229,0.1))',
                border: '1px solid rgba(124,58,237,0.3)',
                borderRadius: 10,
                padding: '12px 14px',
              }}>
                <div style={{ color: '#a78bfa', fontWeight: 700, fontSize: 14 }}>
                  🏆 Be Genesis #1
                </div>
                <div style={{ color: '#666', fontSize: 13, marginTop: 4 }}>
                  Your tip mints @{creator.handle}'s bag. You'll be first forever.
                </div>
              </div>
            )}

            {/* Amount selection */}
            <div>
              <div className="section-label">Tip Amount (SOL)</div>
              <div className="amount-grid">
                {PRESET_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    className={`amount-btn ${state.solAmount === amt ? 'amount-btn--active' : ''}`}
                    onClick={() => dispatch({ type: 'SET_AMOUNT', amount: amt })}
                  >
                    {amt}
                  </button>
                ))}
              </div>
              <input
                className="amount-input"
                type="number"
                min="0.001"
                step="0.01"
                value={state.solAmount}
                onChange={(e) => {
                  const v = parseFloat(e.target.value)
                  if (!isNaN(v) && v > 0) dispatch({ type: 'SET_AMOUNT', amount: v })
                }}
                placeholder="Custom amount"
              />
            </div>

            {/* Wallet */}
            {state.walletAddress ? (
              <div className="wallet-row">
                <span style={{ color: '#555', fontSize: 11 }}>WALLET</span>
                <span className="wallet-row__address">
                  {state.walletAddress.slice(0, 6)}…{state.walletAddress.slice(-4)}
                </span>
              </div>
            ) : (
              <button className="wallet-btn" onClick={connectWallet} disabled={isLoading}>
                {state.status === 'wallet_connecting' ? (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
                    <span className="spinner" /> Connecting…
                  </span>
                ) : (
                  '🔐 Connect Phantom'
                )}
              </button>
            )}

            {/* Error */}
            {state.error && <div className="error-msg">⚠ {state.error}</div>}

            {/* CTA */}
            <button
              className="tip-btn"
              onClick={submitTip}
              disabled={isLoading || state.status === 'loading_coin'}
            >
              {isLoading ? (
                <span style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'center' }}>
                  <span className="spinner" /> {loadingLabel[state.status] ?? 'Working…'}
                </span>
              ) : state.walletAddress ? (
                state.coin
                  ? `Tip ${state.solAmount} SOL → @${creator.handle}`
                  : `Mint @${creator.handle}'s Bag — ${state.solAmount} SOL`
              ) : (
                'Connect Wallet to Tip'
              )}
            </button>
          </>
        )}
      </div>
    </div>
  )
}
