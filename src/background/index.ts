import {
  buildMintTransaction,
  buildSwapTransaction,
  broadcastTransaction,
  checkCoinByHandle,
  createTokenInfo,
} from '../utils/bags-api'
import { getApiKey, addRecentTip } from '../utils/storage'
import type { BgMessage, Platform } from '../utils/types'

// In-memory LRU for coin lookups — keyed by "platform:handle"
const coinCache = new Map<string, { coin: unknown; ts: number }>()
const CACHE_TTL = 5 * 60_000

chrome.runtime.onMessage.addListener((message: BgMessage, _sender, sendResponse) => {
  handleMessage(message).then(sendResponse).catch((err: Error) => {
    console.error('[TIP background]', err)
    sendResponse({ ok: false, error: err.message })
  })
  return true // keep channel open for async response
})

async function handleMessage(msg: BgMessage): Promise<unknown> {
  const apiKey = await getApiKey()

  if (msg.type === 'CHECK_COIN') {
    const cacheKey = `${msg.platform}:${msg.handle}`
    const cached = coinCache.get(cacheKey)
    if (cached && Date.now() - cached.ts < CACHE_TTL) {
      return { ok: true, coin: cached.coin }
    }
    const coin = await checkCoinByHandle(msg.platform as Platform, msg.handle, apiKey)
    coinCache.set(cacheKey, { coin, ts: Date.now() })
    return { ok: true, coin }
  }

  if (msg.type === 'BUILD_MINT_TX') {
    const tokenInfoId = await createTokenInfo(msg.creator, apiKey)
    const transaction = await buildMintTransaction(tokenInfoId, msg.walletAddress, msg.solAmount, apiKey)
    return { ok: true, transaction }
  }

  if (msg.type === 'BUILD_SWAP_TX') {
    const transaction = await buildSwapTransaction(msg.mint, msg.walletAddress, msg.solAmount, apiKey)
    return { ok: true, transaction }
  }

  if (msg.type === 'BROADCAST_TX') {
    const signature = await broadcastTransaction(msg.signedTx, apiKey)
    return { ok: true, signature }
  }

  if (msg.type === 'SAVE_RECENT_TIP') {
    await addRecentTip({
      handle: msg.handle,
      platform: msg.platform,
      txSignature: msg.txSignature,
      solAmount: msg.solAmount,
      isGenesis: msg.isGenesis,
    })
    return { ok: true }
  }

  throw new Error(`Unknown message type: ${(msg as { type: string }).type}`)
}
