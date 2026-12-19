import type { AmpAdapter } from '../core/adapter.js';
import { createCdpBts } from '../bts.js';
import { cdpPort } from '../cdp.js';
import { createLaunchDeps, launch } from '../launcher.js';
import { createCdpLibrary } from '../library.js';
import { registerLibraryTools } from '../library-tools.js';
import { registerKatanaTools } from '../tools.js';

/** BOSS KATANA Gen 3 through BOSS TONE STUDIO's WebView2 page over the Chrome DevTools Protocol. */
export const katanaGen3Adapter: AmpAdapter = {
  id: 'katana-gen3',
  displayName: 'BOSS KATANA Gen 3',
  register(server, env) {
    const port = cdpPort(env);
    registerKatanaTools(server, { bts: createCdpBts(port), launch: () => launch(createLaunchDeps(port)) });
    registerLibraryTools(server, { lib: createCdpLibrary(port) });
  },
};
