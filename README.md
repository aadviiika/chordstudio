# 🎵 Vocal Studio

A browser-based music tool with real-time pitch detection and a full chord loop builder.

## Features

### 🎤 Note Finder
- Real-time pitch detection from your microphone (humming, singing, playing)
- Displays note name, octave, frequency (Hz), and cents deviation
- Animated tuner needle — green when in tune, amber/red when off
- Live waveform visualizer
- Note history strip

### 🎹 Chord Builder
- **150+ chords** across all 12 roots: triads, 7ths, extended, altered, suspended, power
- **9 instruments**: Grand Piano, Electric Piano, Strings, Organ, Ambient Pad, Acoustic Guitar, Electric Clean, Electric Distortion, Funk Guitar
- **Effects**: Reverb, Sustain/Release, Chorus, Delay
- **Sequencer**: Click chords to add them to a loop sequence
- **Playback**: BPM, time signature (4/4, 3/4, 5/4, 6/8, 7/8), bars per chord
- **Save loops**: Named loops persist in browser localStorage

---

## Running Locally

No build step required. Just open in a modern browser:

```bash
# Option 1: Python simple server
cd vocal-studio
python3 -m http.server 8080
# → open http://localhost:8080

# Option 2: VS Code Live Server extension
# Right-click index.html → "Open with Live Server"

# Option 3: npx serve
npx serve .
```

**Note:** The microphone requires a secure context (localhost or HTTPS). It will NOT work if you just double-click `index.html` directly in Finder/Explorer — use a local server.

---

## Deploying to Vercel

### 1. Push to GitHub
```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/vocal-studio.git
git push -u origin main
```

### 2. Deploy on Vercel
1. Go to [vercel.com](https://vercel.com) → **Add New Project**
2. Import your GitHub repo
3. **No build command needed** — Framework preset: `Other`, Output directory: `.`
4. Click **Deploy**

Done! Vercel will give you a URL like `https://vocal-studio.vercel.app`

---

## Tech Stack

| Layer | Tool |
|---|---|
| Audio synthesis | [Tone.js 14.8](https://tonejs.github.io/) via CDN |
| Pitch detection | Custom autocorrelation (no library) |
| Persistence | Browser `localStorage` |
| Fonts | Google Fonts (Unbounded + Space Mono) |
| Deployment | Vercel static |

Zero npm installs. Zero build steps. Pure HTML/CSS/JS.

---

## Browser Support

| Browser | Support |
|---|---|
| Chrome 88+ | ✅ Full |
| Firefox 90+ | ✅ Full |
| Safari 15+ | ✅ Full |
| Edge 88+ | ✅ Full |

Microphone access requires HTTPS or localhost.
