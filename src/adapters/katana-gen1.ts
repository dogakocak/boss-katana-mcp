import type { AmpAdapter } from '../core/adapter.js';
import { Gen1MidiAdapter, type MidiBackend } from '../gen1/adapter.js';
import { registerGen1Tools } from '../gen1/tools.js';

/** BOSS KATANA-50 Gen 1 directly over USB MIDI SysEx. Experimental; hardware and writes are opt-in. */
export function createKatanaGen1Adapter(midi: MidiBackend): AmpAdapter {
  return {
    id: 'katana-gen1',
    displayName: 'BOSS KATANA Gen 1 (experimental)',
    register(server, env) {
      registerGen1Tools(server, new Gen1MidiAdapter(midi, {
        hardwareEnabled: env.KATANA_GEN1_ENABLE_HARDWARE === '1',
        modelConfirmed: env.KATANA_GEN1_MODEL_CONFIRMED === '1',
        allowWrites: env.KATANA_GEN1_ALLOW_WRITES === '1',
        lowMasterConfirmed: env.KATANA_GEN1_LOW_MASTER_CONFIRMED === '1',
      }));
    },
  };
}
