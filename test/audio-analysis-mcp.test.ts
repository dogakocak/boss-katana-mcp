import { afterEach, expect, it, vi } from 'vitest';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { registerBackend } from '../src/backend.js';
import { wave } from './audio-analysis-fixtures.js';

const roots: string[] = [];
afterEach(async () => {
  for (const root of roots.splice(0)) {
    if (!root.startsWith(join(tmpdir(), 'katana-audio-mcp-test-'))) throw new Error('Unexpected test cleanup path');
    await rm(root, { recursive: true, force: true });
  }
});
const names = ['audio_analysis_request', 'audio_analysis_import', 'audio_analysis_list', 'audio_analysis_get'];

it('analysis-only mode exposes no amp tools even with all hardware gates enabled', async () => {
  const server = new McpServer({ name: 'analysis-test', version: '0' });
  const root = await mkdtemp(join(tmpdir(), 'katana-audio-mcp-test-')); roots.push(root);
  const midi = { list: vi.fn(() => { throw new Error('Unexpected MIDI'); }), open: vi.fn(() => { throw new Error('Unexpected MIDI'); }) };
  registerBackend(server, { KATANA_MODE: 'audio-analysis', KATANA_AUDIO_ANALYSIS_DIR: root,
    KATANA_BACKEND: 'gen1', KATANA_GEN1_ENABLE_HARDWARE: '1', KATANA_GEN1_ALLOW_WRITES: '1',
    KATANA_GEN1_LOW_MASTER_CONFIRMED: '1', KATANA_GEN1_MODEL_CONFIRMED: '1' }, midi);
  const client = new Client({ name: 'test', version: '0' });
  const [ct, st] = InMemoryTransport.createLinkedPair(); await server.connect(st); await client.connect(ct);
  const call = async (name: string, args: Record<string, unknown>) => {
    const result = await client.callTool({ name, arguments: args });
    expect(result.isError).not.toBe(true);
    return JSON.parse((result.content as { text: string }[])[0].text);
  };
  try {
    expect((await client.listTools()).tools.map(t => t.name)).toEqual(names);
    const request = await call('audio_analysis_request', {
      url: 'https://www.songsterr.com/a/wsa/example-tab-s123', title: 'Example', artist: 'Artist' });
    expect(request).toMatchObject({ status: 'awaiting_audio', deviceIO: false });
    expect(request.request.source.audioKind).toBe('songsterr-synth');
    const blocked = await client.callTool({ name: 'audio_analysis_import', arguments: {
      id: request.id, fileName: 'export.wav', sourceConfirmed: false } });
    expect(blocked.isError).toBe(true);
    await writeFile(join(request.acquisition.inbox, 'export.wav'), wave());
    const imported = await call('audio_analysis_import', { id: request.id, fileName: 'export.wav', sourceConfirmed: true });
    expect(imported.status).toBe('analyzed');
    const found = await call('audio_analysis_list', { query: 'Artist' });
    expect(found.results[0].id).toBe(request.id);
    const stored = await call('audio_analysis_get', { id: request.id });
    expect(stored.report.measurements.measured.spectrum.centroidHz).toBeCloseTo(1000, 0);
    expect(stored.report.toneUse.numericalKatanaParameters).toBeNull();
    expect((await client.callTool({ name: 'katana_gen1_set', arguments: { key: 'TemporaryGain', value: 80 } })).isError).toBe(true);
    expect(midi.list).not.toHaveBeenCalled(); expect(midi.open).not.toHaveBeenCalled();
  } finally { await client.close(); await server.close(); }
});

it.each(['gen1', 'gen3'])('optionally adds archive retrieval to %s without changing existing tool names', backend => {
  const baseline: string[] = [];
  registerBackend({ registerTool: (name: string) => baseline.push(name) } as unknown as McpServer,
    { KATANA_BACKEND: backend });
  const tools: string[] = [];
  const server = { registerTool: (name: string) => tools.push(name) } as unknown as McpServer;
  registerBackend(server, { KATANA_BACKEND: backend, KATANA_ENABLE_AUDIO_ANALYSIS: '1' });
  expect(tools).toEqual([...names, ...baseline]);
  expect(tools).toContain(backend === 'gen1' ? 'katana_gen1_apply_tone' : 'katana_set');
});

it('rejects an unknown mode rather than exposing amp tools', () => {
  const server = { registerTool: vi.fn() } as unknown as McpServer;
  expect(() => registerBackend(server, { KATANA_MODE: 'audio-anlysis' })).toThrow('Unknown KATANA_MODE');
  expect(server.registerTool).not.toHaveBeenCalled();
});
