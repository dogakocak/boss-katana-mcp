#!/usr/bin/env node
// Client-side bridge AFTER the agent downloads the official WAV in the user's browser.
// Does not automate Songsterr, scrape streams, read browser credentials or touch an amp.
import { parseArgs } from 'node:util';
import { stat, copyFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/sdk/client/stdio.js';
import { MAX_AUDIO_BYTES } from '../dist/audio-analysis/wav.js';
import { defaultAnalysisRoot } from '../dist/audio-analysis/archive.js';
import { songsterrSource } from '../dist/audio-analysis/source.js';

const { values, positionals } = parseArgs({ allowPositionals: true, options: {
  title: { type: 'string' }, artist: { type: 'string' }, track: { type: 'string' }, section: { type: 'string' },
  start: { type: 'string' }, duration: { type: 'string' }, archive: { type: 'string' },
  'source-confirmed': { type: 'boolean', default: false },
} });
if (positionals.length !== 2 || !values['source-confirmed']) {
  throw new Error('Usage: node scripts/Analyze-Songsterr.mjs SONGSTERR_URL OFFICIAL_WAV --source-confirmed [--title TEXT --artist TEXT --track TEXT --section TEXT --start SECONDS --duration SECONDS --archive DIRECTORY]');
}
const [url, sourceFile] = positionals;
songsterrSource(url);
const info = await stat(sourceFile);
if (!info.isFile() || info.size > MAX_AUDIO_BYTES || !sourceFile.toLowerCase().endsWith('.wav'))
  throw new Error('Expected a completed official WAV export, maximum 128 MiB.');
const client = new Client({ name: 'songsterr-analysis-client', version: '1.0.0' });
const transport = new StdioClientTransport({ command: process.execPath,
  args: [fileURLToPath(new URL('../dist/index.js', import.meta.url))],
  env: { ...getDefaultEnvironment(), NODE_OPTIONS: '', KATANA_MODE: 'audio-analysis',
    KATANA_AUDIO_ANALYSIS_DIR: resolve(values.archive ?? process.env.KATANA_AUDIO_ANALYSIS_DIR ?? defaultAnalysisRoot()) },
  stderr: 'inherit' });
const call = async (name, args) => {
  const result = await client.callTool({ name, arguments: args }, undefined, { timeout: 120000 });
  if (result.isError) throw new Error(result.content.filter(x => x.type === 'text').map(x => x.text).join('\n'));
  return JSON.parse(result.content.find(x => x.type === 'text').text);
};
try {
  await client.connect(transport);
  const request = await call('audio_analysis_request', { url,
    ...(values.title ? { title: values.title } : {}), ...(values.artist ? { artist: values.artist } : {}),
    ...(values.track ? { trackLabel: values.track } : {}), ...(values.section ? { sectionLabel: values.section } : {}),
    ...(values.start ? { startSeconds: Number(values.start) } : {}),
    ...(values.duration ? { durationSeconds: Number(values.duration) } : {}),
  });
  const fileName = `${randomUUID()}.wav`;
  await copyFile(sourceFile, join(request.acquisition.inbox, fileName), constants.COPYFILE_EXCL);
  const completed = await call('audio_analysis_import', { id: request.id, fileName, sourceConfirmed: true });
  // Prove the stored analysis is independently retrievable through the same MCP interface.
  const stored = await call('audio_analysis_get', { id: completed.id });
  const found = await call('audio_analysis_list', { url });
  if (stored.status !== 'analyzed' || !found.results.some(x => x.id === stored.id))
    throw new Error('Saved analysis could not be retrieved by ID and URL.');
  console.log(JSON.stringify({ id: stored.id, status: stored.status, paths: stored.paths,
    source: stored.request.source, measurements: stored.report.measurements.measured,
    range: stored.report.measurements.range, sections: stored.report.measurements.sections.length,
    audioSha256: stored.report.audio.sha256, retrievalVerified: true, deviceIO: false }, null, 2));
} finally { await client.close(); }
