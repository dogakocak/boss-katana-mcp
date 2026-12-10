/** Manual, explicitly authorized Bank A / CH1 save only. Not an MCP tool. */
import type { MidiConnection } from './adapter.js';
import { parameter, TEMPORARY_LEVEL_WRITE_CEILING, validateCurrent, validateWrite } from './parameters.js';
import { decodeData, encodeData, encodeRead, identityRequest, verifyIdentity } from './protocol.js';

const MODE = [0x7f, 0, 0, 1];
const SAVE = [0x7f, 0, 1, 4];
export const CHANNEL1_KEYS = Object.freeze(['TemporaryLevel', 'TemporaryAmpType', 'TemporaryGain',
  'TemporaryBass', 'TemporaryMiddle', 'TemporaryTreble', 'TemporaryPresence',
  'NoiseSuppressorOn', 'NoiseSuppressorThreshold', 'ModOn', 'FxOn', 'DelayOn',
  'BoosterType', 'BoosterDrive', 'BoosterLevel', 'BoosterSoloOn', 'BoosterDirectMix',
  'ReverbType', 'ReverbLevel', 'BoosterOn', 'ReverbOn']);
type Journal = (event: Record<string, unknown>) => void;

/** Save-session routing only: never suppress malformed, unknown or target replies. */
export function isKnownUnrelatedReply(message: readonly number[], expected: { address: readonly number[]; length: number },
  known: readonly { address: readonly number[]; length: number }[], ownWrites: readonly (readonly number[])[] = []): boolean {
  if (message.slice(8, 12).every((byte, i) => byte === expected.address[i])) return false;
  if (ownWrites.some(frame => frame.length === message.length && frame.every((b, i) => b === message[i]))) return true;
  return known.some(rule => {
    try { decodeData(message, rule.address, rule.length); return true; } catch { return false; }
  });
}

export async function saveChannel1(io: MidiConnection, input: {
  overwriteChannel1: boolean; expected: Readonly<Record<string, number>>; reapplyApprovedTone?: boolean;
}, journal: Journal, settle: (ms: number) => Promise<void> = ms => new Promise(r => setTimeout(r, ms))) {
  if (input.overwriteChannel1 !== true) throw new Error('Explicit overwriteChannel1=true approval is required.');
  if (Object.keys(input.expected).length !== CHANNEL1_KEYS.length ||
    !CHANNEL1_KEYS.every(k => Number.isInteger(input.expected[k]))) throw new Error('Expected complete 21-field tone fingerprint.');
  for (const key of CHANNEL1_KEYS) validateCurrent(parameter(key, true), input.expected[key]);
  if (input.expected.TemporaryLevel > TEMPORARY_LEVEL_WRITE_CEILING)
    throw new Error('Expected LEVEL exceeds the application ceiling; no save attempted.');
  const read = async (address: readonly number[], length: number) =>
    decodeData(await io.exchange(encodeRead(address, length), 2000), address, length);
  const snapshot = async (saved: boolean) => {
    const result: Record<string, number> = {};
    for (const key of CHANNEL1_KEYS) {
      const p = parameter(key, true);
      // Original Katana documented memory prefix: effective 60 00, Bank A CH1 10 01.
      result[key] = await read(saved ? [0x10, 1, ...p.address.slice(2)] : p.address, p.length);
    }
    return result;
  };
  const name = async (saved: boolean) => {
    const bytes = [];
    for (let i = 0; i < 16; i += 2) {
      const value = await read([saved ? 0x10 : 0x60, saved ? 1 : 0, 0, i], 2);
      bytes.push(value >> 7, value & 127);
    }
    return bytes;
  };
  const matches = (actual: Record<string, number>) => CHANNEL1_KEYS.every(k => actual[k] === input.expected[k]);
  verifyIdentity(await io.exchange(identityRequest(), 2000));
  const temporaryBefore = await snapshot(false);
  journal({ stage: 'temporary-preflight', temporaryBefore });
  if (!matches(temporaryBefore) && !input.reapplyApprovedTone)
    throw new Error('Current tone differs from the approved pedal tone; no CH1 save attempted.');
  if (input.reapplyApprovedTone) for (const key of CHANNEL1_KEYS) validateWrite(key, input.expected[key]);
  let changedMode = false, saveAttempted = false;
  try {
    // The mode command did not answer RQ1 on this amp. Use the source-documented
    // enter(1)/exit(0) bookend; do not retry or claim a mode readback.
    changedMode = true;
    await io.send(encodeData(MODE, [1]));
    await settle(100);
    const previousChannel1 = await snapshot(true), previousName = await name(true), temporaryName = await name(false);
    // Caller synchronously retains/fsyncs this journal event before any persistent write.
    journal({ stage: 'channel1-partial-backup', previousChannel1, previousName, temporaryName,
      limitation: '21-field/name snapshot, not a complete restorable patch backup.' });
    if (!matches(temporaryBefore) && input.reapplyApprovedTone) {
      const writeVerified = async (key: string, value: number) => {
        const p = validateWrite(key, value), before = await read(p.address, p.length);
        validateCurrent(p, before);
        if (before !== value) await io.send(encodeData(p.address, [value]));
        if (await read(p.address, p.length) !== value) throw new Error(`Tone preparation mismatch: ${key}; no save attempted.`);
        journal({ stage: 'tone-preparation', key, before, value });
      };
      await writeVerified('TemporaryLevel', 0);
      const switches = ['ModOn', 'FxOn', 'DelayOn', 'BoosterOn', 'ReverbOn', 'NoiseSuppressorOn'];
      const keys = ['TemporaryAmpType', 'BoosterType', 'ReverbType',
        ...CHANNEL1_KEYS.filter(k => !['TemporaryLevel', 'TemporaryAmpType', 'BoosterType', 'ReverbType', ...switches].includes(k)), ...switches];
      for (const key of keys) {
        if (await read(parameter('TemporaryLevel').address, 1) !== 0) throw new Error('LEVEL changed during preparation; no save attempted.');
        await writeVerified(key, input.expected[key]);
      }
      const muted = await snapshot(false);
      if (!CHANNEL1_KEYS.every(k => muted[k] === (k === 'TemporaryLevel' ? 0 : input.expected[k])))
        throw new Error('Tone preparation final verification failed; no save attempted.');
      await writeVerified('TemporaryLevel', input.expected.TemporaryLevel);
    }
    const fresh = await snapshot(false);
    if (!matches(fresh)) throw new Error('Tone changed before save; no CH1 save attempted.');
    // The documented original-Katana save sequence re-sends the current 16-byte name.
    await io.send(encodeData([0x60, 0, 0, 0], temporaryName));
    journal({ stage: 'save-command-about-to-send', target: 'Bank A / CH1', address: SAVE, data: [0, 1] });
    saveAttempted = true;
    await io.send(encodeData(SAVE, [0, 1])); // Exactly once; never retry.
    await settle(500);
    const saved = await snapshot(true), savedName = await name(true);
    if (!matches(saved) || !savedName.every((b, i) => b === temporaryName[i]))
      throw new Error('CH1 stored-memory readback mismatch after save; save state uncertain, no retry.');
    const temporaryAfter = await snapshot(false);
    if (!matches(temporaryAfter)) throw new Error('CH1 save readback passed, but current temporary tone changed; inspect evidence.');
    const result = { target: 'Bank A / CH1', savedToChannel: true, storedReadbackVerified: true,
      powerCycleVerified: false, editorModeReadbackVerified: false,
      previousChannel1, previousName, saved, savedName, temporaryBefore, temporaryAfter };
    journal({ stage: 'saved-readback-verified', ...result });
    return result;
  } catch (error) {
    journal({ stage: 'save-failure', saveAttempted, error: String(error), noAutomaticRetry: true });
    throw error;
  } finally {
    if (changedMode) {
      await io.send(encodeData(MODE, [0]));
      journal({ stage: 'editor-mode-exit-sent', value: 0, readbackVerified: false });
    }
  }
}
