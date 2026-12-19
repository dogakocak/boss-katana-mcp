import type { AmpAdapter } from '../core/adapter.js';
import { AudioAnalysisArchive } from '../audio-analysis/archive.js';
import { registerAudioAnalysisTools } from '../audio-analysis/tools.js';

/** Offline audio analysis archive. Not an amp: it never touches hardware, but it plugs in the same way. */
export const audioAnalysisAdapter: AmpAdapter = {
  id: 'audio-analysis',
  displayName: 'Audio analysis',
  register(server, env) {
    registerAudioAnalysisTools(server, new AudioAnalysisArchive(env.KATANA_AUDIO_ANALYSIS_DIR));
  },
};
