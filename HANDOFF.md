# TIP Extension — Handoff Document

**Project:** BAGGED · TIP product  
**Status:** Scaffold complete, builds clean, needs API wiring + live testing  
**Built by:** Atherva  
**Recipient:** read top to bottom before touching any code

---

## What this is

TIP is a Chrome browser extension that injects a floating **"TIP @creator"** button onto YouTube, X/Twitter, Spotify, and Substack pages. When a user clicks it, a dark slide-in panel appears. The panel:

1. Checks if the creator already has a Bags coin
2. If **no coin** — lets the user mint one. They become Genesis #1, the very first holder, forever
3. If **coin exists** — lets them buy into it at the current price
4. All transactions go through **Phantom wallet** (the user's existing Solana wallet)
5. On success, shows a shareable receipt card with a pre-filled tweet

The extension talks to the **Bags.fm API** (`public-api-v2.bags.fm`) for all blockchain operations — building transactions, resolving creator wallets, checking coin existence.

---

## Directory layout

```
extension/
├── src/
│   ├── background/
│   │   └── index.ts          ← Service worker. All Bags API calls go here (no CORS)
│   ├── content/
│   │   ├── index.tsx         ← Entry point. Detects creator, mounts pill + panel
│   │   ├── bridge.ts         ← Injected into page world. The only file that can touch window.phantom
│   │   ├── content.css       ← All extension styles (Tailwind). Injected into Shadow DOM
│   │   ├── platforms/
│   │   │   ├── index.ts      ← Dispatches to the right parser based on hostname
│   │   │   ├── youtube.ts    ← Extracts handle from YouTube video/channel pages
│   │   │   ├── twitter.ts    ← Extracts handle from X/Twitter profile/tweet pages
│   │   │   ├── spotify.ts    ← Extracts artist from Spotify artist pages
│   │   │   └── substack.ts   ← Extracts publication handle from *.substack.com
│   │   └── components/
│   │       ├── TipPill.tsx   ← The floating button (bottom-right corner of the page)
│   │       ├── TipPanel.tsx  ← The full slide-in panel — state machine + UI
│   │       └── Receipt.tsx   ← Success screen shown after tip goes through
│   ├── popup/
│   │   ├── index.html        ← Extension popup HTML shell
│   │   ├── main.tsx          ← React root for popup
│   │   └── Popup.tsx         ← Popup UI — API key config, recent tips, wallet status
│   └── utils/
│       ├── types.ts          ← All shared TypeScript types
│       ├── storage.ts        ← chrome.storage.local helpers (API key, recent tips)
│       └── bags-api.ts       ← Bags API client — all endpoint calls in one place
├── scripts/
│   ├── build.mjs             ← Custom 4-phase build (replaces @crxjs, see below)
│   └── generate-icons.mjs    ← Generates PNG icons (needs canvas or uses placeholder)
├── public/
│   └── icons/                ← icon16.png, icon48.png, icon128.png (currently placeholders)
├── manifest.json             ← Source manifest (build script rewrites paths into dist/)
├── dist/                     ← Load THIS folder into Chrome — never edit files here
└── package.json
```

---

## How the code flows at runtime

```
USER VISITS youtube.com/@someone
        │
        ▼
content/index.tsx       ← content script, runs immediately on page load
   detectCreator()      ← reads DOM / URL to extract handle + display name
        │
        ├─ if no creator found → exit, do nothing
        │
        ▼
  injects bridge.js     ← <script type="module"> tag into the page's MAIN world
  mounts Shadow DOM     ← isolated from page styles
  renders <TipPill>     ← floating button appears bottom-right

USER CLICKS THE PILL
        │
        ▼
  renders <TipPanel>
        │
        ├─ sends {type:'CHECK_COIN'} → background/index.ts
        │        ← background calls GET /fee-share/wallet/{platform}/{handle}
        │        ← returns {coin: BagsCoin|null}
        │
        ├─ sends {__tip__:true, type:'GET_WALLET_ADDRESS'} via window.postMessage → bridge.ts
        │        ← bridge silently probes window.phantom (no popup)
        │        ← replies with wallet address or null
        │
        ▼
  panel shows creator card + coin status + amount picker

USER HITS "TIP" / "MINT"
        │
        ├─ sends {type:'BUILD_MINT_TX'} or {type:'BUILD_SWAP_TX'} → background
        │        ← background calls Bags API, returns base64 unsigned transaction
        │
        ├─ sends {type:'SIGN_AND_SEND', txBase64} via postMessage → bridge.ts
        │        ← bridge calls window.phantom.request({method:'signAndSendTransaction'})
        │        ← Phantom shows native approval popup to user
        │        ← bridge replies with {signature} or {signedTxBase64, needsBroadcast}
        │
        ├─ if needsBroadcast → sends {type:'BROADCAST_TX'} → background
        │        ← background calls POST /solana/send-transaction
        │
        ▼
  panel shows <Receipt> with tx link + pre-filled tweet
```

---

## What you need before this works end-to-end

### 1. Bags API key — REQUIRED

Without this, every button click fails silently.

1. Open the extension popup (click the "T" icon in Chrome)
2. Go to **Settings**
3. Paste your `x-api-key` value into the **Bags API Key** field
4. Hit **Save Settings**

The key is stored in `chrome.storage.local` and sent as `x-api-key` header on every Bags API request.

### 2. Verify the API endpoint shapes

`src/utils/bags-api.ts` was written from the brief spec, not from actual API docs. Before doing a real tip, open the Bags API documentation and verify these match:

| Function | Endpoint | What to check |
|---|---|---|
| `checkCoinByHandle` | `GET /fee-share/wallet/{platform}/{handle}` | Does it return `{ wallet, coin }` ? |
| `createTokenInfo` | `POST /token-launch/create-token-info` | Request body field names? Returns `{ token_info_id }`? |
| `buildMintTransaction` | `POST /token-launch/create-launch-transaction` | Field names? Returns `{ transaction }` (base64)? |
| `buildSwapTransaction` | `POST /trade/swap` | Does it accept `{ mint, sol_amount, wallet, direction }`? |
| `broadcastTransaction` | `POST /solana/send-transaction` | Accepts `{ transaction }` (base64 signed)? Returns `{ signature }`? |

If field names differ, just edit the matching function in `src/utils/bags-api.ts` — all API logic is isolated there.

### 3. Icons

The current icons are 1×1 pixel placeholders (they won't crash the extension, just look blank). Replace before the demo:

- If you have `libcairo` system library: `npm run icons` generates proper gradient "T" icons
- Otherwise: drop custom `icon16.png`, `icon48.png`, `icon128.png` into `public/icons/` and rebuild

---

## How to build and load the extension

### First time

```bash
cd extension
npm install
npm run build       # outputs to dist/
```

### Load into Chrome

1. Open `chrome://extensions`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked**
4. Select the `dist/` folder (not `extension/`, not `src/` — `dist/`)

After loading, the extension ID appears. The popup opens when you click the "T" icon in the toolbar.

### After making code changes

```bash
npm run build       # rebuild dist/
```

Then in Chrome: `chrome://extensions` → click the **refresh icon** on the TIP card.  
You do **not** need to remove and re-add it — just refresh.

### Watch mode (auto-rebuild on file save)

```bash
npm run dev
```

This watches `src/` and rebuilds on changes. You still need to manually refresh the extension in Chrome after each rebuild — Chrome doesn't hot-reload extensions automatically.

---

## Why the build works the way it does

Chrome extensions have strict constraints that make standard bundlers awkward:

| File | Constraint | How we handle it |
|---|---|---|
| `content.js` | Must be a single self-contained file (no dynamic imports in classic content scripts) | Built as an **IIFE** — React and all CSS inlined into one 497 KB file |
| `background.js` | Must be an ES module (Manifest V3 requirement) | Built as **ES module** via `vite build lib` |
| `bridge.js` | Must run in the page's MAIN world (not the extension's isolated world) | Injected via `<script type="module">` tag, listed in `web_accessible_resources` |
| `popup.html` | Standard web page | Standard Vite app build |

We **did not** use `@crxjs/vite-plugin` (the usual solution) because it requires Node.js 20+ (uses a `File` global added in Node 20). If you're on Node 20 or later you can swap it in — it makes the config much simpler and adds HMR. For now, `scripts/build.mjs` runs four separate Vite builds and assembles everything into `dist/`.

---

## What still needs to be built to ship this demo

These are in rough priority order. The first two are blocking for any real test.

### Blocking

- [ ] **Test API flow on a real YouTube page** — set the API key, visit a YouTube channel, click the pill, confirm the `CHECK_COIN` request reaches Bags and returns a valid response. Use Chrome DevTools → Extensions → Inspect service worker to see background logs.

- [ ] **Fix any API field name mismatches** — see the table in section 2 above. Likely some field names in `bags-api.ts` won't match the real API. Takes 15 minutes once you have the docs open.

### High priority

- [ ] **Phantom sign-and-send fallback** — `bridge.ts` tries two methods (Wallet Standard first, legacy second). Test on a real Phantom wallet to confirm signing works. Open browser console on the page (not extension devtools) to see bridge errors.

- [ ] **Genesis slot number** — currently hardcoded to `1` in `TipPanel.tsx` (line where `SET_SUCCESS` is dispatched). The real genesis position should come from the Bags API response after mint. Once you know the field name from the mint response, wire it through.

- [ ] **Auto-DM to creator** — the brief specifies auto-DMing the creator on X when their coin is minted ("you have an unclaimed bag worth X SOL"). This is a backend feature, not in the extension. Needs a server-side job triggered by the mint webhook.

### Nice to have before demo

- [ ] **Real icons** — replace placeholder PNGs in `public/icons/`

- [ ] **SPA re-detection fix** — on YouTube, when you navigate from one video to another, the pill stays tied to the first creator. The `mounted` flag in `content/index.tsx` prevents remounting. For the demo, a page refresh is fine — but a proper fix means resetting `mounted` and the React root on URL change.

- [ ] **Pill position per platform** — currently the pill always appears bottom-right. A nicer UX would inject it near the Subscribe button (YouTube) or Follow button (X). This requires per-platform DOM injection in the platform parsers.

- [ ] **Genesis 50 tracking** — the brief calls for the first 50 tippers to get micro-BPS in the fee-share. Needs a Supabase table tracking genesis slots per creator and a `/fee-share/partner-config/creation-tx` call per slot.

- [ ] **TIP Wrapped / receipt card** — the receipt component exists and generates a tweet. A proper shareable image (Vercel OG style) would need a backend `/api/receipt?txSig=...` endpoint.

---

## Key files to edit for specific changes

| I want to change… | Edit this file |
|---|---|
| How YouTube creator is detected | `src/content/platforms/youtube.ts` |
| How X/Twitter creator is detected | `src/content/platforms/twitter.ts` |
| How Spotify artist is detected | `src/content/platforms/spotify.ts` |
| How Substack author is detected | `src/content/platforms/substack.ts` |
| The floating pill button look | `src/content/components/TipPill.tsx` + `src/content/content.css` |
| The slide-in panel UI / flow | `src/content/components/TipPanel.tsx` |
| The receipt / success screen | `src/content/components/Receipt.tsx` |
| All Bags API calls | `src/utils/bags-api.ts` |
| The popup (settings, recent tips) | `src/popup/Popup.tsx` |
| Wallet bridge logic (Phantom) | `src/content/bridge.ts` |
| Background API proxy / caching | `src/background/index.ts` |
| All TypeScript types | `src/utils/types.ts` |
| All CSS / visual design | `src/content/content.css` (Shadow DOM) and `src/popup/popup.css` (popup) |

---

## Debugging

| Problem | Where to look |
|---|---|
| Pill doesn't appear | Open DevTools on the YouTube/X page → Console → look for errors from content script |
| "No Bags API key configured" | Open the extension popup → Settings → add key |
| Phantom not found | Make sure Phantom extension is installed and enabled; check browser console (not extension devtools) for bridge errors |
| API call fails | Chrome → `chrome://extensions` → TIP card → **Inspect service worker** → Console tab |
| Panel doesn't open | Same as above; look for `[TIP background]` log lines |
| Content script not injecting | Confirm the page URL matches one of the `host_permissions` in `manifest.json` |

---

## Tech stack summary

| Layer | Technology |
|---|---|
| Build | Vite 5 (programmatic API, 4 builds via `scripts/build.mjs`) |
| UI | React 18 + TypeScript |
| Styles | Tailwind CSS (injected into Shadow DOM for content script; standard link for popup) |
| Wallet | Phantom (via `window.phantom.solana`), bridge pattern for MV3 isolated worlds |
| Blockchain | Solana via Bags API (no direct `@solana/web3.js` in content or background) |
| Storage | `chrome.storage.local` |
| Extension standard | Manifest V3, Chrome 111+ |

---

*Questions → ping Atherva. Good luck.*
