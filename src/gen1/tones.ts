import { Gen1Error } from './protocol.js';
import { TEMPORARY_LEVEL_WRITE_CEILING } from './parameters.js';

// A starting sound chosen by ear may differ with guitar, pickup and speaker.
// Values are raw DSP values, not translations of the physical knob positions.
export const METAL_TONE = Object.freeze([
  ['TemporaryAmpType', 23], // SLDN / default Brown; NOT panel code 4.
  ['BoosterOn', 0], ['ModOn', 0], ['FxOn', 0], ['DelayOn', 0], ['ReverbOn', 0],
  ['TemporaryGain', 85], ['TemporaryBass', 60], ['TemporaryMiddle', 40],
  ['TemporaryTreble', 65], ['TemporaryPresence', 45],
  ['NoiseSuppressorOn', 1], ['NoiseSuppressorThreshold', 55],
].map(([key, value]) => Object.freeze({ key: key as string, value: value as number })));

export const TONE_INPUT_NAMES = ['metal', 'break-stuff', 'douche-bag', 'hot-dog',
  'livin-it-up', 'breakstuff', 'douchebag', 'hotdog', 'livinitup', 'livin it up'] as const;

interface TonePreset {
  readonly name: string;
  readonly label: string;
  readonly changes: typeof METAL_TONE;
  readonly requiredReadbacks: readonly Readonly<{ key: string; raw: number }>[];
  readonly limitations: string;
  readonly evidence: string;
}

function song(name: string, label: string, gain: number, bass: number, middle: number,
  treble: number, presence: number, threshold: number, cleanDelay = false): TonePreset {
  const values: [string, number][] = [
    ['TemporaryAmpType', cleanDelay ? 8 : 23],
    ['BoosterOn', 0], ['ModOn', 0], ['FxOn', 0], ['ReverbOn', 0],
    ['TemporaryGain', gain], ['TemporaryBass', bass], ['TemporaryMiddle', middle],
    ['TemporaryTreble', treble], ['TemporaryPresence', presence],
    ['NoiseSuppressorOn', 1], ['NoiseSuppressorThreshold', threshold],
    ...(cleanDelay ? [['DelayLevel', 45] as [string, number]] : []),
    ['DelayOn', cleanDelay ? 1 : 0],
  ];
  return Object.freeze({ name, label,
    changes: Object.freeze(values.map(([key, value]) => Object.freeze({ key, value }))),
    requiredReadbacks: Object.freeze(cleanDelay ? [
      Object.freeze({ key: 'DelayTime', raw: 456 }),
      Object.freeze({ key: 'DelayFeedback', raw: 35 }),
    ] : []),
    limitations: 'Experimental hand-selected approximation, not an artist preset; listening unverified.' +
      (cleanDelay ? ' Delay algorithm is preserved, not identified. Time 456 and feedback 35 must already match; these fields are read-only. Exact song tempo unverified.' : '') +
      (name === 'hot-dog' ? ' Heavy rhythm only; the verse envelope filter is unsupported.' : ''),
    evidence: `docs/gen1-${name}-2026-10-28.md`,
  });
}

const PRESETS: readonly TonePreset[] = Object.freeze([
  Object.freeze({ name: 'metal', label: 'Metal', changes: METAL_TONE,
    requiredReadbacks: Object.freeze([]),
    limitations: 'Experimental starting sound, not an artist preset; listening unverified.',
    evidence: 'docs/gen1-hardware-metal-2026-10-23.md' }),
  song('break-stuff', 'Limp Bizkit — Break Stuff', 72, 62, 32, 60, 38, 50),
  song('douche-bag', 'Limp Bizkit — Douche Bag', 78, 60, 45, 58, 35, 55),
  song('hot-dog', 'Limp Bizkit — Hot Dog (heavy rhythm)', 80, 62, 38, 62, 42, 55),
  song('livin-it-up', 'Limp Bizkit — Livin’ It Up (delayed intro)', 35, 48, 55, 60, 35, 30, true),
]);

export function listTonePresets() {
  return { presets: PRESETS, experimental: true, deviceIO: false, savedToPatch: false,
    defaultOutputLevel: 5, outputLevelCeiling: TEMPORARY_LEVEL_WRITE_CEILING };
}

export function tonePlan(name: string, outputLevel: number = 5) {
  const compact = name.trim().toLowerCase().replace(/[\s'’_-]/g, '');
  const preset = PRESETS.find(p => p.name.replaceAll('-', '') === compact);
  if (!preset) throw new Gen1Error(`Unknown Gen 1 tone; available: ${PRESETS.map(p => p.name).join(', ')}.`);
  if (!Number.isInteger(outputLevel) || outputLevel < 0 || outputLevel > TEMPORARY_LEVEL_WRITE_CEILING)
    throw new Gen1Error(`outputLevel must be an integer in 0..${TEMPORARY_LEVEL_WRITE_CEILING}.`);
  return { ...preset, experimental: true, rawValues: true,
    requestedOutputLevel: outputLevel,
    outputPolicy: 'Pre-read all fields; reduce temporary LEVEL to 0 first; final LEVEL is min(previous, requested). No patch save. Physical MASTER must remain low.',
    warning: 'Sequential, not atomic. Stops and locks on uncertainty; no automatic retry or rollback. Readback does not prove the audible result.' };
}
