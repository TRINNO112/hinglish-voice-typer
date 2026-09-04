# 🎙️ BoloHinglish — Master AI Handover & Architectural Blueprint

> **To the Next AI Agent:**  
> Read this document completely before starting. It contains the exact user requirements, core logic already built, CLI launcher specifications (analogous to `verdict`), and the roadmap to construct the full React application.

---

## 1. Project Mission & Problem Statement

### The Problem
The user has faced a long-standing issue on Windows when trying to type in **Hinglish** (conversational Hindi written in Latin/English alphabet):
- **Windows Voice Typing (`Win + H`) in English:** Attempts to map Hindi sounds to English words (*"Bhai kal milte hain"* $\to$ *"Bye call meal tea hi"*).
- **Voice Typing in Hindi:** Outputs in formal Devanagari script (*"भाई कल मिलते हैं"*). While accurate in script, nobody uses Devanagari for quick chats (WhatsApp, Discord), IDE comments, or prompts.
- **Translators:** Translate the semantic meaning into English (*"Brother let's meet tomorrow"*), destroying the phrasing.

### The Solution
**BoloHinglish**: A real-time Speech-to-Romanized-Hinglish engine that listens using Indian acoustic models (`hi-IN`) and instantly transliterates the output into clean, natural Romanized Hinglish in Latin script.

---

## 2. Global CLI Command Requirement (`bolo` / `hinglish`)

### User Expectation
In the sibling repository `d:\Trinno\shit-or-hit`, the user uses a global command `verdict`:
> *"Whenever I use Windows + R, type CMD, and type `verdict`, my browser automatically opens that menu, and I want the same thing regarding that page."*

### How to Implement in the React App
1. Create a `bin/bolo.js` executable script in the root of `hinglish-voice-typer`.
2. Configure `package.json`:
   ```json
   {
     "name": "bolo-hinglish",
     "bin": {
       "bolo": "./bin/bolo.js",
       "hinglish": "./bin/bolo.js"
     }
   }
   ```
3. Run `npm link` in `d:\Trinno\hinglish-voice-typer` so Windows registers `bolo` as a global command in `cmd` / PowerShell.
4. **`bin/bolo.js` Workflow**:
   - Check if port (e.g., `5174` or `3000`) is already open via `net.Socket`.
   - If running $\to$ immediately open browser (`start http://localhost:5174`).
   - If not running $\to$ spawn Vite dev server in the background, poll until the port is open, and automatically launch the default browser.

---

## 3. Existing Assets in This Directory

The core algorithmic and audio components have already been written and verified in this folder:

| File | Purpose | How to Use in React |
| :--- | :--- | :--- |
| `transliterate.js` | Complete Devanagari-to-Romanized Hinglish engine with high-frequency colloquial slang dictionary (*bhai, yaar, theek, achha, kaise, kyun, etc.*) + schwa-deletion. | Move into `src/utils/transliterate.js` as an ES module export. |
| `app.js` | Continuous Web Speech API stream (`hi-IN`), interim transcript processing, auto-copy on 1.2s silence, and Web Audio oscillator chimes. | Convert into a custom React hook `useHinglishSpeech.js`. |
| `index.html` | Dark neo-brutalist / streetwear design reference with mic visualizer and dual stream view. | Recreate as modern React components with Tailwind CSS or CSS Modules. |

---

## 4. Next Agent Step-by-Step Implementation Roadmap

When starting the new chat with the user:

### Step 1: Scaffold Vite + React
In `d:\Trinno\hinglish-voice-typer`:
```bash
# Initialize Vite React structure while preserving transliterate.js and existing scripts
```
Recommended dependencies:
- `lucide-react` (clean modern icons for mic, copy, clear, settings)
- `framer-motion` (smooth mic pulse animations and toast transitions)
- `canvas-confetti` (optional micro-rewards)

### Step 2: Port Transliteration Engine
- Convert `transliterate.js` into `src/utils/transliterate.js` exporting `devanagariToHinglish(text)`.
- Support custom user vocabulary expansion (e.g. adding custom names or gaming terms).

### Step 3: Implement `useHinglishSpeech` Hook
Expose:
- `isListening`: boolean
- `hinglishText`: string (accumulated Romanized text)
- `devanagariText`: string (raw speech engine stream)
- `interimText`: string (live preview before pause)
- `startListening()` / `stopListening()` / `clearTranscript()`
- Auto-copy to clipboard on pause/silence.

### Step 4: Build UI & Views
1. **Hero Mic Widget**: Big tactile listening button with spacebar shortcut toggle.
2. **Hinglish Output Box**: Editable textarea with instant 1-tap copy button and character/word counter.
3. **Floating / Compact Mode**: Mini floating bar view that sits on top of other windows for multitasking.
4. **History Drawer**: Previous utterances stored in `localStorage` for easy retrieval.

### Step 5: Implement and Link the CLI Launcher
- Create `bin/bolo.js` patterned after `shit-or-hit/bin/verdict.js`.
- Add `"bin"` entry to `package.json`.
- Execute `npm link`.
- Verify by typing `bolo` in Windows Command Prompt.

---

## 5. Coding & Repository Standards

- **Git Commit Series**: Start a clean series prefix for this project (e.g. `H1`, `H2` or `B1`, `B2`).
- **Markdown Rules**: Strict adherence to markdownlint (blank lines around headers/lists/code blocks).
- **Performance**: 60 FPS smooth animations; zero memory leaks on Web Audio or Speech Recognition event listeners.
