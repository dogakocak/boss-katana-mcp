// Post-save READ ONLY verification. A native guard rejects every write frame.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { createNativeMidiBackend } from '../dist/gen1/native-midi.js';
import { selectPorts } from '../dist/gen1/adapter.js';
import { CHANNEL1_KEYS } from '../dist/gen1/save-channel1.js';
import { parameter } from '../dist/gen1/parameters.js';
import { encodeRead, decodeData, identityRequest, verifyIdentity } from '../dist/gen1/protocol.js';

const session = path.resolve(process.argv[2]);
const plan = JSON.parse(fs.readFileSync(path.join(session, 'plan.json'), 'utf8'));
const original = JSON.parse(fs.readFileSync(path.join(session, 'result/report.json'), 'utf8'));
if (original.audit.persistentSaves !== 1) throw Error('Expected exactly one previously sent CH1 save; this script cannot save.');
const dir = path.join(session, 'readonly-verification'); fs.mkdirSync(dir);
const fd = fs.openSync(path.join(dir, 'midi-audit.jsonl'), 'wx');
let sequence = 0;
const log = e => { fs.writeSync(fd, JSON.stringify({ sequence: ++sequence, timeUtc: new Date().toISOString(), ...e }) + '\n'); fs.fsyncSync(fd); };
const hex = a => a.map(b => b.toString(16).padStart(2, '0').toUpperCase()).join(' ');
const allowed = new Set([hex(identityRequest()), hex(encodeRead([0, 1, 0, 0], 2))]);
for (const key of CHANNEL1_KEYS) for (const saved of [true, false]) {
  const p = parameter(key, true); allowed.add(hex(encodeRead(saved ? [16, 1, ...p.address.slice(2)] : p.address, p.length)));
}
for (let i = 0; i < 16; i += 2) allowed.add(hex(encodeRead([16, 1, 0, i], 2)));
const require = createRequire(import.meta.url), midi = require('@julusian/midi');
const send = midi.Output.prototype.sendMessage, emit = midi.Input.prototype.emit;
midi.Output.prototype.sendMessage = function(bytes) {
  if (!allowed.has(hex(bytes))) { log({ direction: 'BLOCKED_TX', hex: hex(bytes) }); throw Error('READ ONLY: write/unknown frame blocked.'); }
  log({ direction: 'TX', hex: hex(bytes) }); return send.call(this, bytes);
};
midi.Input.prototype.emit = function(event, ...args) { if (event === 'message') log({ direction: 'RX', hex: hex(args[1]) }); return emit.call(this, event, ...args); };
let io;
const report = { status: 'RUNNING', mode: 'read-only-after-single-save', startedAtUtc: new Date().toISOString(),
  target: 'Bank A / CH1', saved: {}, temporary: {}, savedName: [], failure: null, cleanupFailure: null };
try {
  const backend = createNativeMidiBackend(), ports = selectPorts(await backend.list()); io = await backend.open(ports.input, ports.output);
  verifyIdentity(await io.exchange(identityRequest(), 2000));
  const read = async (address, length) => decodeData(await io.exchange(encodeRead(address, length), 2000), address, length);
  for (const key of CHANNEL1_KEYS) {
    const p = parameter(key, true); report.saved[key] = await read([16, 1, ...p.address.slice(2)], p.length);
  }
  for (let i = 0; i < 16; i += 2) { const value = await read([16, 1, 0, i], 2); report.savedName.push(value >> 7, value & 127); }
  report.selectedChannelRaw = await read([0, 1, 0, 0], 2);
  for (const key of CHANNEL1_KEYS) { const p = parameter(key, true); report.temporary[key] = await read(p.address, p.length); }
  const originalName = original.events.find(e => e.stage === 'channel1-partial-backup').temporaryName;
  report.storedMatchesExpected = CHANNEL1_KEYS.every(k => report.saved[k] === plan.expected[k]);
  report.temporaryMatchesExpected = CHANNEL1_KEYS.every(k => report.temporary[k] === plan.expected[k]);
  report.nameMatches = report.savedName.every((b, i) => b === originalName[i]);
  if (!report.storedMatchesExpected || !report.nameMatches) throw Error('CH1 stored values do not match the approved tone. No write or retry performed.');
  report.status = 'PASS'; report.powerCycleVerified = false;
} catch (error) { report.status = 'FAIL'; report.failure = String(error); process.exitCode = 1; }
finally {
  try { await io?.close(); } catch (error) { report.cleanupFailure = String(error); report.status = 'FAIL'; process.exitCode = 1; }
  fs.fsyncSync(fd); fs.closeSync(fd);
  report.completedAtUtc = new Date().toISOString();
  report.auditSha256 = createHash('sha256').update(fs.readFileSync(path.join(dir, 'midi-audit.jsonl'))).digest('hex');
  fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  console.log(JSON.stringify(report, null, 2));
}
