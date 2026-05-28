import type { BagsCoin, Platform } from './types'

const BASE = 'https://public-api-v2.bags.fm'

async function api<T>(
  method: 'GET' | 'POST',
  path: string,
  apiKey: string,
  body?: unknown,
): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText)
    throw new Error(`Bags API ${method} ${path} → ${res.status}: ${text}`)
  }
  return res.json() as Promise<T>
}

function pickString(obj: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const value = obj[key]
    if (typeof value === 'string' && value.length > 0) return value
  }
  return null
}

export async function resolveCreatorWallet(
  platform: Platform,
  handle: string,
  apiKey: string,
): Promise<{ walletAddress: string | null; coin: BagsCoin | null }> {
  try {
    const data = await api<{
      wallet?: string
      coin?: { mint: string; name: string; symbol: string; price_usd?: number; market_cap_usd?: number; holders?: number }
    }>('GET', `/fee-share/wallet/${platform}/${handle}`, apiKey)

    return {
      walletAddress: data.wallet ?? null,
      coin: data.coin
        ? {
            mint: data.coin.mint,
            name: data.coin.name,
            symbol: data.coin.symbol,
            priceUsd: data.coin.price_usd,
            marketCapUsd: data.coin.market_cap_usd,
            holders: data.coin.holders,
          }
        : null,
    }
  } catch {
    return { walletAddress: null, coin: null }
  }
}

export async function checkCoinByHandle(
  platform: Platform,
  handle: string,
  apiKey: string,
): Promise<BagsCoin | null> {
  const { coin } = await resolveCreatorWallet(platform, handle, apiKey)
  return coin
}

export async function getSwapQuote(
  mint: string,
  solAmount: number,
  apiKey: string,
): Promise<{ tokenAmount: number; priceImpact: number }> {
  const params = new URLSearchParams({
    mint,
    sol_amount: solAmount.toString(),
    direction: 'buy',
  })
  const data = await api<{ token_amount: number; price_impact: number }>(
    'GET',
    `/trade/quote?${params}`,
    apiKey,
  )
  return { tokenAmount: data.token_amount, priceImpact: data.price_impact }
}

interface LaunchTokenInfoBody {
  name: string
  symbol: string
  description: string
  creator_twitter?: string
  creator_youtube?: string
  creator_spotify?: string
}

export async function createTokenInfo(
  creator: { platform: Platform; handle: string; displayName: string },
  apiKey: string,
): Promise<string> {
  const platformField: Partial<LaunchTokenInfoBody> =
    creator.platform === 'twitter'
      ? { creator_twitter: creator.handle }
      : creator.platform === 'youtube'
        ? { creator_youtube: creator.handle }
        : creator.platform === 'spotify'
          ? { creator_spotify: creator.handle }
          : {}

  const data = await api<Record<string, unknown>>('POST', '/token-launch/create-token-info', apiKey, {
    name: `${creator.displayName} Bag`,
    symbol: creator.handle.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 8),
    description: `The official Bags coin for ${creator.displayName}. Tipped into existence.`,
    ...platformField,
  })
  const tokenInfoId = pickString(data, ['token_info_id', 'tokenInfoId', 'id'])
  if (!tokenInfoId) {
    throw new Error('Bags API create-token-info missing token info id field')
  }
  return tokenInfoId
}

export async function buildMintTransaction(
  tokenInfoId: string,
  buyerWallet: string,
  solAmount: number,
  apiKey: string,
): Promise<string> {
  const data = await api<Record<string, unknown>>(
    'POST',
    '/token-launch/create-launch-transaction',
    apiKey,
    { token_info_id: tokenInfoId, buyer_wallet: buyerWallet, sol_amount: solAmount },
  )
  const transaction = pickString(data, ['transaction', 'tx', 'serializedTransaction', 'unsignedTransaction'])
  if (!transaction) {
    throw new Error('Bags API create-launch-transaction missing unsigned transaction')
  }
  return transaction
}

export async function buildSwapTransaction(
  mint: string,
  walletAddress: string,
  solAmount: number,
  apiKey: string,
): Promise<string> {
  const data = await api<Record<string, unknown>>('POST', '/trade/swap', apiKey, {
    mint,
    sol_amount: solAmount,
    wallet: walletAddress,
    direction: 'buy',
  })
  const transaction = pickString(data, ['transaction', 'tx', 'serializedTransaction', 'unsignedTransaction'])
  if (!transaction) {
    throw new Error('Bags API trade/swap missing unsigned transaction')
  }
  return transaction
}

export async function broadcastTransaction(
  signedTx: string,
  apiKey: string,
): Promise<string> {
  const data = await api<Record<string, unknown>>('POST', '/solana/send-transaction', apiKey, {
    transaction: signedTx,
  })
  const signature = pickString(data, ['signature', 'txSignature', 'txid'])
  if (!signature) {
    throw new Error('Bags API send-transaction missing signature')
  }
  return signature
}

export async function configureFeeShare(
  creatorHandle: string,
  platform: Platform,
  walletAddress: string,
  feeBps: number,
  apiKey: string,
): Promise<void> {
  await api('POST', '/fee-share/config', apiKey, {
    creator_handle: creatorHandle,
    platform,
    wallet_address: walletAddress,
    fee_bps: feeBps,
  })
}
