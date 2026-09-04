# ⚡ BoloHinglish — Real-time Speech-to-Romanized Hinglish Typer

> Speak in natural Hindi/Hinglish — get clean, colloquial **Romanized Hindi** (Latin script) ready to paste into WhatsApp, Discord, ChatGPT, Claude, or your IDE.

---

## 🔍 Why Normal Voice Typing Fails on Hinglish

If you have tried typing Hinglish on a PC, you have faced these exact frustrations:

1. **Windows Voice Typing (`Win + H`) in English:**  
   Tries to force Hindi phonetic sounds into English dictionary words.  
   *You say:* "Bhai kal milte hain" $\to$ *It types:* "Bye call meal tea hi" (gibberish).

2. **Voice Typing in Hindi:**  
   Forces everything into Devanagari script (e.g. "भाई कल मिलते हैं"). Great for formal Hindi documents, but unusable for casual chats, code comments, and prompts where people type in Romanized script.

3. **Voice Translators:**  
   Translate the meaning into English ("Brother let's meet tomorrow") instead of giving you what you actually spoke.

---

## 💡 How BoloHinglish Solves It

```text
[ Your Voice: "Bhai kal milte hain kaam khatam ho gaya" ]
                     │
                     ▼
[ Speech Engine (hi-IN ASR) ] ──▶ "भाई कल मिलते हैं काम खत्म हो गया"
                     │
                     ▼
[ BoloHinglish Transliteration Pipeline ]
  • High-frequency colloquial dictionary (bhai, kal, milte, hain, kaam, etc.)
  • Phonetic Devanagari-to-Latin rule mapper with schwa-deletion
  • English word preservation (code-switching)
  • Custom user slang & vocabulary overrides
                     │
                     ▼
[ Output: "bhai kal milte hain kaam khatam ho gaya" ]
                     │
                     ▼
[ Auto-Copied to Clipboard 📋 ]
```

---

## ⚡ Global CLI Launcher (`bolo` / `hinglish`)

You can launch BoloHinglish from anywhere in Windows (Command Prompt, PowerShell, or `Win + R` $\to$ `cmd`):

```bash
# Launch app & dev server in default browser
bolo

# Equivalent alias
hinglish

# Check dev server status
bolo status

# View CLI options
bolo help
```

---

## 🚀 Development & Local Run

To run or build the React + Vite application:

```bash
# Install dependencies
npm install

# Start Vite development server (port 5178)
npm run dev

# Build production bundle
npm run build

# Run transliteration smoke test
node test-transliterate.js
```

---

## ⌨️ Shortcuts & Features

- **Spacebar**: Tap Spacebar anywhere (when not actively typing inside a text box) to instantly start or stop the mic.
- **Auto-Copy on Silence**: Dictate your sentence and pause for 1.2s; the Romanized Hinglish is automatically copied to your clipboard with an acoustic chime.
- **Dual Stream View**: View the primary Romanized output alongside the raw Devanagari acoustic stream.
- **Compact Floating Bar**: Switch to low-profile bar view designed for multitasking alongside WhatsApp Web, Discord, Cursor/VS Code, or ChatGPT.
- **Custom Slang & Dictionary Manager**: Define your own custom phonetic rules for personal names, gamer tags, or specific slang.
- **Utterance History**: View, search, and 1-tap re-copy or append previous voice dictations.
