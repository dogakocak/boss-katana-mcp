// Session-scoped manual save, never registered as an MCP tool or startup test.
import { CHANNEL1_KEYS } from '../../../dist/gen1/save-channel1.js';
import { parameter, validateCurrent, TEMPORARY_LEVEL_WRITE_CEILING } from '../../../dist/gen1/parameters.js';
import { encodeData, encodeRead, decodeData, identityRequest, verifyIdentity } from '../../../dist/gen1/protocol.js';
export const KEYS = Object.freeze([...CHANNEL1_KEYS, 'DelayLevel', 'DelayTime', 'DelayFeedback']);
export async function snapshot(io, slot) {
  const values = {}, name = [];
  for (const key of KEYS) {
    const p = parameter(key, true), address = slot === 0 ? p.address : [16, slot, ...p.address.slice(2)];
    values[key] = decodeData(await io.exchange(encodeRead(address, p.length), 2000), address, p.length);
  }
  for (let offset = 0; offset < 16; offset += 2) {
    const address = [slot === 0 ? 96 : 16, slot, 0, offset];
    const value = decodeData(await io.exchange(encodeRead(address, 2), 2000), address, 2);
    name.push(value >> 7, value & 127);
  }
  return { values, name };
}
export function equal(a, b) { return KEYS.every(k => a.values[k] === b.values[k]) && a.name.every((v,i) => v === b.name[i]); }
export async function saveApprovedCh2(io, plan, retainBackup, journal, settle = ms => new Promise(r => setTimeout(r, ms))) {
  if (plan.overwriteChannel2Approved !== true) throw Error('Explicit CH2 overwrite approval required');
  if (plan.expected.TemporaryLevel > TEMPORARY_LEVEL_WRITE_CEILING) throw Error('LEVEL exceeds policy');
  verifyIdentity(await io.exchange(identityRequest(), 2000));
  const temporary = await snapshot(io, 0);
  if (!Object.entries(plan.expected).every(([k,v]) => KEYS.includes(k) && temporary.values[k] === v))
    throw Error('Tone drift from approved fingerprint; no write/save attempted');
  for (const key of KEYS) { const p = parameter(key, true); if (p.rawRange) validateCurrent(p, temporary.values[key]); }
  const protectedCh1 = await snapshot(io, 1), previousCh2 = await snapshot(io, 2);
  const backup = { temporary, protectedCh1, previousCh2, limitation: '24 fields and name per patch, not a complete restorable patch backup' };
  await retainBackup(backup); // Caller fsyncs before any write.
  journal({ stage: 'backup-retained' });
  let entered = false, saveAttempted = false;
  try {
    entered = true; await io.send(encodeData([127,0,0,1], [1])); await settle(100);
    const fresh = await snapshot(io, 0);
    if (!equal(fresh, temporary)) throw Error('Tone/name changed before save; no persistent write');
    await io.send(encodeData([96,0,0,0], temporary.name));
    journal({ stage: 'save-about-to-send', target: 'Bank A / CH2', data: [0,2] });
    saveAttempted = true; await io.send(encodeData([127,0,1,4], [0,2]));
    // Save generates bulk notifications. Do not issue strict RQ1 amid that stream.
    await settle(500);
    journal({ stage: 'single-save-sent', storedReadbackVerified: false });
    return { target: 'Bank A / CH2', saveSent: true, storedReadbackVerified: false, separateReadOnlyVerificationRequired: true };
  } catch (error) { journal({ stage: 'failure', saveAttempted, error: String(error), noRetry: true }); throw error; }
  finally { if (entered) { await io.send(encodeData([127,0,0,1], [0])); await settle(100); } }
}
