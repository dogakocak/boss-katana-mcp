import { constants } from 'node:fs';
import { mkdir, open, realpath, readdir, lstat, writeFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { basename, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as z from 'zod';
import { ANALYZER_VERSION, songsterrSource } from './source.js';
import { analyzeWave } from './measure.js';
import { MAX_AUDIO_BYTES } from './wav.js';

const idSchema = z.uuid();
export const requestInput = z.object({
  url: z.string().max(2048), title: z.string().trim().min(1).max(160).optional(),
  artist: z.string().trim().min(1).max(160).optional(),
  trackLabel: z.string().trim().min(1).max(160).optional(),
  sectionLabel: z.string().trim().min(1).max(160).optional(),
  startSeconds: z.number().finite().min(0).max(86400).default(0),
  durationSeconds: z.number().finite().min(1).max(600).optional(),
}).strict();
export type AnalysisInput = z.input<typeof requestInput>;
const sourceSchema = z.object({ provider: z.literal('songsterr'), songId: z.string().regex(/^[1-9][0-9]{0,11}$/),
  url: z.string(), requestedPart: z.string().nullable(), audioKind: z.literal('songsterr-synth'),
  acquisition: z.literal('official-plus-wav-export') }).strict();
const requestSchema = z.object({ schemaVersion: z.literal(1), id: idSchema, createdAt: z.iso.datetime(),
  source: sourceSchema, title: z.string().max(160), artist: z.string().max(160),
  trackLabel: z.string().max(160), sectionLabel: z.string().max(160),
  startSeconds: z.number().finite().min(0), durationSeconds: z.number().finite().min(1).max(600).optional(),
  metadataProvenance: z.literal('client-supplied'), exportScope: z.literal('not-independently-verified'),
}).strict();
type AnalysisRequest = z.infer<typeof requestSchema>;
const markerSchema = z.object({ resultId: idSchema, jsonSha256: z.string().regex(/^[a-f0-9]{64}$/),
  markdownSha256: z.string().regex(/^[a-f0-9]{64}$/) }).strict();
const sha = (bytes: Buffer | string) => createHash('sha256').update(bytes).digest('hex');
const json = (value: unknown) => JSON.stringify(value, null, 2) + '\n';
const md = (value: string) => value.replace(/[\r\n]/g, ' ').replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/[\\`*_{}[\]()#+.!|]/g, '\\$&');

export function defaultAnalysisRoot() {
  return fileURLToPath(new URL('../../data/audio-analysis/', import.meta.url));
}

function inside(root: string, child: string) {
  const delta = relative(root, child);
  if (!delta || delta === '..' || delta.startsWith(`..${sep}`) || isAbsolute(delta))
    throw new Error('Archive paths must remain inside the configured storage root.');
}

/** User-private archive; no network, native MIDI, BTS, audio playback or credentials. */
export class AudioAnalysisArchive {
  readonly root: string;
  readonly inbox: string;
  private busy = false;
  constructor(root = defaultAnalysisRoot()) { this.root = resolve(root); this.inbox = join(this.root, 'inbox'); }

  private async init() {
    await mkdir(this.inbox, { recursive: true });
    await mkdir(join(this.root, 'records'), { recursive: true });
    await this.safePath(this.inbox);
    await this.safePath(join(this.root, 'records'));
  }
  private async safePath(path: string) {
    const root = await realpath(this.root), actual = await realpath(path);
    inside(root, actual);
    // A parent of the root may be an alias (e.g. macOS /var -> /private/var), so the path is compared
    // below the resolved root; the root itself and everything under it may not be a link.
    const expected = join(root, relative(this.root, path));
    if ((await lstat(this.root)).isSymbolicLink() || (await lstat(path)).isSymbolicLink()
      || actual.toLowerCase() !== expected.toLowerCase())
      throw new Error('Symlinks or redirected archive paths are not accepted.');
    return actual;
  }
  private async readBounded(path: string, max = 2 * 1024 * 1024) {
    await this.safePath(path);
    const file = await open(path, constants.O_RDONLY);
    try {
      const stat = await file.stat();
      if (!stat.isFile() || stat.size > max) throw new Error('Archive file is not a bounded regular file.');
      const bytes = Buffer.alloc(stat.size);
      let offset = 0;
      while (offset < bytes.length) {
        const { bytesRead } = await file.read(bytes, offset, bytes.length - offset, offset);
        if (!bytesRead) throw new Error('File changed or was truncated during read.');
        offset += bytesRead;
      }
      const after = await file.stat();
      if (stat.size !== after.size || stat.mtimeMs !== after.mtimeMs) throw new Error('File changed during read.');
      return bytes;
    } finally { await file.close(); }
  }
  private directory(id: string) { return join(this.root, 'records', idSchema.parse(id)); }
  private async readRequest(id: string) {
    const value = requestSchema.parse(JSON.parse((await this.readBounded(join(this.directory(id), 'request.json'))).toString('utf8')));
    if (value.id !== id || songsterrSource(value.source.url).songId !== value.source.songId)
      throw new Error('Archive request identity mismatch.');
    return value;
  }

  async request(input: AnalysisInput) {
    const parsed = requestInput.parse(input), source = songsterrSource(parsed.url);
    await this.init();
    const id = randomUUID(), dir = this.directory(id);
    await mkdir(dir);
    const record: AnalysisRequest = { schemaVersion: 1, id, createdAt: new Date().toISOString(), source,
      title: parsed.title ?? `Songsterr ${source.songId}`, artist: parsed.artist ?? '',
      trackLabel: parsed.trackLabel ?? 'Unspecified', sectionLabel: parsed.sectionLabel ?? 'Full export',
      startSeconds: parsed.startSeconds,
      ...(parsed.durationSeconds === undefined ? {} : { durationSeconds: parsed.durationSeconds }),
      metadataProvenance: 'client-supplied', exportScope: 'not-independently-verified' };
    await writeFile(join(dir, 'request.json'), json(record), { flag: 'wx' });
    return this.get(id);
  }

  async get(id: string) {
    const request = await this.readRequest(id), dir = this.directory(id);
    let markerBytes: Buffer;
    try { markerBytes = await this.readBounded(join(dir, 'completed.json')); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      return { id, status: 'awaiting_audio' as const, request, deviceIO: false,
        acquisition: { method: 'official Songsterr Plus WAV download using the client browser',
          navigationUrl: request.source.url + (request.source.requestedPart ? `?part=${request.source.requestedPart}` : ''),
          inbox: this.inbox, steps: [
            'Client opens this tab in the user-authorized browser session and reads title/artist/track.',
            'Use the visible Download → WAV control. This exports Songsterr synthesized audio, not original audio.',
            'Do not assume Solo/selected track affects the export. Record scope as unverified unless independently checked.',
            'Copy that completed export into inbox with a unique .wav name, then call audio_analysis_import with this ID and sourceConfirmed=true.',
            'If login/download is unavailable, leave awaiting_audio; never claim analysis or fabricate features.',
          ] } };
    }
    const marker = markerSchema.parse(JSON.parse(markerBytes.toString('utf8')));
    const resultDir = join(dir, marker.resultId);
    const reportBytes = await this.readBounded(join(resultDir, 'analysis.json'));
    const markdown = await this.readBounded(join(resultDir, 'analysis.md'));
    if (sha(reportBytes) !== marker.jsonSha256 || sha(markdown) !== marker.markdownSha256)
      throw new Error('Analysis integrity check failed; do not use this record for a tone.');
    const report = JSON.parse(reportBytes.toString('utf8')) as AnalysisReport;
    if (report.id !== id || report.analyzerVersion !== ANALYZER_VERSION || report.status !== 'analyzed' ||
      JSON.stringify(report.request) !== JSON.stringify(request)) throw new Error('Analysis identity/version mismatch.');
    return { id, status: 'analyzed' as const, request, report, deviceIO: false,
      paths: { json: join(resultDir, 'analysis.json'), markdown: join(resultDir, 'analysis.md') } };
  }

  async importWave(id: string, fileName: string, sourceConfirmed: boolean) {
    if (!sourceConfirmed) throw new Error('Confirm the file was obtained from this request’s official Songsterr WAV export.');
    if (fileName.length > 180 || fileName !== basename(fileName) || !/^[^./\\:\x00-\x1f][^/\\:\x00-\x1f]*\.wav$/i.test(fileName))
      throw new Error('Use a simple .wav file name inside the analysis inbox, not a path or URL.');
    if (this.busy) throw new Error('An audio analysis is already running; retry after it finishes.');
    this.busy = true;
    try {
      const existing = await this.get(id);
      if (existing.status === 'analyzed') throw new Error('This analysis is already complete. Create another request for a new export or section.');
      const bytes = await this.readBounded(join(this.inbox, fileName), MAX_AUDIO_BYTES);
      const measurements = analyzeWave(bytes, existing.request.startSeconds, existing.request.durationSeconds);
      const resultId = randomUUID(), dir = join(this.directory(id), resultId);
      const report: AnalysisReport = { schemaVersion: 1, analyzerVersion: ANALYZER_VERSION, id, status: 'analyzed',
        analyzedAt: new Date().toISOString(), request: existing.request,
        audio: { sha256: sha(bytes), bytes: bytes.length, retainedFile: 'source.wav',
          sourceAssociation: 'client-confirmed, not independently authenticated', exportScope: 'not-independently-verified' },
        measurements, toneUse: { readyForToneReference: !measurements.quality.silentOrNearSilent,
          exactArtistTone: false, hardwareVerified: false, numericalKatanaParameters: null,
          instruction: 'Use these measured features as reference context, not as amplifier settings. Check source kind, range and quality. Tone application and preset saving require a separate user command.' },
        deviceIO: false };
      await mkdir(dir);
      const reportText = json(report), markdown = renderReport(report);
      await writeFile(join(dir, 'source.wav'), bytes, { flag: 'wx' });
      await writeFile(join(dir, 'analysis.json'), reportText, { flag: 'wx' });
      await writeFile(join(dir, 'analysis.md'), markdown, { flag: 'wx' });
      // Published last with exclusive creation. Readers validate the marker and both hashes;
      // an interrupted/partial publication is an error, never a usable analysis.
      const marker = json({ resultId, jsonSha256: sha(reportText), markdownSha256: sha(markdown) });
      await writeFile(join(dir, 'marker.json'), marker, { flag: 'wx' });
      await writeFile(join(this.directory(id), 'completed.json'), marker, { flag: 'wx' });
      return this.get(id);
    } finally { this.busy = false; }
  }

  async list(input: { query?: string; url?: string; includePending?: boolean; limit?: number } = {}) {
    const limit = input.limit ?? 20;
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new Error('limit must be 1..50.');
    const sourceId = input.url ? songsterrSource(input.url).songId : undefined;
    const query = (input.query ?? '').trim().toLowerCase();
    if (query.length > 200) throw new Error('Search query is too long.');
    await this.init();
    const entries = await readdir(join(this.root, 'records'), { withFileTypes: true });
    if (entries.length > 5000) throw new Error('Archive exceeds 5000 entries; split the configured archive.');
    const matches = [], issues = [];
    for (const entry of entries) {
      if (!idSchema.safeParse(entry.name).success) continue;
      try {
        const record = await this.get(entry.name), r = record.request;
        if (sourceId && r.source.songId !== sourceId) continue;
        if (query && !`${r.title} ${r.artist} ${r.trackLabel} ${r.sectionLabel}`.toLowerCase().includes(query)) continue;
        if (record.status !== 'analyzed' && !input.includePending) continue;
        matches.push({ id: record.id, status: record.status, title: r.title, artist: r.artist, url: r.source.url,
          songId: r.source.songId, sectionLabel: r.sectionLabel, trackLabel: r.trackLabel,
          createdAt: r.createdAt, audioKind: r.source.audioKind,
          ...(record.status === 'analyzed' ? { range: record.report.measurements.range,
            readyForToneReference: record.report.toneUse.readyForToneReference, paths: record.paths } : {}) });
      } catch (error) { issues.push({ id: entry.name, error: error instanceof Error ? error.message : String(error) }); }
    }
    matches.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
    return { mode: 'audio-analysis', results: matches.slice(0, limit), totalMatches: matches.length,
      issues, deviceIO: false, archiveRoot: this.root };
  }
}

interface AnalysisReport {
  schemaVersion: 1; analyzerVersion: string; id: string; status: 'analyzed'; analyzedAt: string;
  request: AnalysisRequest;
  audio: { sha256: string; bytes: number; retainedFile: 'source.wav'; sourceAssociation: string; exportScope: string };
  measurements: ReturnType<typeof analyzeWave>;
  toneUse: { readyForToneReference: boolean; exactArtistTone: false; hardwareVerified: false;
    numericalKatanaParameters: null; instruction: string };
  deviceIO: false;
}

function renderReport(report: AnalysisReport) {
  const { request: r, measurements: m } = report;
  return `# Ses analizi — ${md(r.title)}\n\n` +
    `- ID: \`${report.id}\`\n- Sanatçı: ${md(r.artist || 'Belirtilmedi')}\n` +
    `- Kaynak: [Songsterr](${r.source.url})\n- Oluşturulma: ${report.analyzedAt} (UTC)\n` +
    `- Ses: **Songsterr sentezi; orijinal sanatçı kaydı değil.**\n` +
    `- İstenen gitar kanalı: ${md(r.trackLabel)}. Dışa aktarımın kanal kapsamı bağımsız doğrulanmadı.\n` +
    `- Bölüm: ${md(r.sectionLabel)}; ${rounded(m.range.startSeconds)}–${rounded(m.range.startSeconds + m.range.durationSeconds)} sn.\n` +
    `- SHA-256: \`${report.audio.sha256}\`\n- Analiz sürümü: ${report.analyzerVersion}\n\n` +
    `## Ölçülen özellikler\n\n| Özellik | Değer |\n| --- | ---: |\n` +
    `| RMS (dBFS) | ${m.measured.rmsDbfs ?? 'Sessizlik'} |\n| Peak (dBFS) | ${m.measured.peakDbfs ?? 'Sessizlik'} |\n` +
    `| Crest (dB) | ${m.measured.crestDb ?? 'Belirsiz'} |\n| Spektral merkez (Hz) | ${m.measured.spectrum.centroidHz ?? 'Belirsiz'} |\n` +
    `| %85 rolloff (Hz) | ${m.measured.spectrum.rolloff85Hz ?? 'Belirsiz'} |\n` +
    Object.entries(m.measured.spectrum.bandEnergyPercent).map(([band, value]) => `| ${band} enerji (%) | ${value} |\n`).join('') +
    `\nSessiz/çok düşük: ${m.quality.silentOrNearSilent}. Clipping algılandı: ${m.quality.clippingDetected}.\n\n` +
    `## Zaman bölümleri\n\n| Başlangıç (sn) | Süre (sn) | RMS (dBFS) | Merkez (Hz) | Tekrar adayı (ms; delay doğrulaması değil) |\n| ---: | ---: | ---: | ---: | --- |\n` +
    m.sections.map(s => `| ${s.startSeconds} | ${s.durationSeconds} | ${s.rmsDbfs ?? 'Sessizlik'} | ${s.spectrum.centroidHz ?? 'Belirsiz'} | ${s.repetitions.candidates.map(c => `${c.intervalMs} (${c.correlation})`).join(', ') || 'Yok'} |\n`).join('') +
    `\n## Ton üretiminde kullanım\n\nBu kayıt ölçüm referansıdır. Kesin gain, amfi modeli, EQ düğmeleri, delay veya reverb ayarları çıkarılmış değildir. ` +
    `Ton isteğinde bu ID ile JSON kaydı okunmalı; kaynak, bölüm ve kalite kontrol edilmeli. ` +
    `Ton uygulama ve preset kaydı ayrı kullanıcı komutu gerektirir. Donanım işlemi yapılmadı.\n\n` +
    `## Sınırlamalar\n\n${m.limitations.map(s => `- ${s}\n`).join('')}\n` +
    `Ayrıntılar: [analysis.json](analysis.json). Özel arşiv ses kopyası: source.wav.\n`;
}
const rounded = (x: number) => Math.round(x * 1000) / 1000;
