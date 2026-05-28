export type Platform = 'youtube' | 'twitter' | 'spotify' | 'substack'

export interface CreatorInfo {
  platform: Platform
  handle: string
  displayName: string
  profilePicUrl?: string
  pageUrl: string
}

export interface BagsCoin {
  mint: string
  name: string
  symbol: string
  priceUsd?: number
  marketCapUsd?: number
  holders?: number
}

export type TipStatus =
  | 'idle'
  | 'loading_coin'
  | 'ready'
  | 'wallet_connecting'
  | 'building_tx'
  | 'signing'
  | 'broadcasting'
  | 'success'
  | 'error'

export interface TipState {
  status: TipStatus
  creator?: CreatorInfo
  coin?: BagsCoin | null
  isGenesis?: boolean
  genesisSlot?: number
  walletAddress?: string
  solAmount: number
  txSignature?: string
  error?: string
}

// Messages between content script ↔ background
export type BgMessage =
  | { type: 'CHECK_COIN'; handle: string; platform: Platform }
  | { type: 'BUILD_MINT_TX'; creator: CreatorInfo; walletAddress: string; solAmount: number }
  | { type: 'BUILD_SWAP_TX'; mint: string; walletAddress: string; solAmount: number }
  | { type: 'BROADCAST_TX'; signedTx: string }
  | {
      type: 'SAVE_RECENT_TIP'
      handle: string
      platform: Platform
      txSignature: string
      solAmount: number
      isGenesis: boolean
    }
  | { type: 'GET_WALLET'; platform: Platform; handle: string }
  | { type: 'GET_QUOTE'; mint: string; solAmount: number }

export type BgResponse =
  | { ok: true; coin: BagsCoin | null }
  | { ok: true; transaction: string }
  | { ok: true; signature: string }
  | { ok: true; walletAddress: string | null }
  | { ok: true; tokenAmount: number; priceImpact: number }
  | { ok: false; error: string }

// Messages between content script ↔ bridge (via window.postMessage)
export interface BridgeMessage {
  __tip__: true
  id: string
  type: string
  payload?: unknown
}

export interface BridgeResponse {
  __tip__: true
  id: string
  type: string
  payload?: unknown
  error?: string
}
