import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { createCdpBts } from './bts.js';
import { cdpPort } from './cdp.js';
import { createLaunchDeps, launch } from './launcher.js';
import { createCdpLibrary } from './library.js';
import { registerLibraryTools } from './library-tools.js';
import { registerKatanaTools } from './tools.js';
import { Gen1MidiAdapter, type MidiBackend } from './gen1/adapter.js';
import { createNativeMidiBackend } from './gen1/native-midi.js';
import { registerGen1Tools } from './gen1/tools.js';
import { AudioAnalysisArchive } from './audio-analysis/archive.js';
import { registerAudioAnalysisTools } from './audio-analysis/tools.js';

export function registerBackend(server: McpServer, env: NodeJS.ProcessEnv = process.env,
  midi: MidiBackend = createNativeMidiBackend()): void {
  const mode = env.KATANA_MODE ?? 'tone';
  if (!['tone', 'audio-analysis'].includes(mode)) throw new Error(`Unknown KATANA_MODE: ${mode}. Use tone or audio-analysis.`);
  if (mode === 'audio-analysis' || env.KATANA_ENABLE_AUDIO_ANALYSIS === '1') {
    registerAudioAnalysisTools(server, new AudioAnalysisArchive(env.KATANA_AUDIO_ANALYSIS_DIR));
    // Analysis-only mode never registers amp tools, even when hardware/write gates are set.
    if (mode === 'audio-analysis') return;
  }
  const backend = env.KATANA_BACKEND ?? 'gen3';
  if (backend === 'gen3') {
    const port = cdpPort(env);
    registerKatanaTools(server, { bts: createCdpBts(port), launch: () => launch(createLaunchDeps(port)) });
    registerLibraryTools(server, { lib: createCdpLibrary(port) });
  } else if (backend === 'gen1') {
    registerGen1Tools(server, new Gen1MidiAdapter(midi, {
      hardwareEnabled: env.KATANA_GEN1_ENABLE_HARDWARE === '1',
      modelConfirmed: env.KATANA_GEN1_MODEL_CONFIRMED === '1',
      allowWrites: env.KATANA_GEN1_ALLOW_WRITES === '1',
      lowMasterConfirmed: env.KATANA_GEN1_LOW_MASTER_CONFIRMED === '1',
    }));
  } else throw new Error(`Unknown KATANA_BACKEND: ${backend}. Use gen3 (default) or gen1.`);
}
