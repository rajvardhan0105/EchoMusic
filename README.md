# Echo Music

**Hear the Future** — A zero-dependency, 100% client-side Web Audio music discovery studio, equalizer, visualizer, offline uploader, and QR share poster generator built with modern HTML5, CSS3, and ES Modules.

**Live Demo:** [https://rajvardhan0105.github.io/EchoMusic/](https://rajvardhan0105.github.io/EchoMusic/)

---

## Highlights & Features

- **Pre-Added Library + Built-In Original Audio Engine**
  - Preserves all **15 original pre-added tracks** from the starter project across *Romantic Hits*, *Punjabi Hits*, and *Bollywood Favorites* (with automatic SVG cover fallbacks when remote thumbnails fail). Note: external link availability depends on the upstream host — `Ilahi` currently streams directly, while legacy `pagalfree.com`/`mr-jat.in` links may return `410`/offline and can be replaced or uploaded offline in Upload Studio.
  - Also ships with **10 original, royalty-free stereo compositions** across 5 genres (*Synthwave*, *Lo-Fi Chill*, *Ambient*, *Deep House*, *Focus Piano*) and 4 studio playlists.
  - Synthesized on the fly via the Web Audio API (`OfflineAudioContext`) into cached 16-bit PCM WAV blobs — zero broken hotlinks, zero CORS errors, full seeking, downloads, and real-time FFT reactivity offline.
- **Unified Persistent Player Dock**
  - Play/pause, previous/next, shuffle, repeat (`all` / `one` / `none`), scrubbable progress bar, volume/mute, like button, QR share shortcut, and Media Session integration across pages.
  - Keyboard shortcuts: `Space` (play/pause), `←`/`→` (seek ±5s), `Shift+←`/`→` (prev/next), `↑`/`↓` (volume), `M` (mute), `L` (like).
- **Studio Player & 5-Band Equalizer (`player.html`)**
  - Live `BiquadFilterNode` 5-band equalizer (`60Hz`, `230Hz`, `910Hz`, `3.6k`, `14k`) with presets (*Flat*, *Bass*, *Vocal*, *Synthwave*, *Lo-Fi*, *Electronic*).
  - **4 real-time Canvas visualizers**: *Spectrum Bars*, *Oscilloscope Waveform*, *Mirror Bars*, and *Radial Pulse*.
  - Playback speed control (`0.75x`–`1.5x`), sleep timer, Up Next queue manager, and WAV download.
- **Discover & Browse (`feed.html`)**
  - Instant search across title, artist, album, genre, and mood, plus genre/library filter chips, curated & custom playlist filtering, sorting, and Grid/List view toggle.
- **Persistent Client-Side Upload Studio (`upload.html`)**
  - Drag & drop MP3, WAV, OGG, M4A, FLAC, AAC, or WebM files stored persistently in **IndexedDB** with metadata editing, optional resized cover art upload, and audio preview — no backend server needed.
  - Also supports adding external HTTP/HTTPS stream URLs on a separate CORS-safe audio element so playback is never muted.
- **Pure-JS ISO 18004 QR Share Studio (`qr-generator.html`)**
  - Offline pure-JavaScript QR encoder (Byte mode, Versions 1–10, Error Correction M, GF(256) Reed-Solomon, 8-mask penalty scoring) — zero CDN dependency.
  - Export **Shareable Track Posters (PNG)**, **Plain QR (PNG)**, or **Vector QR (SVG)** with guaranteed high-contrast quiet zones across 3 card themes.
- **Listener Profile & Library Manager (`profile.html`)**
  - Editable display name, `@handle`, bio, custom avatar upload or generated SVG presets.
  - Live listening stats, tabs for *Favorites*, *Custom Playlists* (create, manage, delete), *My Uploads*, and *Recently Played*.
  - **Export / Import JSON** backup for profile, likes, playlists, external URLs, stats, and history.
- **Optional Local Accounts (`login.html`)**
  - Browser-local sign-in/sign-up using random-salted SHA-256 hashing (`crypto.subtle`) plus one-click *Continue as Guest*.

---

## Pages

| Page | Purpose |
| --- | --- |
| `index.html` | Home showcase, live hero visualizer, curated playlists, featured tracks |
| `feed.html` | Discover library with search, genre/mood chips, playlists, grid/list views |
| `player.html` | Studio Player with 5-band EQ, 4 visualizer modes, speed, sleep timer & queue |
| `track-player.html` | Focused single-track player with scrubbable waveform & share links |
| `upload.html` | Drag-and-drop IndexedDB audio uploader + external stream URL importer |
| `qr-generator.html` | Offline QR code generator & downloadable PNG/SVG track poster studio |
| `profile.html` | Profile editor, avatar picker, stats, favorites, custom playlists & JSON backup |
| `login.html` | Optional local account sign-in/create account (salted SHA-256) or guest mode |
| `404.html` | Styled fallback page for GitHub Pages |

---

## Project Structure

```text
EchoMusic/
├── index.html
├── feed.html
├── player.html
├── track-player.html
├── upload.html
├── qr-generator.html
├── profile.html
├── login.html
├── 404.html
├── .nojekyll
├── .gitignore
├── .gitattributes
├── LICENSE
├── README.md
└── assets/
    ├── favicon.svg
    ├── css/
    │   └── styles.css
    └── js/
        ├── tracks.js        # Built-in track catalog & procedural SVG cover generator
        ├── synth-engine.js  # OfflineAudioContext music synthesizer -> 16-bit WAV
        ├── storage.js       # localStorage + IndexedDB persistence & Web Crypto auth
        ├── player.js        # Audio engine, dual-element CORS safety, EQ & visualizers
        ├── qrcode.js        # Pure-JS ISO 18004 QR code encoder (SVG & Canvas)
        └── ui.js            # Shared navbar, footer, toasts, modals & track card builders
```

---

## Run Locally

Because Echo Music uses native ES Modules (`<script type="module">`), serve the folder over HTTP rather than opening HTML files with `file://`:

```bash
# Option 1: Python
python -m http.server 8000

# Option 2: Node
npx serve .
```

Then visit `http://localhost:8000`.

---

## Deployment

Deployed automatically via **GitHub Pages** from the `main` branch root (`/`).

## License

Released under the [MIT License](LICENSE).
