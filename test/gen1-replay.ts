import { globSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { expect } from 'vitest';
import { Gen1MidiAdapter, type MidiBackend, type MidiConnection } from '../src/gen1/adapter.js';
import { checksum } from '../src/gen1/protocol.js';

interface Row { sequence: number; direction: string; kind?: string; hex: string }
export const hex = (bytes: readonly number[]) => bytes.map(b => b.toString(16).padStart(2, '0')).join(' ').toUpperCase();

function frame(row: Row, name: string) {
  const bytes = row.hex.trim().split(/\s+/).map(b => Number('0x' + b));
  const issues = [];
  if (bytes[0] !== 0xf0 || bytes.at(-1) !== 0xf7) issues.push('F0/F7');
  if (bytes[1] === 0x41) {
    try {
      if (checksum(bytes.slice(8, -2)) !== bytes.at(-2)) issues.push('checksum');
    } catch { issues.push('invalid 7-bit data'); }
  }
  return { id: `${name}#${row.sequence}`, bytes, address: bytes.slice(8, 12), data: bytes.slice(12, -2),
    kind: row.kind, isRead: row.kind === 'read' || (!row.kind && bytes[7] === 0x11), issue: issues.join(', ') };
}
type Frame = ReturnType<typeof frame>;
type Request = Frame & { reply?: Frame };

function load(file: string) {
  const name = dirname(file).replaceAll('\\', '/');
  const rows: Row[] = readFileSync('docs/evidence/' + file, 'utf8').trim().split(/\r?\n/).map(line => JSON.parse(line));
  const frames: Frame[] = [], tx: Request[] = [], unrelated: Frame[] = [];
  let pending: Request | undefined;
  for (const [i, row] of rows.entries()) {
    // TX_NATIVE_RETURNED repeats TX_ATTEMPT. KNOWN_UNRELATED_RX annotates the preceding RX.
    if (!['TX_ATTEMPT', 'TX', 'RX'].includes(row.direction)) continue;
    const f = frame(row, name);
    frames.push(f);
    if (row.direction !== 'RX') {
      tx.push(f);
      pending = f.isRead || f.bytes[1] === 0x7e ? f : undefined;
    } else if (rows[i + 1]?.direction === 'KNOWN_UNRELATED_RX' && rows[i + 1].hex === row.hex) {
      unrelated.push(f);
    } else if (pending) {
      pending.reply = f;
      pending = undefined;
    }
  }
  return [name, { frames, tx, unrelated }] as const;
}

export const sessions = Object.fromEntries(globSync('**/midi-audit.jsonl', { cwd: 'docs/evidence' }).map(load));

export function rig(tx: Request[]) {
  const sent: number[][] = [];
  const replies = tx.filter(t => t.isRead || t.bytes[1] === 0x7e).map(t => t.reply?.bytes ?? null);
  const io: MidiConnection = {
    async exchange(message) {
      sent.push([...message]);
      const reply = replies.shift();
      if (reply === undefined) throw new Error('Unexpected exchange after replay ended');
      return reply ?? new Promise<number[]>(() => {});
    },
    async send(message) { sent.push([...message]); },
    async close() {},
  };
  const backend: MidiBackend = {
    async list() { return { inputs: ['KATANA'], outputs: ['KATANA'] }; },
    async open() { return io; },
  };
  const adapter = new Gen1MidiAdapter(backend, { hardwareEnabled: true, modelConfirmed: true,
    allowWrites: true, lowMasterConfirmed: true, timeoutMs: 100 });
  return { adapter, io, replies, sent, verify() {
    expect(sent).toEqual(tx.map(t => t.bytes));
    expect(replies).toHaveLength(0);
  } };
}
