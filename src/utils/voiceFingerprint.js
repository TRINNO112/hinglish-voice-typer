/**
 * Lightweight 16 kHz PCM conversion & local acoustic voice-fingerprint matcher.
 * Runs 100% in the browser on the exact same live PCM stream — zero extra mic access,
 * zero extra bandwidth on weak internet, zero latency between speakers.
 */

const TARGET_SAMPLE_RATE = 16000;

/**
 * Downsamples Float32 PCM from any browser sample rate (e.g. 44.1 / 48 kHz)
 * to mono 16 kHz 16-bit little-endian PCM using box averaging + clamping.
 */
export function downsampleTo16kPcm16(float32, inputSampleRate) {
  if (!float32 || float32.length === 0) return new Int16Array(0);

  if (inputSampleRate === TARGET_SAMPLE_RATE) {
    const out = new Int16Array(float32.length);
    for (let i = 0; i < float32.length; i++) {
      const s = Math.max(-1, Math.min(1, float32[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }

  const ratio = inputSampleRate / TARGET_SAMPLE_RATE;
  const outLen = Math.max(1, Math.floor(float32.length / ratio));
  const out = new Int16Array(outLen);

  let offsetBuffer = 0;
  for (let i = 0; i < outLen; i++) {
    const nextOffset = Math.min(float32.length, Math.round((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = offsetBuffer; j < nextOffset; j++) {
      sum += float32[j];
      count++;
    }
    offsetBuffer = nextOffset;
    const sample = count > 0 ? Math.max(-1, Math.min(1, sum / count)) : 0;
    out[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
  }
  return out;
}

/**
 * Safely encodes an Int16Array (little-endian PCM16) to base64 without call-stack overflow.
 */
export function int16ToBase64(int16) {
  const bytes = new Uint8Array(int16.buffer, int16.byteOffset, int16.byteLength);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function estimatePitchHz(samples, sampleRate) {
  const minLag = Math.floor(sampleRate / 380);
  const maxLag = Math.min(samples.length - 1, Math.floor(sampleRate / 70));
  if (maxLag <= minLag + 4) return 0;

  let energy = 0;
  for (let i = 0; i < samples.length; i++) energy += samples[i] * samples[i];
  if (energy < 0.002) return 0;

  let bestLag = 0;
  let bestCorr = 0;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let corr = 0;
    const limit = samples.length - lag;
    for (let i = 0; i < limit; i++) {
      corr += samples[i] * samples[i + lag];
    }
    if (corr > bestCorr) {
      bestCorr = corr;
      bestLag = lag;
    }
  }

  // Require clear periodicity so unvoiced noise/consonants don't pollute pitch estimates
  if (bestLag === 0 || bestCorr < energy * 0.28) return 0;
  return sampleRate / bestLag;
}

const BAND_FREQS_HZ = [125, 210, 320, 480, 700, 1000, 1400, 1950, 2600, 3400];

function computeGoertzelBands(samples, sampleRate) {
  const n = samples.length;
  const raw = new Array(BAND_FREQS_HZ.length);
  let sum = 0;

  for (let b = 0; b < BAND_FREQS_HZ.length; b++) {
    const omega = (2 * Math.PI * BAND_FREQS_HZ[b]) / sampleRate;
    const coeff = 2 * Math.cos(omega);
    let q0 = 0;
    let q1 = 0;
    let q2 = 0;
    for (let i = 0; i < n; i++) {
      // Hann window spreads harmonic energy smoothly across adjacent formant bands
      const w = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1)));
      q0 = coeff * q1 - q2 + samples[i] * w;
      q2 = q1;
      q1 = q0;
    }
    const power = Math.max(0, q1 * q1 + q2 * q2 - q1 * q2 * coeff);
    const mag = Math.log1p(Math.sqrt(power));
    raw[b] = mag;
    sum += mag;
  }

  if (sum <= 1e-6) return raw.fill(0);
  return raw.map((v) => v / sum);
}

function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function cosineDistance(a, b) {
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  if (magA <= 1e-9 || magB <= 1e-9) return 0.5;
  const sim = Math.max(-1, Math.min(1, dot / (Math.sqrt(magA) * Math.sqrt(magB))));
  return 1 - sim;
}

/**
 * Tracks per-utterance vocal timbre & pitch profiles across continuous speech
 * to automatically label Author 1, Author 2, etc., without interrupting streaming.
 */
export class VoiceFingerprintTracker {
  constructor() {
    this.profiles = new Map(); // speakerId -> { f0Hz, bands, samples }
    this.baselineRms = 0.04;
    this.resetTurn();
  }

  resetTurn() {
    this.pitches = [];
    this.bandSum = new Array(BAND_FREQS_HZ.length).fill(0);
    this.rmsSum = 0;
    this.zcrSum = 0;
    this.voicedFrames = 0;
    this.turnStartAt = 0;
  }

  reset() {
    this.profiles.clear();
    this.baselineRms = 0.04;
    this.resetTurn();
  }

  pushFrame(int16Samples, sampleRate = TARGET_SAMPLE_RATE) {
    if (!int16Samples || int16Samples.length < 256) return 0;

    const len = Math.min(int16Samples.length, 1024);
    const floatFrame = new Float32Array(len);
    let sumSq = 0;
    let zeroCrossings = 0;
    for (let i = 0; i < len; i++) {
      const v = int16Samples[i] / 0x8000;
      floatFrame[i] = v;
      sumSq += v * v;
      if (i > 0 && ((floatFrame[i - 1] >= 0 && v < 0) || (floatFrame[i - 1] < 0 && v >= 0))) {
        zeroCrossings++;
      }
    }

    const rms = Math.sqrt(sumSq / len);
    const zcr = zeroCrossings / len;

    // Track only active speech frames
    if (rms >= 0.018) {
      if (!this.turnStartAt) this.turnStartAt = Date.now();
      const pitch = estimatePitchHz(floatFrame, sampleRate);
      if (pitch >= 70 && pitch <= 380) {
        this.pitches.push(pitch);
        if (this.pitches.length > 90) this.pitches.shift();
      }
      const bands = computeGoertzelBands(floatFrame, sampleRate);
      for (let b = 0; b < BAND_FREQS_HZ.length; b++) {
        this.bandSum[b] += bands[b];
      }
      this.rmsSum += rms;
      this.zcrSum += zcr;
      this.voicedFrames++;
    }

    return rms;
  }

  consumeTurn(wordCount = 0) {
    const count = this.voicedFrames;
    const now = Date.now();
    const durationMs = this.turnStartAt ? Math.max(250, now - this.turnStartAt) : 0;

    if (count < 2) {
      this.resetTurn();
      return { fingerprint: null, prosody: null };
    }

    const avgRms = this.rmsSum / count;
    const avgZcr = this.zcrSum / count;
    const f0Hz = median(this.pitches);
    const bands = this.bandSum.map((v) => v / count);

    const prevBase = this.baselineRms;
    const energyRatio = avgRms / Math.max(0.015, prevBase);
    this.baselineRms = prevBase * 0.8 + avgRms * 0.2;

    const wordsPerSec = durationMs > 0 && wordCount > 0 ? wordCount / (durationMs / 1000) : 0;

    this.resetTurn();

    return {
      fingerprint: { f0Hz, bands, voicedFrames: count },
      prosody: {
        energyRatio,
        zcr: avgZcr,
        wordsPerSec,
        durationMs,
        sampleCount: count
      }
    };
  }

  getEnrolledCount() {
    return this.profiles.size;
  }

  /**
   * Matches an utterance fingerprint against enrolled speakers or enrolls a new speaker slot
   * (Author 1 -> Author 2 -> Author 3...) when a clearly distinct voice speaks.
   */
  matchOrEnroll(fingerprint, speakers = []) {
    const fallbackSpeaker = speakers[0] || { id: 'author-1', name: 'Author 1' };
    if (!fingerprint || fingerprint.voicedFrames < 4) {
      return { slotIndex: 0, enrolled: false, isNew: false };
    }

    // First voice ever -> Author 1
    if (this.profiles.size === 0) {
      this.profiles.set(fallbackSpeaker.id, {
        f0Hz: fingerprint.f0Hz,
        bands: [...fingerprint.bands],
        samples: 1
      });
      return { slotIndex: 0, enrolled: true, isNew: true };
    }

    let bestSpeakerId = null;
    let bestDist = Infinity;

    for (const [id, profile] of this.profiles.entries()) {
      const spectralDist = cosineDistance(fingerprint.bands, profile.bands);
      let pitchDist = 0;
      if (fingerprint.f0Hz > 0 && profile.f0Hz > 0) {
        const semitones = Math.abs(12 * Math.log2(fingerprint.f0Hz / profile.f0Hz));
        pitchDist = Math.min(1, semitones / 10);
      }
      // Weighted distance: pitch contour + vocal-tract formant profile
      const dist = fingerprint.f0Hz > 0 && profile.f0Hz > 0
        ? pitchDist * 0.62 + spectralDist * 2.4
        : spectralDist * 3.0;

      if (dist < bestDist) {
        bestDist = dist;
        bestSpeakerId = id;
      }
    }

    const NEW_VOICE_THRESHOLD = 0.24;
    if (bestDist > NEW_VOICE_THRESHOLD && this.profiles.size < 4) {
      // Find next unenrolled speaker slot (slot 2 -> Author 2, etc.)
      let nextIdx = -1;
      for (let i = 0; i < speakers.length; i++) {
        if (!this.profiles.has(speakers[i].id)) {
          nextIdx = i;
          break;
        }
      }
      if (nextIdx === -1) nextIdx = speakers.length;

      const targetId = speakers[nextIdx]?.id || `pending-slot-${nextIdx}`;
      if (nextIdx < speakers.length) {
        this.profiles.set(targetId, {
          f0Hz: fingerprint.f0Hz,
          bands: [...fingerprint.bands],
          samples: 1
        });
      }
      return { slotIndex: nextIdx, enrolled: true, isNew: true, pendingFingerprint: nextIdx >= speakers.length ? fingerprint : null };
    }

    const matchIdx = speakers.findIndex((s) => s.id === bestSpeakerId);
    const resolvedIdx = matchIdx >= 0 ? matchIdx : 0;

    // Smoothly adapt matched speaker profile to natural emotion/volume shifts
    const existing = this.profiles.get(bestSpeakerId);
    if (existing && bestDist < NEW_VOICE_THRESHOLD * 0.85) {
      const w = 0.16;
      if (fingerprint.f0Hz > 0) {
        existing.f0Hz = existing.f0Hz > 0 ? existing.f0Hz * (1 - w) + fingerprint.f0Hz * w : fingerprint.f0Hz;
      }
      for (let i = 0; i < existing.bands.length; i++) {
        existing.bands[i] = existing.bands[i] * (1 - w) + fingerprint.bands[i] * w;
      }
      existing.samples += 1;
    }

    return { slotIndex: resolvedIdx, enrolled: false, isNew: false };
  }

  registerSpeakerProfile(speakerId, fingerprint) {
    if (!speakerId || !fingerprint) return;
    this.profiles.set(speakerId, {
      f0Hz: fingerprint.f0Hz,
      bands: [...fingerprint.bands],
      samples: 1
    });
  }
}
