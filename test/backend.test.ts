import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { expect, it, vi } from 'vitest';
import { registerBackend } from '../src/backend.js';
import { createHandlers } from '../src/tools.js';
import { McpServer as RealMcpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { MidiBackend } from '../src/gen1/adapter.js';

function registry() {
  const tools = new Map<string, (...args: any[]) => Promise<any>>();
  const server = { registerTool: (name: string, _config: unknown, handler: (...args: any[]) => Promise<any>) => tools.set(name, handler) } as unknown as McpServer;
  return { server, tools };
}
const neverMidi: MidiBackend = {
  list: async () => { throw new Error('Unexpected native MIDI access'); },
  open: async () => { throw new Error('Unexpected native MIDI access'); },
};

it('registers the Gen 3 tone, controls, slot and liveset tools by default and exposes no Gen 1 tools', () => {
  const r = registry(); registerBackend(r.server, {}, neverMidi);
  expect([...r.tools.keys()]).toEqual([
    'katana_status', 'katana_launch', 'katana_connect', 'katana_get', 'katana_set', 'katana_list_params', 'katana_controls',
    'katana_list_patches', 'katana_select_patch', 'katana_write',
    'katana_liveset_list', 'katana_liveset_create', 'katana_liveset_rename', 'katana_liveset_delete', 'katana_liveset_add_current',
    'katana_liveset_load', 'katana_liveset_to_amp', 'katana_liveset_from_amp', 'katana_liveset_export', 'katana_liveset_import',
  ]);
});
it.each([
  [{}, 9222],
  [{ KATANA_CDP_PORT: '9333' }, 9333],
  [{ KATANA_CDP_PORT: '1' }, 1],
  [{ KATANA_CDP_PORT: '65535' }, 65535],
] as const)('uses the same CDP port for tone and library tools with %j', async (env, port) => {
  const r = registry();
  const fetch = vi.fn().mockRejectedValue(new Error('offline'));
  vi.stubGlobal('fetch', fetch);
  try {
    registerBackend(r.server, env, neverMidi);
    for (const tool of ['katana_status', 'katana_liveset_list']) {
      fetch.mockClear();
      await r.tools.get(tool)!();
      expect(fetch).toHaveBeenCalledWith(`http://127.0.0.1:${port}/json/list`, expect.anything());
    }
  } finally {
    vi.unstubAllGlobals();
  }
});

it.each(['', 'abc', '0', '-1', '65536', '1.5', '9e3', '9222abc'])('rejects invalid KATANA_CDP_PORT %j', value => {
  expect(() => registerBackend(registry().server, { KATANA_CDP_PORT: value }, neverMidi))
    .toThrow('KATANA_CDP_PORT must be an integer from 1 to 65535');
});

it('selects isolated Gen 1 tools with hardware disabled unless explicitly opted in', async () => {
  const r = registry(); registerBackend(r.server, { KATANA_BACKEND: 'gen1' }, neverMidi);
  expect(r.tools.size).toBe(9);
  expect([...r.tools.keys()].every(k => k.startsWith('katana_gen1_'))).toBe(true);
  const status = JSON.parse((await r.tools.get('katana_gen1_status')!()).content[0].text);
  expect(status).toMatchObject({ hardwareEnabled: false, connected: false, writesEnabled: false });
  expect((await r.tools.get('katana_gen1_connect')!()).content[0].text).toContain('hardware disabled');
});
it('rejects misspelled backend without silently falling back to hardware', () => {
  expect(() => registerBackend(registry().server, { KATANA_BACKEND: 'genI' }, neverMidi)).toThrow('Unknown KATANA_BACKEND');
});
it('Gen 3 status and connect retain their handler contract with mocked BTS', async () => {
  const bts = {
    status: async () => ({ connected: true, patchName: 'GEN3', colors: [0, 1, 2, 0, 1] }),
    connect: async () => ({ started: false, already: true }),
    index: async () => [], read: async () => ({}), write: async () => ({}),
    controls: async () => ({ gafc: true, readings: [] }),
  };
  const h = createHandlers({ bts, launch: async () => ({ ok: true, message: 'unchanged' }) });
  expect(JSON.parse((await h.status()).content[0].text)).toMatchObject({ ampConnected: true, patchName: 'GEN3', activeVariation: { booster: 'green', mod: 'red', fx: 'yellow' } });
  expect(JSON.parse((await h.connect()).content[0].text)).toMatchObject({ ampConnected: true, patchName: 'GEN3' });
});

it('serves Gen 1 tools through the real MCP SDK with no hardware and validates input', async () => {
  const server = new RealMcpServer({ name: 'gen1-offline-test', version: '0' });
  registerBackend(server, { KATANA_BACKEND: 'gen1' }, neverMidi);
  const client = new Client({ name: 'test', version: '0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  try {
    const listed = await client.listTools(); expect(listed.tools).toHaveLength(9);
    const presets = await client.callTool({ name: 'katana_gen1_list_presets', arguments: {} });
    expect(JSON.parse((presets.content as { text: string }[])[0].text).presets).toHaveLength(5);
    for (const name of ['breakstuff', 'douchebag', 'hotdog', 'livin-it-up']) {
      const preview = await client.callTool({ name: 'katana_gen1_apply_tone', arguments: { name } });
      expect(JSON.parse((preview.content as { text: string }[])[0].text)).toMatchObject({ dryRun: true, deviceIO: false });
    }
    const result = await client.callTool({ name: 'katana_gen1_status', arguments: {} });
    expect(result.isError).not.toBe(true);
    const blocked = await client.callTool({ name: 'katana_gen1_connect', arguments: {} });
    expect(blocked.isError).toBe(true);
    const invalid = await client.callTool({ name: 'katana_gen1_set', arguments: { key: 'TemporaryGain', value: 95.5 } });
    expect(invalid.isError).toBe(true);
    const plan = await client.callTool({ name: 'katana_gen1_apply_tone', arguments: { name: 'metal' } });
    expect(JSON.parse((plan.content as { text: string }[])[0].text)).toMatchObject({ dryRun: true, deviceIO: false });
    const ceilingPlan = await client.callTool({ name: 'katana_gen1_apply_tone', arguments: { name: 'metal', outputLevel: 70 } });
    expect(ceilingPlan.isError).not.toBe(true);
    expect(JSON.parse((ceilingPlan.content as { text: string }[])[0].text)).toMatchObject({ requestedOutputLevel: 70, dryRun: true, deviceIO: false });
    const overCeiling = await client.callTool({ name: 'katana_gen1_apply_tone', arguments: { name: 'metal', outputLevel: 71 } });
    expect(overCeiling.isError).toBe(true);
    const invalidLevel = await client.callTool({ name: 'katana_gen1_set', arguments: { key: 'TemporaryLevel', value: 71 } });
    expect(invalidLevel.isError).toBe(true);
    expect((invalidLevel.content as { text: string }[])[0].text).toContain('ceiling 70');
    const apply = await client.callTool({ name: 'katana_gen1_apply_tone', arguments: { name: 'metal', dryRun: false } });
    expect(apply.isError).toBe(true);
  } finally { await client.close(); await server.close(); }
});
