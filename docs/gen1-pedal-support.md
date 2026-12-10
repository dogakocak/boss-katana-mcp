# Gen 1 pedal controls — 2026-11-07

The operator requested actual effect pedals in addition to amp/EQ adjustments.
This adds six bounded temporary parameters. The original preset catalog stays
unchanged; a temporary T-SCREAM + ROOM overlay was separately applied on request.

## Protocol facts and scope

Source: installed original BOSS Tone Studio 4.0.0. SWF SHA-256
`28674f980ae8c854b6888138d86d22c65bfbcc8007d80ae85b89f065b2350480`;
temporary address-map SHA-256
`57714a40077d200f2cf55e4869b7c0475dcb24a996c77bb54655a2d2131bd7e4`.
No proprietary assets or original-project implementation were copied into this
repository. No dependencies were added. Protocol facts were independently checked
by extending the existing MIT verifier.

`python scripts/Verify-Gen1ToneSource.py` checks the pinned hashes, exact
AVM2 pushstring/pushbyte operands for scalar bounds and the selected type labels,
and exact names/lengths in the temporary address map. The retained
[source result](gen1-pedal-source-evidence.json) contains offsets. It does not run
the SWF or prove all firmware supports every editor-listed algorithm.

The original project's existing phase7a type-table evidence was used as a search
lead, then the selected literal operands were independently rechecked. Prior REA
evidence already identified SWF as unsupported by that native route; no repeated
failed admission, new provider setup, editor launch or runtime instrumentation was
needed. These are static byte facts, not claimed REA decompiler output.

| Key | Temporary address | Source definition | Application write limit |
| --- | --- | --- | --- |
| BoosterType | 60 00 00 31 | Editor code/name table (maximum listed code20, with gaps) | **12 only: T-SCREAM** |
| BoosterDrive | 60 00 00 32 | `od_ds_drive`, 0..120, step1; id `0x910f57`, range `0x910f6c` | 0..30 |
| BoosterLevel | 60 00 00 37 | `od_ds_effect_level`, 0..100, step1; id `0x910fd5`, range `0x910fea` | 0..50 |
| BoosterSoloOn | 60 00 00 35 | `od_ds_solo_sw`, 0..1, step1; id `0x910fff`, range `0x911014` | 0/1 |
| BoosterDirectMix | 60 00 00 38 | `od_ds_direct_mix`, 0..100, step1; id `0x911053`, range `0x911068` | **0 only** |
| ReverbType | 60 00 06 11 | Editor code/name table (maximum listed code6, with gaps) | **1 only: ROOM** |

Type table read envelopes include gaps; they are not permission to write an
unlisted algorithm. The discrete write allowlists are authoritative. T-SCREAM
value/name operands are at FWS `0x910e1d` / `0x910e22`; ROOM at `0x919978` /
`0x91997d`. No universal device, physical-knob or dB conversion is claimed.

Booster Tone/Bottom have signed editor ranges. Their raw-wire conversion was not
qualified here, so neither is added as a writable control. Their inherited state,
room time/predelay and any other unlisted controls were not measured/configured.
No automatic assignment of modulation, wah, pitch or delay algorithms is added.

## MCP behavior

Use existing `katana_gen1_read`, `katana_gen1_set` and `katana_gen1_list_params`.
There are now 38 readable keys and 22 bounded writable fields. No new tool names.
Hardware is still OFF by default; model/write/low-MASTER opt-ins and verified
identity are required. The six new parameters require a fresh **TemporaryLevel=0**
read before every write. A known nonzero level rejects without a pedal write or
fault lock; uncertain read/send/readback still locks and disconnects.

For a client-managed pedal overlay: pre-read all originals, set LEVEL0, configure
type before drive/levels, enable effects last, verify targets and sampled amp/EQ
context, then restore `min(previous LEVEL, requested)` with the current ceiling70
(updated by the later explicit user request; dated hardware captures retain their original limits).
Every field uses strict pre-read/readback, no automatic retry or rollback.
Configuration is sequential, not atomic. Standalone set calls are not one queued
transaction; the manual native guard only admits the exact requested frames.

## Requested manual device application

Same active session: physical MASTER low / Tone Studio closed were confirmed by
the operator. This was a user-commanded overlay, not an independent hardware test.
The exact plan, source/build hashes, requests/replies and original values are
retained under `docs/evidence/gen1-break-stuff-pedals-20261107-155958/`.

Final settings:

- T-SCREAM: BoosterType12, Drive12, Level35, Solo OFF, DirectMix0, Booster ON.
- ROOM: ReverbType1, Level8, Reverb ON.
- Existing sampled amp/EQ/gate/Mod/FX/Delay context stayed unchanged:
  Brown23, Gain78, Bass58, Middle35, Treble65, Presence45, NS ON55;
  Mod/FX/Delay OFF.
- LEVEL54→0→30. The pre-read54 differed from the preceding recorded30; the cause
  of that intervening change was not determined. The ceiling30 was respected.
- Original BoosterType10 / Drive0 / Level75 and ReverbType3 / Level0 were recorded.
  BoosterSoloOn/DirectMix were already0: they passed readback but sent no DT1.

**PASS:** discovery, observed Roland identity, strict target/context readbacks,
and independent offline byte replay. Audit: 1 identity inquiry, 80 RQ1, 9 DT1,
81 RX, blocked0. Clean disconnect; no fault lock or cleanup failure.

This qualifies only the captured values/sequence. Firmware is unknown; identity
alone does not prove the exact KATANA-50 submodel. Acoustic sound, exact artist
matching and the full numeric ranges are **unverified**. No preset/catalog/library
or CH save, firmware operation, automatic retry/rollback, commit/push/PR/merge.

## Verification

Build PASS. Gen 1 mock/unit suite **150 PASS**; complete suite **210 PASS /
49 SKIPPED**, live e2e disabled. New tests cover exact pedal frames, bounded
algorithms/drive/levels, muted-output precondition, write gates and readback.
Existing runnable Gen 3 checks passed. Audio effects were not measured/listened
to by the agent. The static verifier never opens MIDI.

The runtime hashes in the manual report identify the captured version. A later
wording-only change replaces the algorithm error's old “amp codes” text with
“allowlisted raw codes”; it changes no packet or range. The final build/test run
also covers that wording change.


Captured session completed: 2026-11-07T19:00:22.943000+03:00 (Europe/Istanbul, UTC+03:00).

- [Exact plan](evidence/gen1-break-stuff-pedals-20261107-155958/plan.json)
- [MCP report](evidence/gen1-break-stuff-pedals-20261107-155958/result/mcp-report.json)
- [Raw MIDI audit](evidence/gen1-break-stuff-pedals-20261107-155958/result/midi-audit.jsonl)
- [Independent offline verification](evidence/gen1-break-stuff-pedals-20261107-155958/result/offline-verification.json)
- [Final source/build manifest](evidence/gen1-break-stuff-pedals-20261107-155958/result/final-build-manifest.json)

Audit SHA-256: `367aefe8d605be4cf8146f4c7e561a1a666731e3baf976f07e1f62c80509ded8`.
