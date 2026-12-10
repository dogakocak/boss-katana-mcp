import { expect, it } from 'vitest';
import { CHANNEL1_KEYS, saveChannel1, isKnownUnrelatedReply } from '../src/gen1/save-channel1.js';
import { parameter } from '../src/gen1/parameters.js';
import { encodeData } from '../src/gen1/protocol.js';
import type { MidiConnection } from '../src/gen1/adapter.js';

function rig() {
  const expected = Object.fromEntries(CHANNEL1_KEYS.map(k => [k, k === 'TemporaryLevel' ? 30 :
    k === 'TemporaryAmpType' ? 23 : k === 'BoosterType' ? 12 : k === 'ReverbType' ? 1 :
      k.endsWith('On') ? 1 : k === 'BoosterDirectMix' ? 0 : 12]));
  const memory = new Map<string, number>(); memory.set('127,0,0,1', 0);
  for (const key of CHANNEL1_KEYS) {
    const p = parameter(key, true); memory.set(p.address.join(','), expected[key]);
    memory.set([16, 1, ...p.address.slice(2)].join(','), 0);
  }
  for (let i = 0; i < 16; i++) { memory.set([96, 0, 0, i].join(','), i < 6 ? 'KATANA'.charCodeAt(i) : 32); memory.set([16, 1, 0, i].join(','), 32); }
  const sent: number[][] = [], events: Record<string, unknown>[] = [];
  let corrupt = false, uncertain = false;
  const io: MidiConnection = { close: async () => undefined,
    exchange: async frame => {
      sent.push([...frame]);
      if (frame[1] === 0x7e) return [240, 126, 0, 6, 2, 65, 51, 3, 0, 0, 0, 0, 0, 0, 247];
      const address = frame.slice(8, 12), length = frame[15];
      return encodeData(address, Array.from({ length }, (_, i) => memory.get([...address.slice(0, 3), address[3] + i].join(',')) ?? 0));
    },
    send: async frame => {
      sent.push([...frame]); const address = frame.slice(8, 12).join(',');
      if (address === '127,0,1,4') {
        if (uncertain) throw new Error('delivery uncertain');
        for (const [key, value] of [...memory]) if (key.startsWith('96,0,')) memory.set(key.replace('96,0,', '16,1,'), value);
        if (corrupt) memory.set('16,1,0,50', 99);
      } else for (let i = 12; i < frame.length - 2; i++) memory.set([...frame.slice(8, 11), frame[11] + i - 12].join(','), frame[i]);
    } };
  return { io, expected, memory, sent, events, journal: (e: Record<string, unknown>) => events.push(e),
    fail: (kind: 'corrupt' | 'uncertain') => { corrupt = kind === 'corrupt'; uncertain = kind === 'uncertain'; },
    writes: () => sent.filter(f => f[7] === 18), saves: () => sent.filter(f => f[7] === 18 && f.slice(8, 12).join(',') === '127,0,1,4') };
}
it('requires explicit CH1 overwrite approval before any I/O', async () => {
  const r = rig(); await expect(saveChannel1(r.io, { overwriteChannel1: false, expected: r.expected }, r.journal)).rejects.toThrow('approval');
  expect(r.sent).toHaveLength(0);
});
it('rejects tone drift before any write', async () => {
  const r = rig(); r.memory.set('96,0,0,82', 99);
  await expect(saveChannel1(r.io, { overwriteChannel1: true, expected: r.expected }, r.journal)).rejects.toThrow('differs');
  expect(r.writes()).toHaveLength(0);
});
it('saves only A/CH1 once, after backup, preserves name and restores editor mode', async () => {
  const r = rig(); const result = await saveChannel1(r.io, { overwriteChannel1: true, expected: r.expected }, r.journal, async () => undefined);
  expect(result).toMatchObject({ target: 'Bank A / CH1', saved: r.expected, storedReadbackVerified: true, powerCycleVerified: false });
  expect(r.saves()).toEqual([encodeData([127, 0, 1, 4], [0, 1])]);
  expect(r.writes().map(f => f.slice(8, 12))).toEqual([[127, 0, 0, 1], [96, 0, 0, 0], [127, 0, 1, 4], [127, 0, 0, 1]]);
  expect(r.events.findIndex(e => e.stage === 'channel1-partial-backup')).toBeLessThan(r.events.findIndex(e => e.stage === 'save-command-about-to-send'));
  expect(r.memory.get('127,0,0,1')).toBe(0);
});
it.each(['corrupt', 'uncertain'] as const)('does not retry %s persistence and restores editor mode', async kind => {
  const r = rig(); r.fail(kind);
  await expect(saveChannel1(r.io, { overwriteChannel1: true, expected: r.expected }, r.journal, async () => undefined)).rejects.toThrow();
  expect(r.saves()).toHaveLength(1); expect(r.memory.get('127,0,0,1')).toBe(0);
});
it('can reapply the specifically approved tone muted in the same save connection', async () => {
  const r = rig(); r.memory.set('96,0,0,81', 24); r.memory.set('96,0,0,82', 99);
  const result = await saveChannel1(r.io, { overwriteChannel1: true, expected: r.expected, reapplyApprovedTone: true }, r.journal, async () => undefined);
  expect(result.saved).toEqual(r.expected); expect(r.saves()).toHaveLength(1);
  const prep = r.events.filter(e => e.stage === 'tone-preparation');
  expect(prep[0]).toMatchObject({ key: 'TemporaryLevel', value: 0 });
  expect(prep.at(-1)).toMatchObject({ key: 'TemporaryLevel', value: 30 });
});
it('routes only valid known notifications aside without hiding corrupt/unknown/target replies', () => {
  const target = { address: [96, 0, 0, 81], length: 1 };
  const level = { address: [96, 0, 0, 88], length: 1 };
  expect(isKnownUnrelatedReply(encodeData(level.address, [0]), target, [level, target])).toBe(true);
  expect(isKnownUnrelatedReply(encodeData(target.address, [23]), target, [level, target])).toBe(false);
  expect(isKnownUnrelatedReply(encodeData([96, 0, 0, 99], [0]), target, [level, target])).toBe(false);
  const bad = encodeData(level.address, [0]); bad[bad.length - 2] ^= 1;
  expect(isKnownUnrelatedReply(bad, target, [level, target])).toBe(false);
  const ownNameWrite = encodeData([96, 0, 0, 0], Array(16).fill(32));
  expect(isKnownUnrelatedReply(ownNameWrite, target, [target], [ownNameWrite])).toBe(true);
  const malformedName = [...ownNameWrite]; malformedName[malformedName.length - 2] ^= 1;
  expect(isKnownUnrelatedReply(malformedName, target, [target], [ownNameWrite])).toBe(false);
});
