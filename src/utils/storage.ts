import type { TipState } from './types'

export interface ExtStorage {
  apiKey?: string
  walletAddress?: string
  defaultSolAmount: number
  recentTips: RecentTip[]
}

export interface RecentTip {
  handle: string
  platform: string
  txSignature: string
  solAmount: number
  isGenesis: boolean
  timestamp: number
}

const DEFAULTS: ExtStorage = {
  defaultSolAmount: 0.05,
  recentTips: [],
}

export async function getStorage(): Promise<ExtStorage> {
  const result = await chrome.storage.local.get(null)
  return { ...DEFAULTS, ...result } as ExtStorage
}

export async function setStorage(update: Partial<ExtStorage>): Promise<void> {
  await chrome.storage.local.set(update)
}

export async function addRecentTip(tip: Omit<RecentTip, 'timestamp'>): Promise<void> {
  const { recentTips } = await getStorage()
  const updated = [{ ...tip, timestamp: Date.now() }, ...recentTips].slice(0, 20)
  await chrome.storage.local.set({ recentTips: updated })
}

export async function getApiKey(): Promise<string> {
  const { apiKey } = await getStorage()
  if (!apiKey) throw new Error('No Bags API key configured. Open the extension popup to add one.')
  return apiKey
}
