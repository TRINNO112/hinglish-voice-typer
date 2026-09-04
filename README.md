# ⚡ BoloHinglish — Real-time Speech-to-Romanized Hinglish Typer

> Speak in natural Hindi/Hinglish — get clean, colloquial **Romanized Hindi** (Latin script) ready to paste into WhatsApp, Discord, ChatGPT, Claude, or your IDE.

---

## 🔍 Why Normal Voice Typing Fails on Hinglish

If you've tried typing Hinglish on a PC, you've probably faced these exact frustrations:
1. **Windows Voice Typing (`Win + H`) in English:**  
   Tries to force Hindi phonetic sounds into English dictionary words.  
   *You say:* "Bhai kal milte hain" $\to$ *It types:* "Bye call meal tea hi" (complete gibberish).
2. **Voice Typing in Hindi:**  
   Forces everything into Devanagari script (e.g. "भाई कल मिलते हैं"). Great for formal Hindi documents, but unusable for casual chats, code comments, and prompts where people type in Romanized script.
3. **Voice Translators:**  
   Translate the meaning into English ("Brother let's meet tomorrow") instead of giving you what you actually spoke.

---

## 💡 How BoloHinglish Solves It

```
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
                     │
                     ▼
[ Output: "Bhai kal milte hain kaam khatam ho gaya" ]
                     │
                     ▼
[ Auto-Copied to Clipboard 📋 ]
```

---

## 🚀 How to Run

1. Open `d:\Trinno\hinglish-voice-typer\index.html` directly in **Google Chrome** or **Microsoft Edge**.
2. Click the **Microphone** button (or tap **Spacebar**).
3. Allow microphone permission when prompted.
4. Speak normally in Hindi or Hinglish.
5. Watch the Romanized Hinglish stream appear in real-time.
6. The text is automatically copied to your clipboard on silence (or click **Copy Hinglish**), and paste (`Ctrl + V`) anywhere!

---

## 📁 File Structure

- `index.html`: Neo-brutalist / cyberpunk web UI with mic visualizer and dual-stream views.
- `transliterate.js`: Fast phonetic transliteration engine with colloquial Hindi dictionary.
- `app.js`: Web Speech API continuous recognition stream, Web Audio sound effects, and auto-copy pipeline.
