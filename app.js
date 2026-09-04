/**
 * ⚡ BoloHinglish Voice Controller & Realtime Stream Pipeline
 */

const micBtn = document.getElementById('micBtn');
const micBtnLabel = document.getElementById('micBtnLabel');
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const hinglishOutput = document.getElementById('hinglishOutput');
const devanagariOutput = document.getElementById('devanagariOutput');
const copyBtn = document.getElementById('copyBtn');
const clearBtn = document.getElementById('clearBtn');
const autoCopyCheckbox = document.getElementById('autoCopyCheckbox');
const toast = document.getElementById('toast');

let recognition = null;
let isRecording = false;
let finalHinglishText = '';
let finalDevanagariText = '';
let silenceTimer = null;

// Sound effects using Web Audio API
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playTone(freq, type = 'sine', duration = 0.1) {
  try {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (e) {
    // Audio context may require user interaction
  }
}

function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add('show');
  playTone(880, 'sine', 0.15);
  setTimeout(() => {
    toast.classList.remove('show');
  }, 2200);
}

// Check Browser Support
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

if (!SpeechRecognition) {
  statusText.textContent = 'Web Speech API Not Supported';
  statusText.style.color = 'var(--accent-coral)';
  micBtn.disabled = true;
  alert('Your browser does not support Web Speech API. Please open in Google Chrome or Microsoft Edge.');
} else {
  initSpeechEngine();
}

function initSpeechEngine() {
  recognition = new SpeechRecognition();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = 'hi-IN'; // Listen for native Hindi acoustics & Hindi-English mixture

  recognition.onstart = () => {
    isRecording = true;
    micBtn.classList.add('recording');
    micBtnLabel.textContent = 'Listening...';
    statusDot.classList.add('active');
    statusText.textContent = 'Listening (Bolo bhai...)';
    playTone(520, 'triangle', 0.12);
  };

  recognition.onend = () => {
    // If user didn't intentionally stop and wants continuous capture
    if (isRecording) {
      try {
        recognition.start();
        return;
      } catch (e) {}
    }
    stopRecordingUI();
  };

  recognition.onerror = (event) => {
    console.warn('Speech recognition error:', event.error);
    if (event.error === 'no-speech') {
      statusText.textContent = 'Waiting for speech...';
    } else if (event.error === 'not-allowed') {
      statusText.textContent = 'Mic permission denied';
      stopRecordingUI();
    }
  };

  recognition.onresult = (event) => {
    let interimDevanagari = '';

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const transcript = event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        finalDevanagariText += (finalDevanagariText ? ' ' : '') + transcript.trim();
        const transliterated = window.devanagariToHinglish(transcript.trim());
        finalHinglishText += (finalHinglishText ? ' ' : '') + transliterated;

        // Auto copy trigger on final chunk if enabled
        if (autoCopyCheckbox.checked) {
          clearTimeout(silenceTimer);
          silenceTimer = setTimeout(() => {
            copyToClipboard(finalHinglishText, true);
          }, 1200);
        }
      } else {
        interimDevanagari += transcript;
      }
    }

    // Render outputs
    const interimHinglish = interimDevanagari ? window.devanagariToHinglish(interimDevanagari) : '';
    
    devanagariOutput.textContent = finalDevanagariText + (interimDevanagari ? ' ' + interimDevanagari : '');
    hinglishOutput.textContent = finalHinglishText + (interimHinglish ? ' ' + interimHinglish : '');

    // Auto scroll to bottom
    devanagariOutput.scrollTop = devanagariOutput.scrollHeight;
    hinglishOutput.scrollTop = hinglishOutput.scrollHeight;
  };
}

function startRecording() {
  if (!recognition) return;
  try {
    recognition.start();
  } catch (e) {
    console.error('Failed to start recognition:', e);
  }
}

function stopRecording() {
  if (!recognition) return;
  isRecording = false;
  try {
    recognition.stop();
  } catch (e) {}
  stopRecordingUI();
  playTone(340, 'triangle', 0.15);
}

function stopRecordingUI() {
  isRecording = false;
  micBtn.classList.remove('recording');
  micBtnLabel.textContent = 'Start';
  statusDot.classList.remove('active');
  statusText.textContent = 'Ready';
}

function toggleRecording() {
  if (isRecording) {
    stopRecording();
  } else {
    startRecording();
  }
}

function copyToClipboard(text, isAuto = false) {
  if (!text) return;
  navigator.clipboard.writeText(text).then(() => {
    showToast(isAuto ? '⚡ Auto-Copied Hinglish!' : '📋 Copied Hinglish to Clipboard!');
  }).catch(err => {
    console.error('Clipboard copy failed:', err);
  });
}

// Event Listeners
micBtn.addEventListener('click', toggleRecording);

copyBtn.addEventListener('click', () => {
  const currentText = hinglishOutput.innerText || hinglishOutput.textContent;
  copyToClipboard(currentText.trim());
});

clearBtn.addEventListener('click', () => {
  finalHinglishText = '';
  finalDevanagariText = '';
  hinglishOutput.textContent = '';
  devanagariOutput.textContent = '';
  showToast('Cleared!');
});

// Spacebar shortcut to toggle mic (when not editing output box)
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && document.activeElement !== hinglishOutput) {
    e.preventDefault();
    toggleRecording();
  }
});
