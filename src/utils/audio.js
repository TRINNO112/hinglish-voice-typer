/**
 * Web Audio API Acoustic Feedback
 */

let audioCtx = null;

function getAudioContext() {
  if (!audioCtx && typeof window !== 'undefined') {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  return audioCtx;
}

export function playTone(freq = 440, type = 'sine', duration = 0.1, gainVal = 0.12) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch (e) {
    // Audio context may require interaction first
  }
}

export function playStartSound() {
  playTone(520, 'triangle', 0.12, 0.15);
  setTimeout(() => playTone(680, 'triangle', 0.14, 0.12), 80);
}

export function playStopSound() {
  playTone(480, 'triangle', 0.12, 0.12);
  setTimeout(() => playTone(340, 'triangle', 0.15, 0.1), 80);
}

export function playCopySound() {
  playTone(880, 'sine', 0.1, 0.15);
  setTimeout(() => playTone(1174, 'sine', 0.14, 0.12), 70);
}

export function playClearSound() {
  playTone(280, 'sine', 0.08, 0.08);
}
