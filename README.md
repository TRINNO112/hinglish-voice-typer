# ⚡ BoloHinglish v2.0 — Two-Author Story Studio & Romanized Hindi Voice Typer

> Enact stories out loud together in Hindi/Hinglish and capture clean **Romanized Hindi** scripts with **character names** and **emotions** — on one device or across two separate devices, ready for **Netlify** and mobile home screens.

---

## ✨ What's New in v2.0

- **Two-Author Story Mode:**
  - Defaults to generic **`Author 1`** and **`Author 2`** roles so you can enact any story or genre (rename any role to any name in one tap, or add `Narrator` and extra characters).
  - **Emotion / Tone tags:** `Neutral`, `Happy`, `Angry`, `Sad`, `Whisper`, `Excited`, `Shocked`, `Laughing`, `Sarcastic`, `Nervous`, `Softly`, and `Action / Beat`.
  - **Screenplay-style dialogue feed:** Every spoken or typed line saves as a clean editable card with swap-speaker, change-emotion, undo, `.txt` / `.md` download, Copy Script, and phone Share button.
  - **Two-Device Live Room Sync:** Host a live Room Code (`?room=CODE`) using WebRTC (`PeerJS`) + `BroadcastChannel` so two co-authors on separate phones or laptops see each other's dialogue lines and live speaking indicator in real time — no backend server required on Netlify.
- **Quick Typer Mode & Floating Mini Bar:**
  - Dual Romanized Hindi / Devanagari stream, wired **Backspace Word** button & voice commands (`"Backspace"` / `"Hatao"`), case-preserving **Custom Names & Dictionary** with JSON Export/Import, and delta-only Document Picture-in-Picture / Mini Bar mode.
- **Cross-Device & PWA Ready:**
  - Responsive phone/tablet/desktop layout (`100dvh`, safe-area padding, sticky thumb-friendly dock, `Noto Sans Devanagari` font fallback).
  - Installable PWA (`manifest.webmanifest` + `sw.js` + PNG icons) with offline Hindi-to-Romanized conversion.
  - Screen Wake Lock during dictation, Android Chrome duplicate-result fix, and accessible keyboard focus / ARIA labels / reduced-motion support.
- **Transliteration Accuracy Fixes:**
  - Removed colliding single-letter dictionary overrides so words like `ke`, `aayi`, and `ji` stay intact (`"राम के घर"` → `"ram ke ghar"`, `"वो कल आई थी"` → `"woh kal aayi thi"`, `"हाँ जी भाई"` → `"haan ji bhai"`).
  - Uppercase letters trigger only inside keyboard shortcuts (`Ctrl+K`, `Windows+H`, `Ctrl+Alt+B`).
  - Handles Devanagari danda (`।`) and NFC/nukta normalization cleanly.

---

## 🌐 Deploy to Netlify (HTTPS for Every Device)

Phones require **HTTPS** for microphone access. A ready-to-use [`netlify.toml`](netlify.toml) is included:

1. Push this repo to GitHub.
2. In Netlify, choose **Add new site → Import an existing project** and select this repo.
3. Build settings are detected automatically (`npm run build`, publish `dist`).
4. Share the generated `https://<your-site>.netlify.app` link — both authors can open it on Android, iPhone, Windows, macOS, or Linux and even tap **Add to Home Screen**.

---

## 🚀 Local Development & Tests

```bash
# Install dependencies
npm install

# Run exact-match transliteration & regression tests
npm test

# Rebuild the clean 5,300+ word lexicon from source
npm run build:lexicon

# Start local dev server (loopback 127.0.0.1:5178)
npm run dev

# Build production bundle (dist/)
npm run build
```

---

## ⌨️ Shortcuts & Modes

- **`Spacebar`**: Toggle microphone on/off (when not typing in a text box).
- **`1`–`9`** *(Story Mode)*: Switch active speaker/character instantly.
- **Voice Backspace**: Say `"Backspace"` or `"Hatao"` (or tap **Backspace Word** / **Undo**) to erase the last word or dialogue line.
- **Offline fallback** *(Firefox / Brave / no mic)*: Type or paste Devanagari text directly into the Story dock or Quick Typer panel to convert offline.
- **Local Desktop CLI**: `bolo` / `hinglish` launches the local dev server on Windows/macOS/Linux; `scripts/create-shortcut.ps1` dynamically resolves the repo path for Windows `Ctrl+Alt+B`.
