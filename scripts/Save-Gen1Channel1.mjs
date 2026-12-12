// Manual operator-approved Bank A / CH1 overwrite. Never runs in npm tests/startup.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createNativeMidiBackend } from '../dist/gen1/native-midi.js';
import { selectPorts } from '../dist/gen1/adapter.js';
import { parameter, GEN1_PARAMETERS } from '../dist/gen1/parameters.js';
import { CHANNEL1_KEYS, saveChannel1, isKnownUnrelatedReply } from '../dist/gen1/save-channel1.js';
import { encodeData, encodeRead, decodeData, identityRequest } from '../dist/gen1/protocol.js';

const [sessionArg, overwrite, master, prepare] = process.argv.slice(2);
if (!sessionArg || overwrite !== '--overwrite-ch1-approved' || master !== '--low-master-confirmed')
  throw Error('Explicit CH1 overwrite approval and low physical MASTER required.');
const session = path.resolve(sessionArg), plan = JSON.parse(fs.readFileSync(path.join(session, 'plan.json'), 'utf8'));
if (plan.overwriteChannel1Approved !== true) throw Error('Missing approval in plan');
const result = path.join(session, 'result'); fs.mkdirSync(result);
const reportPath = path.join(result, 'report.json'), auditPath = path.join(result, 'midi-audit.jsonl');
const fd = fs.openSync(auditPath, 'wx');
const digest = p => createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const report = { status: 'RUNNING', startedAtUtc: new Date().toISOString(), operatorRequest: plan.operatorRequest,
  target: 'Bank A / CH1', operatorConfirmation: plan.operatorConfirmation, sourceFiles: {}, events: [], failure: null, cleanupFailure: null };
const repo = fileURLToPath(new URL('../', import.meta.url));
for (const name of ['scripts/Save-Gen1Channel1.mjs', 'src/gen1/save-channel1.ts', 'dist/gen1/save-channel1.js',
  'src/gen1/parameters.ts', 'dist/gen1/parameters.js', 'src/gen1/protocol.ts', 'dist/gen1/protocol.js',
  'src/gen1/native-midi.ts', 'dist/gen1/native-midi.js']) report.sourceFiles[name] = digest(path.join(repo, name));
report.planSha256 = digest(path.join(session, 'plan.json'));
const reportFd = fs.openSync(reportPath, 'wx');
const save = () => { fs.ftruncateSync(reportFd, 0); fs.writeSync(reportFd, JSON.stringify(report, null, 2) + '\n', 0, 'utf8'); fs.fsyncSync(reportFd); };
let sequence = 0, backupRetained = false;
const log = e => { fs.writeSync(fd, JSON.stringify({ sequence: ++sequence, timeUtc: new Date().toISOString(), ...e }) + '\n'); fs.fsyncSync(fd); };
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0').toUpperCase()).join(' ');
const readRules = new Map([[hex(identityRequest()), { kind: 'identity' }]]);
const addresses = [];
for (const key of CHANNEL1_KEYS) for (const saved of [false, true]) {
  const p = parameter(key, true), address = saved ? [16, 1, ...p.address.slice(2)] : p.address;
  const rule = { kind: 'read', key, saved, address, length: p.length };
  readRules.set(hex(encodeRead(address, p.length)), rule); addresses.push(rule);
}
for (const saved of [false, true]) for (let i = 0; i < 16; i += 2) {
  const rule = { kind: 'read', key: 'Name' + i, saved, address: [saved ? 16 : 96, saved ? 1 : 0, 0, i], length: 2 };
  readRules.set(hex(encodeRead(rule.address, 2)), rule); addresses.push(rule);
}
const mode = { kind: 'read', key: 'EditorMode', saved: false, address: [127, 0, 0, 1], length: 1 };
readRules.set(hex(encodeRead(mode.address, 1)), mode); addresses.push(mode);
// Includes already-evidenced read-only PANEL notifications; grants no extra TX.
const notifications = [...addresses, ...GEN1_PARAMETERS];
const enter = hex(encodeData(mode.address, [1])), leave = hex(encodeData(mode.address, [0]));
const persist = hex(encodeData([127, 0, 1, 4], [0, 1]));
const preparation = new Map();
if (prepare === '--reapply-approved-tone' && plan.reapplyApprovedTone === true) {
  for (const key of CHANNEL1_KEYS) {
    const p = parameter(key, true);
    for (const value of key === 'TemporaryLevel' ? [0, plan.expected[key]] : [plan.expected[key]])
      preparation.set(hex(encodeData(p.address, [value])), { kind: 'prepare-tone', key, value });
  }
}
const counts = new Map(), observed = new Map();
let pendingRead;
const ownWrites = [];
const require = createRequire(import.meta.url), midi = require('@julusian/midi');
const nativeSend = midi.Output.prototype.sendMessage, nativeEmit = midi.Input.prototype.emit;
midi.Output.prototype.sendMessage = function(bytes) {
  const frame = hex(bytes); let rule = readRules.get(frame);
  if (!rule && frame === enter) rule = { kind: 'mode-enter' };
  if (!rule && frame === leave) rule = { kind: 'mode-exit' };
  if (!rule && frame === persist && backupRetained && CHANNEL1_KEYS.every(k => observed.get('temp:' + k) === plan.expected[k])) rule = { kind: 'save-ch1' };
  if (!rule && backupRetained && preparation.has(frame)) {
    const candidate = preparation.get(frame);
    const muted = observed.get('temp:TemporaryLevel') === 0;
    if (candidate.key === 'TemporaryLevel' ? candidate.value === 0 ||
      CHANNEL1_KEYS.filter(k=>k!=='TemporaryLevel').every(k=>observed.get('temp:'+k)===plan.expected[k]) : muted)
      rule = candidate;
  }
  if (!rule && bytes.length === 30 && bytes.slice(0, 12).join(',') === [240, 65, 0, 0, 0, 0, 51, 18, 96, 0, 0, 0].join(',')) {
    const name = [];
    for (let i = 0; i < 16; i += 2) { const v = observed.get('temp:Name' + i); if (v === undefined) break; name.push(v >> 7, v & 127); }
    if (name.length === 16 && frame === hex(encodeData([96, 0, 0, 0], name))) rule = { kind: 'name-preserve' };
  }
  const count = (counts.get(frame) ?? 0) + 1;
  if (!rule || count > (rule.kind === 'read' ? (rule.key === 'TemporaryLevel' ? 64 : 12) : 1)) {
    log({ direction: 'BLOCKED_TX', hex: frame }); throw Error('Unapproved/repeated save frame blocked before native send');
  }
  counts.set(frame, count); log({ direction: 'TX_ATTEMPT', ...rule, hex: frame });
  pendingRead = rule.kind === 'read' ? rule : undefined;
  if (!['read', 'identity'].includes(rule.kind)) ownWrites.push([...bytes]);
  const value = nativeSend.call(this, bytes); log({ direction: 'TX_NATIVE_RETURNED', ...rule, hex: frame }); return value;
};
midi.Input.prototype.emit = function(event, ...args) {
  if (event === 'message') {
    log({ direction: 'RX', hex: hex(args[1]) });
    for (const rule of addresses) try {
      observed.set((rule.saved ? 'saved:' : 'temp:') + rule.key, decodeData(args[1], rule.address, rule.length));
    } catch { /* Transaction independently validates the expected reply. */ }
    if (pendingRead && isKnownUnrelatedReply(args[1], pendingRead, notifications, ownWrites)) {
      log({ direction: 'KNOWN_UNRELATED_RX', waitingFor: pendingRead.key, hex: hex(args[1]) });
      return false;
    }
  }
  return nativeEmit.call(this, event, ...args);
};
let io;
try {
  save(); const backend = createNativeMidiBackend(); report.discovery = await backend.list(); save();
  const ports = selectPorts(report.discovery); io = await backend.open(ports.input, ports.output);
  report.application = await saveChannel1(io, { overwriteChannel1: true, expected: plan.expected,
    reapplyApprovedTone: prepare === '--reapply-approved-tone' && plan.reapplyApprovedTone === true }, e => {
    report.events.push(e); save(); log({ direction: 'JOURNAL', ...e });
    if (e.stage === 'channel1-partial-backup') {
      const backupFd = fs.openSync(path.join(result, 'previous-ch1-partial.json'), 'wx');
      try { fs.writeSync(backupFd, JSON.stringify(e, null, 2) + '\n'); fs.fsyncSync(backupFd); }
      finally { fs.closeSync(backupFd); }
      backupRetained = true;
    }
  });
  report.status = 'PASS';
} catch (error) { report.status = 'FAIL'; report.failure = String(error); process.exitCode = 1; }
finally {
  try { await io?.close(); } catch (error) { report.cleanupFailure = String(error); report.status = 'FAIL'; process.exitCode = 1; }
  fs.fsyncSync(fd); fs.closeSync(fd);
  const rows = fs.readFileSync(auditPath, 'utf8').trim().split('\n').map(JSON.parse);
  report.audit = { sha256: digest(auditPath), reads: rows.filter(r => r.direction === 'TX_NATIVE_RETURNED' && r.kind === 'read').length,
    identities: rows.filter(r => r.direction === 'TX_NATIVE_RETURNED' && r.kind === 'identity').length,
    persistentSaves: rows.filter(r => r.direction === 'TX_NATIVE_RETURNED' && r.kind === 'save-ch1').length,
    writes: rows.filter(r => r.direction === 'TX_NATIVE_RETURNED' && !['read', 'identity'].includes(r.kind)).length,
    blocked: rows.filter(r => r.direction === 'BLOCKED_TX').length };
  report.completedAtUtc = new Date().toISOString(); save(); fs.closeSync(reportFd);
  console.log(JSON.stringify(report, null, 2));
}
