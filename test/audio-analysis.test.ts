import { afterEach, describe, expect, it } from 'vitest';
import { mkdir, mkdtemp, symlink, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AudioAnalysisArchive } from '../src/audio-analysis/archive.js';
import { songsterrSource } from '../src/audio-analysis/source.js';
import { analyzeWave } from '../src/audio-analysis/measure.js';
import { decodeFrames, inspectWave } from '../src/audio-analysis/wav.js';

import { wave } from './audio-analysis-fixtures.js';

const url = 'https://www.songsterr.com/a/wsa/limp-bizkit-dirty-rotten-bizkit-tab-s520691';
const roots: string[] = [];
export async function archive() {
  const root = await mkdtemp(join(tmpdir(), 'katana-audio-test-')); roots.push(root);
  const value = new AudioAnalysisArchive(root);
  return value;
}
afterEach(async () => {
  for (const root of roots.splice(0)) {
    if (!root.startsWith(join(tmpdir(), 'katana-audio-test-'))) throw new Error('Unexpected test cleanup path');
    await rm(root, { recursive: true, force: true });
  }
});

describe('Songsterr source identity', () => {
  it('normalizes a tab and retains only the explicit part separately', () => {
    expect(songsterrSource(url.replace('www.', '') + '?part=2&tracking=secret#foo')).toMatchObject({
      songId: '520691', url, requestedPart: '2', audioKind: 'songsterr-synth' });
  });
  it.each(['http://www.songsterr.com/a/wsa/tab-s1', 'https://www.songsterr.com.evil.test/a/wsa/tab-s1',
    'https://songsterr.com@evil.test/a/wsa/tab-s1', 'https://user:pass@songsterr.com/a/wsa/tab-s1',
    'https://127.0.0.1/a/wsa/tab-s1', 'https://songsterr.com:444/a/wsa/tab-s1',
    'file:///a/wsa/tab-s1', 'https://songsterr.com/account', 'https://songsterr.com/a/wsa/tab-s1?part=../../x'])('rejects invalid source %s', value => {
    expect(() => songsterrSource(value)).toThrow();
  });
});

describe('bounded WAV decoding and signal features', () => {
  it.each([16, 24, 32] as const)('decodes PCM%s and matches the analytical sine RMS and centroid', bits => {
    const result = analyzeWave(wave({ bits }));
    expect(result.measured.rmsDbfs).toBeCloseTo(20 * Math.log10(0.5 / Math.sqrt(2)), 1);
    expect(result.measured.peakDbfs).toBeCloseTo(20 * Math.log10(0.5), 1);
    expect(result.measured.crestDb).toBeCloseTo(3.01, 1);
    expect(result.measured.spectrum.centroidHz).toBeCloseTo(1000, 0);
    expect(result.measured.spectrum.bandEnergyPercent.mid250to2000).toBeGreaterThan(99);
    expect(result.sections[0].repetitions.delayConfirmed).toBe(false);
  });
  it('preserves opposite-phase stereo power', () => {
    const result = analyzeWave(wave({ channels: 2, sample: (i, ch, rate) => (ch ? -1 : 1) * 0.5 * Math.sin(2 * Math.PI * 1000 * i / rate) }));
    expect(result.quality.silentOrNearSilent).toBe(false);
    expect(result.measured.spectrum.centroidHz).toBeCloseTo(1000, 0);
  });
  it('preserves known energy proportions across two frequency bands', () => {
    const result = analyzeWave(wave({ sample: (i, _ch, rate) =>
      0.2 * Math.sin(2 * Math.PI * 125 * i / rate) + 0.4 * Math.sin(2 * Math.PI * 1000 * i / rate) }));
    expect(result.measured.spectrum.bandEnergyPercent.bass20to250).toBeCloseTo(20, 0);
    expect(result.measured.spectrum.bandEnergyPercent.mid250to2000).toBeCloseTo(80, 0);
    expect(result.measured.spectrum.centroidHz).toBeCloseTo(825, 0);
  });
  it('handles float PCM and rejects nonfinite samples', () => {
    const valid = wave({ bits: 32, float: true });
    expect(inspectWave(valid).encoding).toBe('float');
    valid.writeFloatLE(NaN, 44);
    expect(() => analyzeWave(valid)).toThrow('sample');
  });
  it('decodes the standard PCM extensible GUID and rejects unknown GUIDs', () => {
    const base = wave();
    const extended = Buffer.concat([base.subarray(0, 36), Buffer.alloc(24), base.subarray(36)]);
    extended.writeUInt32LE(extended.length - 8, 4); extended.writeUInt32LE(40, 16);
    extended.writeUInt16LE(0xfffe, 20); extended.writeUInt16LE(22, 36); extended.writeUInt16LE(16, 38);
    extended.writeUInt32LE(1, 40); Buffer.from('0100000000001000800000aa00389b71', 'hex').copy(extended, 44);
    expect(analyzeWave(extended).measured.spectrum.centroidHz).toBeCloseTo(1000, 0);
    extended[59] = 0;
    expect(() => inspectWave(extended)).toThrow('extensible');
  });
  it('measures silence without inventing an effect or NaN', () => {
    const result = analyzeWave(wave({ sample: () => 0 }));
    expect(result.measured.rmsDbfs).toBeNull();
    expect(result.measured.spectrum.centroidHz).toBeNull();
    expect(result.quality.silentOrNearSilent).toBe(true);
    expect(result.sections[0].repetitions.candidates).toEqual([]);
    expect(JSON.stringify(result)).not.toContain('NaN');
  });
  it('flags clipping and keeps per-section time boundaries', () => {
    const result = analyzeWave(wave({ seconds: 23, sample: () => 1 }));
    expect(result.quality.clippingDetected).toBe(true);
    expect(result.sections.map(s => [s.startSeconds, s.durationSeconds])).toEqual([[0, 20], [20, 3]]);
  });
  it('analyzes only the requested range', () => {
    const bytes = wave({ seconds: 4, sample: (i, _ch, rate) => 0.5 * Math.sin(2 * Math.PI * (i < 2 * rate ? 200 : 1000) * i / rate) });
    expect(analyzeWave(bytes, 2, 2).measured.spectrum.centroidHz).toBeCloseTo(1000, 0);
    expect(() => analyzeWave(bytes, 2, 3)).toThrow('existing WAV range');
    expect(() => analyzeWave(bytes, 0, 601)).toThrow();
    expect(() => decodeFrames(bytes, inspectWave(bytes), -1, 10)).toThrow();
  });
  it('rejects malformed lengths, formats and non-WAV data before processing', () => {
    expect(() => inspectWave(Buffer.from('not a wav'))).toThrow('RIFF/WAVE');
    const truncated = wave().subarray(0, 100); expect(() => inspectWave(truncated)).toThrow('RIFF length');
    const chunk = wave(); chunk.writeUInt32LE(0xffffffff, 40); expect(() => inspectWave(chunk)).toThrow('Truncated');
    const format = wave(); format.writeUInt16LE(7, 20); expect(() => inspectWave(format)).toThrow('Supported WAV');
    const align = wave(); align.writeUInt16LE(1, 32); expect(() => inspectWave(align)).toThrow('Supported WAV');
  });
});

describe('private analysis archive', () => {
  it('accepts a root reached through a linked parent directory', async () => {
    const base = await mkdtemp(join(tmpdir(), 'katana-audio-test-')); roots.push(base);
    await mkdir(join(base, 'real'));
    await symlink(join(base, 'real'), join(base, 'alias'), 'junction');
    const a = new AudioAnalysisArchive(join(base, 'alias', 'archive'));
    expect((await a.request({ url })).status).toBe('awaiting_audio');
  });
  it('rejects a storage root that is itself a link, and a linked inbox', async () => {
    const base = await mkdtemp(join(tmpdir(), 'katana-audio-test-')); roots.push(base);
    await mkdir(join(base, 'elsewhere'));
    await symlink(join(base, 'elsewhere'), join(base, 'linked-root'), 'junction');
    await expect(new AudioAnalysisArchive(join(base, 'linked-root')).request({ url })).rejects.toThrow('Symlinks');
    await mkdir(join(base, 'archive'));
    await symlink(join(base, 'elsewhere'), join(base, 'archive', 'inbox'), 'junction');
    await expect(new AudioAnalysisArchive(join(base, 'archive')).request({ url })).rejects.toThrow();
  });
  it('keeps link-only requests pending; completed-only searches do not invent measurements', async () => {
    const a = await archive(), request = await a.request({ url, title: 'Dirty Rotten Bizkit' });
    expect(request.status).toBe('awaiting_audio');
    expect((await a.list({ url })).results).toEqual([]);
    expect((await a.list({ url, includePending: true })).results).toHaveLength(1);
    await expect(a.importWave(request.id, 'missing.wav', true)).rejects.toThrow();
    expect((await a.get(request.id)).status).toBe('awaiting_audio');
  });
  it('retains exact source bytes, JSON and escaped Markdown; reloads by ID, URL and name', async () => {
    const a = await archive(), request = await a.request({ url, title: 'Dirty <script> | Rotten', artist: 'Limp Bizkit' });
    const bytes = wave(); await writeFile(join(a.inbox, 'export.wav'), bytes);
    const result = await a.importWave(request.id, 'export.wav', true);
    expect(result.status).toBe('analyzed');
    if (result.status !== 'analyzed') throw new Error('Expected completed analysis');
    expect(result.report.toneUse).toMatchObject({ readyForToneReference: true, numericalKatanaParameters: null, exactArtistTone: false });
    const markdown = await readFile(result.paths.markdown, 'utf8');
    expect(markdown).toContain('&lt;script&gt;'); expect(markdown).not.toContain('<script>');
    expect(await readFile(join(result.paths.json, '..', 'source.wav'))).toEqual(bytes);
    const reopened = new AudioAnalysisArchive(a.root);
    expect((await reopened.get(request.id)).status).toBe('analyzed');
    expect((await reopened.list({ query: 'limp bizkit' })).results[0].id).toBe(request.id);
    expect((await reopened.list({ url })).results[0].id).toBe(request.id);
    await expect(reopened.importWave(request.id, 'export.wav', true)).rejects.toThrow('already complete');
  });
  it.each(['../secret.wav', 'C:\\secret.wav', '/tmp/x.wav', 'https://evil.test/x.wav', 'a.wav:stream', '.hidden.wav'])('rejects inbox escape %s', async file => {
    const a = await archive(), request = await a.request({ url });
    await expect(a.importWave(request.id, file, true)).rejects.toThrow('simple .wav');
  });
  it('requires source association confirmation and never publishes failed analysis', async () => {
    const a = await archive(), request = await a.request({ url });
    await writeFile(join(a.inbox, 'broken.wav'), Buffer.from('not audio'));
    await expect(a.importWave(request.id, 'broken.wav', false)).rejects.toThrow('Confirm');
    await expect(a.importWave(request.id, 'broken.wav', true)).rejects.toThrow('RIFF/WAVE');
    expect((await a.get(request.id)).status).toBe('awaiting_audio');
  });
  it('rejects concurrent imports instead of overlapping heavy work', async () => {
    const a = await archive(), request = await a.request({ url });
    await writeFile(join(a.inbox, 'export.wav'), wave());
    const first = a.importWave(request.id, 'export.wav', true);
    await expect(a.importWave(request.id, 'export.wav', true)).rejects.toThrow('already running');
    expect((await first).status).toBe('analyzed');
  });
  it('detects tampered stored reports rather than using corrupt tone context', async () => {
    const a = await archive(), request = await a.request({ url });
    await writeFile(join(a.inbox, 'export.wav'), wave());
    const result = await a.importWave(request.id, 'export.wav', true);
    if (result.status !== 'analyzed') throw new Error('Expected completed analysis');
    await writeFile(result.paths.json, '{}');
    await expect(a.get(request.id)).rejects.toThrow('integrity');
    const search = await a.list(); expect(search.results).toHaveLength(0); expect(search.issues).toHaveLength(1);
  });
  it('rejects invalid IDs without reading paths', async () => {
    const a = await archive(); await expect(a.get('../../x')).rejects.toThrow();
  });
  it('never treats an interrupted completion marker as an analyzed result', async () => {
    const a = await archive(), request = await a.request({ url });
    await writeFile(join(a.root, 'records', request.id, 'completed.json'), '{');
    await expect(a.get(request.id)).rejects.toThrow();
    const listed = await a.list({ includePending: true });
    expect(listed.results).toEqual([]); expect(listed.issues).toHaveLength(1);
  });
  it('retains measured silence but marks it unusable as a tone reference', async () => {
    const a = await archive(), request = await a.request({ url });
    await writeFile(join(a.inbox, 'silent.wav'), wave({ sample: () => 0 }));
    const result = await a.importWave(request.id, 'silent.wav', true);
    if (result.status !== 'analyzed') throw new Error('Expected completed analysis');
    expect(result.report.toneUse.readyForToneReference).toBe(false);
  });
});
