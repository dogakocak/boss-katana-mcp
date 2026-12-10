// Export local ToneForge design documents. Never imports MIDI or opens hardware.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { listTonePresets } from '../dist/gen1/tones.js';

if (!process.argv[2]) throw Error('Usage: node scripts/Export-Gen1SongPresets.mjs NEW_DIRECTORY');
const directory = path.resolve(process.argv[2]);
fs.mkdirSync(directory); // Refuse to overwrite any existing delivery.
const timestamp = new Date().toISOString();
for (const preset of listTonePresets().presets.filter(p => p.name !== 'metal')) {
  const id = createHash('sha256').update('toneforge/gen1/limp-bizkit/' + preset.name).digest('hex').slice(0, 32);
  const guid = `${id.slice(0, 8)}-${id.slice(8, 12)}-${id.slice(12, 16)}-${id.slice(16, 20)}-${id.slice(20)}`;
  const values = Object.fromEntries(preset.changes.map(c => [c.key, c.value]));
  for (const c of preset.requiredReadbacks) values[c.key] = c.raw;
  const notes = [
    '2026-10-28 MCP oturumunda geri okunmuş ham DSP hedefleri. Dinleme/sanatçı eşleşmesi doğrulanmadı.',
    'Yerel yükle amfiye uygulamaz. MCP: katana_gen1_apply_tone, name=' + preset.name + ', dryRun=true ile önizle.',
    'TemporaryAmpType etkin DSP kodudur; panel AmpType ile aynı alan değildir. Bu yüzden ampTypeRaw boş tutulur.',
    'MCP varsayılan son LEVEL=min(mevcut,5); ses seviyesi bu dosyaya kaydedilmez. Kalıcı patch save yok.',
    preset.limitations, 'Kaynak oturum: ' + preset.evidence,
  ].join('\n');
  const document = { schemaVersion: 1, id: guid,
    name: preset.label.replace(' (heavy rhythm)', '').replace(' (delayed intro)', ''),
    amplifierModel: 'KATANA-50 Gen 1 · deneysel MCP tonu', ampTypeRaw: null,
    eqRawValues: {}, effects: [], parameterRawValues: values, signalChainDraft: [], notes,
    tags: ['limp-bizkit', preset.name, 'gen1', 'experimental', 'raw-dsp'],
    createdAtUtc: timestamp, updatedAtUtc: timestamp };
  fs.writeFileSync(path.join(directory, id + '.json'), JSON.stringify(document, null, 2) + '\n', { flag: 'wx' });
  console.log(preset.name, guid);
}
