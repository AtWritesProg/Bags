import React, { useEffect, useState } from 'react'
import type { ExtStorage, RecentTip } from '../utils/storage'

export function Popup() {
  const [storage, setStorage] = useState<ExtStorage | null>(null)
  const [apiKeyInput, setApiKeyInput] = useState('')
  const [saved, setSaved] = useState(false)
  const [activeTab, setActiveTab] = useState<'home' | 'settings'>('home')

  useEffect(() => {
    chrome.storage.local.get(null, (result) => {
      const s = { defaultSolAmount: 0.05, recentTips: [], ...result } as ExtStorage
      setStorage(s)
      setApiKeyInput(s.apiKey ?? '')
    })
  }, [])

  const saveApiKey = () => {
    chrome.storage.local.set({ apiKey: apiKeyInput.trim() }, () => {
      setStorage((prev) => prev ? { ...prev, apiKey: apiKeyInput.trim() } : prev)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    })
  }

  const clearTips = () => {
    chrome.storage.local.set({ recentTips: [] }, () => {
      setStorage((prev) => prev ? { ...prev, recentTips: [] } : prev)
    })
  }

  if (!storage) {
    return (
      <div style={{ padding: 20, color: '#555' }}>Loading…</div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: 480 }}>
      {/* Header */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '18px 20px',
        borderBottom: '1px solid #1a1a1a',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{
            width: 28, height: 28, borderRadius: 8,
            background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 14, fontWeight: 700,
          }}>
            T
          </div>
          <span style={{ fontWeight: 700, fontSize: 15 }}>TIP</span>
          <span style={{ color: '#555', fontSize: 12, marginLeft: 2 }}>by Bags</span>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {(['home', 'settings'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                background: activeTab === tab ? '#1a1a1a' : 'none',
                border: activeTab === tab ? '1px solid #2a2a2a' : '1px solid transparent',
                borderRadius: 6,
                color: activeTab === tab ? '#fff' : '#555',
                fontSize: 12,
                padding: '4px 10px',
                cursor: 'pointer',
                transition: 'all 0.15s',
                textTransform: 'capitalize',
              }}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div style={{ flex: 1, padding: 20 }}>
        {activeTab === 'home' && (
          <HomeTab storage={storage} onClearTips={clearTips} />
        )}
        {activeTab === 'settings' && (
          <SettingsTab
            apiKey={apiKeyInput}
            defaultSol={storage.defaultSolAmount}
            saved={saved}
            onApiKeyChange={setApiKeyInput}
            onSave={saveApiKey}
            onDefaultSolChange={(v) => {
              chrome.storage.local.set({ defaultSolAmount: v })
              setStorage((prev) => prev ? { ...prev, defaultSolAmount: v } : prev)
            }}
          />
        )}
      </div>

      {/* Footer */}
      <div style={{ borderTop: '1px solid #1a1a1a', padding: '12px 20px', textAlign: 'center' }}>
        <a
          href="https://bags.fm"
          target="_blank"
          rel="noreferrer"
          style={{ color: '#555', fontSize: 11, textDecoration: 'none' }}
        >
          bags.fm
        </a>
      </div>
    </div>
  )
}

function HomeTab({ storage, onClearTips }: { storage: ExtStorage; onClearTips: () => void }) {
  const hasKey = !!storage.apiKey
  const tips = storage.recentTips ?? []

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* API key status */}
      {!hasKey && (
        <div style={{
          background: 'rgba(239,68,68,0.1)',
          border: '1px solid rgba(239,68,68,0.25)',
          borderRadius: 10,
          padding: '14px',
        }}>
          <div style={{ color: '#f87171', fontWeight: 600, fontSize: 13 }}>⚠ API Key Required</div>
          <div style={{ color: '#666', fontSize: 12, marginTop: 4 }}>
            Go to Settings and add your Bags API key to start tipping.
          </div>
        </div>
      )}

      {hasKey && (
        <div style={{
          background: 'rgba(16,185,129,0.08)',
          border: '1px solid rgba(16,185,129,0.2)',
          borderRadius: 10,
          padding: '14px',
        }}>
          <div style={{ color: '#34d399', fontWeight: 600, fontSize: 13 }}>✓ Ready to Tip</div>
          <div style={{ color: '#666', fontSize: 12, marginTop: 4 }}>
            Visit a YouTube, X, Spotify, or Substack creator page to see the TIP button.
          </div>
        </div>
      )}

      {/* Recent tips */}
      <div>
        <div style={{
          color: '#555', fontSize: 11, fontWeight: 600, textTransform: 'uppercase',
          letterSpacing: '0.08em', marginBottom: 10,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          Recent Tips
          {tips.length > 0 && (
            <button
              onClick={onClearTips}
              style={{ background: 'none', border: 'none', color: '#555', fontSize: 11, cursor: 'pointer' }}
            >
              Clear
            </button>
          )}
        </div>
        {tips.length === 0 ? (
          <div style={{ color: '#333', fontSize: 13, textAlign: 'center', padding: '20px 0' }}>
            No tips yet. Find a creator and be first.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {tips.slice(0, 10).map((tip, i) => (
              <TipRow key={i} tip={tip} />
            ))}
          </div>
        )}
      </div>

      {/* Supported platforms */}
      <div>
        <div style={{ color: '#555', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>
          Works On
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {['YouTube', 'X / Twitter', 'Spotify', 'Substack'].map((p) => (
            <span
              key={p}
              style={{
                background: '#111', border: '1px solid #1f1f1f', borderRadius: 6,
                color: '#aaa', fontSize: 12, padding: '4px 10px',
              }}
            >
              {p}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

function TipRow({ tip }: { tip: RecentTip }) {
  const date = new Date(tip.timestamp).toLocaleDateString()
  return (
    <div style={{
      background: '#111', border: '1px solid #1f1f1f', borderRadius: 8,
      padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    }}>
      <div>
        <div style={{ color: '#fff', fontSize: 13, fontWeight: 500 }}>
          @{tip.handle}
          {tip.isGenesis && (
            <span style={{ marginLeft: 6, background: 'rgba(124,58,237,0.2)', color: '#a78bfa', fontSize: 10, padding: '1px 6px', borderRadius: 9999 }}>
              Genesis
            </span>
          )}
        </div>
        <div style={{ color: '#555', fontSize: 11, marginTop: 2 }}>{tip.platform} · {date}</div>
      </div>
      <div style={{ color: '#10b981', fontSize: 13, fontWeight: 600 }}>+{tip.solAmount} SOL</div>
    </div>
  )
}

function SettingsTab({
  apiKey,
  defaultSol,
  saved,
  onApiKeyChange,
  onSave,
  onDefaultSolChange,
}: {
  apiKey: string
  defaultSol: number
  saved: boolean
  onApiKeyChange: (v: string) => void
  onSave: () => void
  onDefaultSolChange: (v: number) => void
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* API Key */}
      <div>
        <label style={{ color: '#555', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', display: 'block', marginBottom: 8 }}>
          Bags API Key
        </label>
        <input
          type="password"
          value={apiKey}
          onChange={(e) => onApiKeyChange(e.target.value)}
          placeholder="bags_live_..."
          style={{
            background: '#111', border: '1px solid #1f1f1f', borderRadius: 8,
            color: '#fff', fontSize: 13, padding: '10px 12px', width: '100%',
            outline: 'none', transition: 'border-color 0.15s',
          }}
          onFocus={(e) => { (e.target as HTMLInputElement).style.borderColor = '#7c3aed' }}
          onBlur={(e) => { (e.target as HTMLInputElement).style.borderColor = '#1f1f1f' }}
        />
        <div style={{ color: '#555', fontSize: 11, marginTop: 6 }}>
          Get your key at{' '}
          <a href="https://bags.fm/developers" target="_blank" rel="noreferrer" style={{ color: '#7c3aed', textDecoration: 'none' }}>
            bags.fm/developers
          </a>
        </div>
      </div>

      {/* Default amount */}
      <div>
        <label style={{ color: '#555', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', display: 'block', marginBottom: 8 }}>
          Default Tip Amount (SOL)
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
          {[0.01, 0.05, 0.1, 0.5].map((amt) => (
            <button
              key={amt}
              onClick={() => onDefaultSolChange(amt)}
              style={{
                background: defaultSol === amt ? 'rgba(124,58,237,0.15)' : '#111',
                border: `1px solid ${defaultSol === amt ? '#7c3aed' : '#1f1f1f'}`,
                borderRadius: 8, color: defaultSol === amt ? '#a78bfa' : '#aaa',
                fontSize: 13, padding: '10px 0', cursor: 'pointer', transition: 'all 0.15s',
              }}
            >
              {amt}
            </button>
          ))}
        </div>
      </div>

      {/* Save */}
      <button
        onClick={onSave}
        style={{
          background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
          border: 'none', borderRadius: 10, color: '#fff',
          fontSize: 14, fontWeight: 700, padding: '12px 20px',
          cursor: 'pointer', transition: 'opacity 0.15s',
        }}
      >
        {saved ? '✓ Saved' : 'Save Settings'}
      </button>
    </div>
  )
}
