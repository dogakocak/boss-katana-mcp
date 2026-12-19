import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerAdapters, type AmpAdapter } from './core/adapter.js';
import { audioAnalysisAdapter } from './adapters/audio-analysis.js';
import { createKatanaGen1Adapter } from './adapters/katana-gen1.js';
import { katanaGen3Adapter } from './adapters/katana-gen3.js';
import type { MidiBackend } from './gen1/adapter.js';
import { createNativeMidiBackend } from './gen1/native-midi.js';

/** Picks the adapters the env asks for, in registration order. Throws on unknown values instead of guessing. */
export function selectAdapters(env: NodeJS.ProcessEnv = process.env,
  midi: MidiBackend = createNativeMidiBackend()): AmpAdapter[] {
  const mode = env.KATANA_MODE ?? 'tone';
  if (!['tone', 'audio-analysis'].includes(mode)) throw new Error(`Unknown KATANA_MODE: ${mode}. Use tone or audio-analysis.`);
  // Analysis-only mode never selects an amp, even when hardware/write gates are set.
  if (mode === 'audio-analysis') return [audioAnalysisAdapter];
  const amps: Record<string, () => AmpAdapter> = {
    gen3: () => katanaGen3Adapter,
    gen1: () => createKatanaGen1Adapter(midi),
  };
  const backend = env.KATANA_BACKEND ?? 'gen3';
  if (!Object.hasOwn(amps, backend)) throw new Error(`Unknown KATANA_BACKEND: ${backend}. Use gen3 (default) or gen1.`);
  return env.KATANA_ENABLE_AUDIO_ANALYSIS === '1' ? [audioAnalysisAdapter, amps[backend]()] : [amps[backend]()];
}

export function registerBackend(server: McpServer, env: NodeJS.ProcessEnv = process.env,
  midi: MidiBackend = createNativeMidiBackend()): void {
  registerAdapters(server, selectAdapters(env, midi), env);
}
