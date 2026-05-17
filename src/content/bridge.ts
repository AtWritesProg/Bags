// Runs in the page's MAIN world — has access to window.phantom / window.solana.
// Communicates with the content script via window.postMessage.

import type { BridgeMessage, BridgeResponse } from '../utils/types'

declare global {
  interface Window {
    phantom?: { solana?: SolanaProvider }
    solana?: SolanaProvider
  }
}

interface SolanaProvider {
  isPhantom?: boolean
  publicKey?: { toString(): string }
  isConnected?: boolean
  connect(opts?: { onlyIfTrusted?: boolean }): Promise<{ publicKey: { toString(): string } }>
  disconnect(): Promise<void>
  signAndSendTransaction(tx: { serialize(): Uint8Array }): Promise<{ signature: string }>
  request(args: { method: string; params?: unknown }): Promise<unknown>
}

function getProvider(): SolanaProvider | null {
  return window.phantom?.solana ?? window.solana ?? null
}

function reply(id: string, type: string, payload?: unknown, error?: string): void {
  const msg: BridgeResponse = { __tip__: true, id, type, payload, error }
  window.postMessage(msg, '*')
}

window.addEventListener('message', async (event) => {
  if (event.source !== window) return
  const msg = event.data as BridgeMessage
  if (!msg?.__tip__) return

  const { id, type, payload } = msg

  if (type === 'CONNECT_WALLET') {
    const provider = getProvider()
    if (!provider) {
      reply(id, 'WALLET_ERROR', undefined, 'No Solana wallet found. Install Phantom to continue.')
      return
    }
    try {
      const { publicKey } = await provider.connect()
      reply(id, 'WALLET_CONNECTED', { address: publicKey.toString() })
    } catch (err) {
      reply(id, 'WALLET_ERROR', undefined, (err as Error).message)
    }
    return
  }

  if (type === 'GET_WALLET_ADDRESS') {
    const provider = getProvider()
    if (!provider) {
      reply(id, 'WALLET_ADDRESS', { address: null })
      return
    }
    // Try to connect silently (onlyIfTrusted = true, no popup)
    try {
      if (provider.isConnected && provider.publicKey) {
        reply(id, 'WALLET_ADDRESS', { address: provider.publicKey.toString() })
      } else {
        await provider.connect({ onlyIfTrusted: true })
        reply(id, 'WALLET_ADDRESS', { address: provider.publicKey?.toString() ?? null })
      }
    } catch {
      reply(id, 'WALLET_ADDRESS', { address: null })
    }
    return
  }

  if (type === 'SIGN_AND_SEND') {
    const provider = getProvider()
    if (!provider) {
      reply(id, 'SIGN_ERROR', undefined, 'No Solana wallet found.')
      return
    }

    const { txBase64 } = payload as { txBase64: string }

    try {
      // Deserialize the base64 transaction bytes.
      const txBytes = Uint8Array.from(atob(txBase64), (c) => c.charCodeAt(0))

      // Use the Wallet Standard signAndSendTransaction (Phantom >= 24.0 supports this).
      const result = await provider.request({
        method: 'signAndSendTransaction',
        params: {
          message: txBase64,
          options: { skipPreflight: false },
        },
      })

      const sig = (result as { signature: string }).signature ?? (result as string)
      reply(id, 'SIGN_SUCCESS', { signature: sig })

      // Suppress unused variable warning
      void txBytes
    } catch (err) {
      // Fallback: try legacy signTransaction API
      try {
        const txBytes = Uint8Array.from(atob(txBase64), (c) => c.charCodeAt(0))
        const signResult = await provider.request({
          method: 'signTransaction',
          params: { message: txBase64 },
        })
        const signedBase64 = (signResult as { signature: string; transaction?: string }).transaction
        if (signedBase64) {
          reply(id, 'SIGN_SUCCESS', { signedTxBase64: signedBase64, needsBroadcast: true })
        } else {
          reply(id, 'SIGN_ERROR', undefined, (err as Error).message)
        }
        void txBytes
      } catch (fallbackErr) {
        reply(id, 'SIGN_ERROR', undefined, (fallbackErr as Error).message)
      }
    }
    return
  }

  if (type === 'DISCONNECT_WALLET') {
    const provider = getProvider()
    try {
      await provider?.disconnect()
    } catch {}
    reply(id, 'WALLET_DISCONNECTED')
    return
  }
})
