import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GEN1_PARAMETERS } from '../src/gen1/parameters.js';
import { decodeData, encodeData, encodeRead } from '../src/gen1/protocol.js';
import { CHANNEL1_KEYS, saveChannel1 } from '../src/gen1/save-channel1.js';
import { hex, rig, sessions } from './gen1-replay.js';

const metal = 'gen1-metal-2026-10-23';
const ch1 = 'gen1-save-ch1-20261107-162559/result';
const frames = Object.values(sessions).flatMap(s => s.frames);
const requests = Object.values(sessions).flatMap(s => s.tx);

describe('Gen 1 MIDI audits', () => {
  it('reports framing, Roland checksums and parameter coverage across all captures', () => {
    expect(Object.keys(sessions).length).toBeGreaterThanOrEqual(36);
    const roland = frames.filter(f => f.bytes[1] === 0x41);
    const known = new Set(GEN1_PARAMETERS.map(p => hex(p.address)));
    const addresses = [...new Set(roland.map(f => hex(f.address)))].sort();
    const unknown = addresses.filter(a => !known.has(a));
    const issues = frames.filter(f => f.issue).map(f => [f.id, f.issue]);
    expect(issues).toEqual([]);
    expect(roland.length).toBeGreaterThanOrEqual(4816);
    expect(unknown.length, unknown.join(', ')).toBeLessThanOrEqual(77);
  });

  it('re-encodes every RQ1 (including unlabelled reads) and DT1 write byte for byte', () => {
    const reads = requests.filter(t => t.isRead);
    const labelled = reads.filter(t => t.kind === 'read').length;
    const writes = requests.filter(t => t.kind === 'write');
    expect(labelled).toBeGreaterThanOrEqual(2224);
    expect(reads.length - labelled).toBeGreaterThanOrEqual(74);
    expect(writes.length).toBeGreaterThanOrEqual(165);
    const mismatches = [];
    for (const t of [...reads, ...writes]) {
      if (t.issue) continue;
      const encoded = t.isRead ? encodeRead(t.address, t.data[3]) : encodeData(t.address, t.data);
      if (hex(encoded) !== hex(t.bytes)) mismatches.push(t.id);
    }
    expect(mismatches).toEqual([]);
  });

  it('decodes replies against the request and reports first same-address readback per write', () => {
    const exceptions: string[] = [];
    const counts = { write: { matches: 0, pairs: 0 }, 'prepare-tone': { matches: 0, pairs: 0 } };
    for (const { tx } of Object.values(sessions)) {
      const pending = new Map<string, { kind: keyof typeof counts; data: string }>();
      for (const t of tx) {
        const address = hex(t.address);
        if (t.kind === 'write' || t.kind === 'prepare-tone')
          pending.set(address, { kind: t.kind, data: hex(t.data) });
        if (!t.isRead) continue;
        const write = pending.get(address);
        pending.delete(address);
        const rx = t.reply;
        if (!rx) { exceptions.push(t.id + ' missing'); continue; }
        if (t.issue || rx.issue) continue;
        const decode = () => decodeData(rx.bytes, t.address, t.data[3]);
        if (hex(rx.address) !== address) {
          expect(decode, t.id).toThrow('Unexpected DT1');
          exceptions.push(t.id + ' received ' + hex(rx.address));
          continue;
        }
        const value = decode();
        expect(value, t.id).toBe(rx.data.length === 1 ? rx.data[0] : rx.data[0] * 128 + rx.data[1]);
        if (write) {
          counts[write.kind].pairs++;
          if (hex(rx.data) === write.data) counts[write.kind].matches++;
        }
      }
    }
    expect(counts.write).toEqual({ matches: 165, pairs: 165 });
    expect(counts['prepare-tone']).toEqual({ matches: 24, pairs: 24 });
    // Four interrupted CH1 runs. Keep testing rejection of the actual unexpected frames.
    expect(exceptions.sort()).toEqual([
      'gen1-save-ch1-20261107-161953/result#68 missing',
      'gen1-save-ch1-20261107-162108/result#194 received 60 00 00 58',
      'gen1-save-ch1-20261107-162303/result#464 received 00 00 04 20',
      'gen1-save-ch1-20261107-162559/result#543 received 60 00 03 62',
    ]);
  });
});

describe('Gen 1 offline replay', () => {
  it.each([
    [metal, 'metal', 5],
    ['gen1-break-stuff-saved-20261107-123837/result', 'break-stuff', 30],
    ['gen1-break-stuff-saved-20261107-152201/result', 'break-stuff', 30],
  ] as const)('replays the complete applyTone TX sequence for %s', async (name, tone, level) => {
    const r = rig(sessions[name].tx);
    await r.adapter.connect();
    await r.adapter.applyTone(tone, level, false);
    r.verify();
  });

  it('replays CH1 through the adapter up to editor mode', async () => {
    const tx = sessions[ch1].tx;
    const r = rig(tx.slice(0, tx.findIndex(t => t.kind === 'mode-enter')));
    await r.adapter.connect();
    for (const key of CHANNEL1_KEYS) await r.adapter.read(key, true);
    r.verify();
  });

  it('reproduces the complete CH1 save failure and editor exit on MidiConnection', async () => {
    const r = rig(sessions[ch1].tx);
    const plan = JSON.parse(readFileSync(`docs/evidence/${ch1}/../plan.json`, 'utf8'));
    const result = saveChannel1(r.io, { overwriteChannel1: plan.overwriteChannel1Approved,
      expected: plan.expected, reapplyApprovedTone: plan.reapplyApprovedTone }, () => {}, async () => {});
    await expect(result).rejects.toThrow('Unexpected DT1');
    r.verify();
  });
});

describe('Gen 1 adapter faults during a recorded TemporaryLevel read', () => {
  const [identity, level, ampType] = sessions[metal].tx;
  const valid = level.reply!.bytes;
  const corrupt = [...valid];
  corrupt[corrupt.length - 2] ^= 1;
  // Only the save script filters known notifications. The adapter receives the first SysEx.
  it.each([
    ['bad checksum', [corrupt], 'Invalid DT1 checksum'],
    ['silence', [null], 'MIDI response timeout'],
    // Pins current behavior: a known amp notification during a live read locks the adapter (14 RX + 14 KNOWN_UNRELATED_RX rows).
    ['known notification before valid RX', [sessions[ch1].unrelated[0].bytes, valid], 'Unexpected DT1'],
    ['wrong address', [ampType.reply!.bytes], 'Unexpected DT1'],
  ] as const)('locks without retry on %s', async (_, replies, error) => {
    const r = rig([identity, level]);
    await r.adapter.connect();
    r.replies.splice(0, 1, ...replies);
    await expect(r.adapter.read('TemporaryLevel')).rejects.toThrow(error);
    expect(r.adapter.status()).toMatchObject({ connected: false, locked: true });
    await expect(r.adapter.read('TemporaryLevel')).rejects.toThrow('locked');
    expect(r.sent).toEqual([identity.bytes, level.bytes]);
    expect(r.replies).toEqual(replies.slice(1));
  });
});
