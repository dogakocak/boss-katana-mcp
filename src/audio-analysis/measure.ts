import { decodeFrames, inspectWave, MAX_ANALYSIS_SECONDS } from './wav.js';

const FFT_SIZE = 2048;
const db = (x: number): number | null => x > 0 ? Math.round(20 * Math.log10(x) * 100) / 100 : null;
const rounded = (x: number) => Math.round(x * 1000) / 1000;

/** Radix-2 FFT power. Channel powers are added, avoiding stereo phase cancellation. */
function addSpectrum(samples: Float32Array, channels: number, channel: number, start: number, power: Float64Array) {
  const real = new Float64Array(FFT_SIZE), imag = new Float64Array(FFT_SIZE);
  for (let i = 0; i < FFT_SIZE; i++) real[i] = samples[(start + i) * channels + channel] *
    (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (FFT_SIZE - 1)));
  for (let i = 1, j = 0; i < FFT_SIZE; i++) {
    let bit = FFT_SIZE >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) [real[i], real[j]] = [real[j], real[i]];
  }
  for (let length = 2; length <= FFT_SIZE; length *= 2) {
    const angle = -2 * Math.PI / length, wr = Math.cos(angle), wi = Math.sin(angle);
    for (let start = 0; start < FFT_SIZE; start += length) {
      let r = 1, im = 0;
      for (let j = 0; j < length / 2; j++) {
        const a = start + j, b = a + length / 2;
        const tr = r * real[b] - im * imag[b], ti = r * imag[b] + im * real[b];
        real[b] = real[a] - tr; imag[b] = imag[a] - ti;
        real[a] += tr; imag[a] += ti;
        const next = r * wr - im * wi; im = r * wi + im * wr; r = next;
      }
    }
  }
  for (let k = 0; k < power.length; k++) power[k] += (real[k] ** 2 + imag[k] ** 2) *
    (k > 0 && k < FFT_SIZE / 2 ? 2 : 1);
}

function spectrumSummary(power: Float64Array, rate: number) {
  const bands = { bass20to250: 0, mid250to2000: 0, treble2000to8000: 0, above8000: 0 };
  let total = 0, moment = 0;
  for (let k = 1; k < power.length; k++) {
    const hz = k * rate / FFT_SIZE;
    if (hz < 20) continue;
    const value = power[k]; total += value; moment += hz * value;
    if (hz < 250) bands.bass20to250 += value;
    else if (hz < 2000) bands.mid250to2000 += value;
    else if (hz < 8000) bands.treble2000to8000 += value;
    else bands.above8000 += value;
  }
  let cumulative = 0, rolloff: number | null = null;
  for (let k = 1; total > 0 && k < power.length; k++) {
    const hz = k * rate / FFT_SIZE;
    if (hz < 20) continue;
    cumulative += power[k];
    if (cumulative >= total * 0.85) { rolloff = rounded(hz); break; }
  }
  return { centroidHz: total ? rounded(moment / total) : null, rolloff85Hz: rolloff,
    bandEnergyPercent: Object.fromEntries(Object.entries(bands).map(([key, value]) => [key, total ? rounded(value / total * 100) : 0])) };
}

/** Repeated attacks can be played notes, drums or echoes. Never identifies a delay effect. */
function repetitions(envelope: number[]) {
  const novelty = envelope.slice(1).map((value, i) => Math.max(0, value - envelope[i]));
  const mean = novelty.reduce((sum, x) => sum + x, 0) / (novelty.length || 1);
  const centered = novelty.map(x => x - mean);
  const scores: { intervalMs: number; correlation: number }[] = [];
  for (let lag = 8; lag <= 100 && lag < centered.length / 3; lag++) {
    let cross = 0, left = 0, right = 0;
    for (let i = lag; i < centered.length; i++) {
      cross += centered[i] * centered[i - lag]; left += centered[i] ** 2; right += centered[i - lag] ** 2;
    }
    const correlation = left && right ? cross / Math.sqrt(left * right) : 0;
    if (correlation >= 0.35) scores.push({ intervalMs: lag * 10, correlation: rounded(correlation) });
  }
  const picked: typeof scores = [];
  for (const item of scores.sort((a, b) => b.correlation - a.correlation)) {
    if (picked.every(x => Math.abs(x.intervalMs - item.intervalMs) >= 50)) picked.push(item);
    if (picked.length === 3) break;
  }
  return { candidates: picked, delayConfirmed: false as const,
    interpretation: 'Unverified repeated-attack intervals; rhythm and echoes are confounded. Not a delay-time recommendation.' };
}

export function analyzeWave(bytes: Buffer, startSeconds = 0, durationSeconds?: number) {
  const info = inspectWave(bytes);
  const duration = durationSeconds ?? info.durationSeconds - startSeconds;
  if (!Number.isFinite(startSeconds) || startSeconds < 0 || !Number.isFinite(duration) || duration < 1 ||
    duration > MAX_ANALYSIS_SECONDS || startSeconds + duration > info.durationSeconds + 1 / info.sampleRate)
    throw new Error('Select an existing WAV range of 1..600 seconds; longer files require an explicit range.');
  const first = Math.round(startSeconds * info.sampleRate);
  const count = Math.min(Math.round(duration * info.sampleRate), info.frames - first);
  const globalPower = new Float64Array(FFT_SIZE / 2 + 1);
  let totalSquares = 0, peak = 0, clipped = 0, sampleCount = 0, spectralFrames = 0;
  const sections = [];
  for (let offset = 0; offset < count;) {
    const frames = Math.min(info.sampleRate * 20, count - offset);
    const samples = decodeFrames(bytes, info, first + offset, frames);
    let squares = 0, sectionPeak = 0, sectionClipped = 0;
    const envelope = [];
    const energyHop = Math.max(1, Math.round(info.sampleRate / 100));
    let hopSquares = 0, hopCount = 0;
    for (let i = 0; i < samples.length; i++) {
      const abs = Math.abs(samples[i]); squares += abs * abs; hopSquares += abs * abs; hopCount++;
      sectionPeak = Math.max(sectionPeak, abs);
      if (abs >= 0.999) sectionClipped++;
      if (hopCount === energyHop * info.channels) { envelope.push(Math.sqrt(hopSquares / hopCount)); hopSquares = 0; hopCount = 0; }
    }
    const power = new Float64Array(globalPower.length);
    const positions = Math.min(128, Math.floor(frames / FFT_SIZE));
    for (let p = 0; p < positions; p++) {
      const start = positions === 1 ? 0 : Math.round(p * (frames - FFT_SIZE) / (positions - 1));
      for (let channel = 0; channel < info.channels; channel++) addSpectrum(samples, info.channels, channel, start, power);
    }
    // Weight sampled spectra by represented time, including a shorter final section.
    for (let k = 0; k < power.length; k++) globalPower[k] += positions ? power[k] / positions * frames : 0;
    const rms = Math.sqrt(squares / samples.length);
    sections.push({ startSeconds: rounded((first + offset) / info.sampleRate), durationSeconds: rounded(frames / info.sampleRate),
      rmsDbfs: db(rms), peakDbfs: db(sectionPeak), crestDb: rms ? db(sectionPeak / rms) : null,
      clippedSampleFraction: sectionClipped / samples.length, spectrum: spectrumSummary(power, info.sampleRate),
      repetitions: repetitions(envelope), spectralFrames: positions * info.channels });
    totalSquares += squares; peak = Math.max(peak, sectionPeak); clipped += sectionClipped;
    sampleCount += samples.length; spectralFrames += positions * info.channels;
    offset += frames;
  }
  const rms = Math.sqrt(totalSquares / sampleCount);
  return { format: info, range: { startSeconds: first / info.sampleRate, durationSeconds: count / info.sampleRate },
    method: { name: 'deterministic-signal-features', fftSize: FFT_SIZE, window: 'Hann', spectralFrames,
      spectralSampling: 'Up to 128 uniformly spaced frames per channel per 20-second section; channel powers summed.',
      sectionSeconds: 20, envelopeHopApproxMs: 10, modelTraining: false },
    measured: { rmsDbfs: db(rms), peakDbfs: db(peak), crestDb: rms ? db(peak / rms) : null,
      clippedSampleFraction: clipped / sampleCount, spectrum: spectrumSummary(globalPower, info.sampleRate) },
    quality: { silentOrNearSilent: rms < 0.0001, clippingDetected: clipped > 0 }, sections,
    limitations: [
      'Songsterr synth export, not the artist recording or original amplifier settings.',
      'Full-mix measurements cannot isolate guitar from bass, drums or other instruments.',
      'Spectral balance depends on notes, tuning and arrangement as well as tone; percentages are not Katana EQ values.',
      'Repeated attacks do not establish delay; gain, amp model, reverb, modulation and effect algorithms remain unidentified.',
      'Samples at or above 0.999 full scale trigger a clipping warning; this threshold alone does not prove waveform clipping.',
      'No audio similarity score, artist-match verification, AI training, tone application or hardware I/O.',
    ] };
}
