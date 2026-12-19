import { expect, it } from 'vitest';
import { selectAdapters } from '../src/backend.js';
import type { MidiBackend } from '../src/gen1/adapter.js';

const neverMidi: MidiBackend = {
  list: async () => { throw new Error('Unexpected native MIDI access'); },
  open: async () => { throw new Error('Unexpected native MIDI access'); },
};
const ids = (env: NodeJS.ProcessEnv) => selectAdapters(env, neverMidi).map(a => a.id);

it.each([
  [{}, ['katana-gen3']],
  [{ KATANA_BACKEND: 'gen3' }, ['katana-gen3']],
  [{ KATANA_BACKEND: 'gen1' }, ['katana-gen1']],
  [{ KATANA_ENABLE_AUDIO_ANALYSIS: '1' }, ['audio-analysis', 'katana-gen3']],
  [{ KATANA_BACKEND: 'gen1', KATANA_ENABLE_AUDIO_ANALYSIS: '1' }, ['audio-analysis', 'katana-gen1']],
  [{ KATANA_MODE: 'audio-analysis', KATANA_BACKEND: 'gen1', KATANA_GEN1_ENABLE_HARDWARE: '1' }, ['audio-analysis']],
] as const)('selects adapters for %j', (env, expected) => {
  expect(ids(env)).toEqual(expected);
});

it('gives every adapter a display name', () => {
  for (const env of [{}, { KATANA_BACKEND: 'gen1' }, { KATANA_MODE: 'audio-analysis' }])
    for (const adapter of selectAdapters(env, neverMidi)) expect(adapter.displayName).not.toBe('');
});

it.each([
  [{ KATANA_BACKEND: 'toString' }, 'Unknown KATANA_BACKEND'],
  [{ KATANA_BACKEND: 'genI', KATANA_ENABLE_AUDIO_ANALYSIS: '1' }, 'Unknown KATANA_BACKEND'],
  [{ KATANA_MODE: 'tones' }, 'Unknown KATANA_MODE'],
] as const)('rejects %j before any adapter is selected', (env, message) => {
  expect(() => selectAdapters(env, neverMidi)).toThrow(message);
});
