# Pull request preparation

Title: **Extend Gen 1 presets, pedal controls and offline audio analysis**

Base: `dogakocak/boss-katana-mcp:main`
Head: `ac0z:feat/katana-gen1-support`

---

## Summary

Extend the experimental KATANA-50 Gen 1 backend with reusable song presets, source-backed pedal controls, and an optional local audio-reference archive. This follows the initial Gen 1 contribution in #1. The branch incorporates current upstream `main`, preserving the Gen 3 tone, controls, patch and liveset tools.

Gen 1 users can now list and preview four named starting points—Break Stuff, Douche Bag, Hot Dog (heavy rhythm), and Livin’ It Up (delayed intro)—before explicitly applying them. The catalog exposes 38 readable parameters and 22 bounded writable controls, including T-SCREAM selection/drive/level and ROOM reverb. Pedal configuration requires a freshly read temporary LEVEL of zero; writes retain strict validation and readback.

The opt-in audio-analysis mode archives deterministic WAV measurements and provenance for later tone requests. It supports official Songsterr Plus synthesized exports acquired through the client's browser, not extraction of the artist's original audio. Four analysis tools provide request, import, search and retrieval. Analysis-only mode exposes no amplifier tools or device I/O; private WAV files remain outside Git.

## Scope and safeguards

- Gen 3 remains the default backend, including its current librarian/liveset tools. Audio tools are disabled unless explicitly enabled.
- Gen 1 hardware access and temporary writes remain disabled by default. Tone application defaults to a zero-I/O preview, serializes edits, mutes before changes, and stops on uncertainty without automatic retry or rollback.
- Main LEVEL's application ceiling is now 70 following explicit operator requests; preset defaults remain 5 and finish at `min(previous, requested)`. Wet-level ceilings remain 50. These are application limits, not acoustic loudness guarantees.
- Livin’ It Up verifies existing delay-time/feedback prerequisites before writing and checks them again before restoring LEVEL. Unsupported algorithm/timing controls remain read-only.
- Manual, separately approved CH1/CH2 save sessions include partial backups, an exact single-target save guard, retained failures and independent read-only verification. **No general Gen 1 save tool is added to the MCP catalog.** Firmware operations remain unsupported.
- Update four vulnerable transitive dependencies within existing version ranges; no new runtime dependency is introduced. Preserve raw evidence bytes with Git attributes so recorded SHA-256 values survive Windows checkouts.

## Validation

Fresh publication checks on Windows / Node 24.14.1 / Vitest 4.1.12:

| Check | Result |
|---|---|
| `npm run build` | PASS |
| `npm test` | **274 PASS / 79 SKIPPED** |
| `npm run test:gen1` | **150 PASS** |
| `npm run test:audio-analysis` | **39 PASS** |
| Session-specific CH2 offline mock checks | **7 PASS**, no native MIDI |
| Git-blob evidence replay | **18 PASS / 1 SKIPPED**; skipped attempt was intentionally blocked before I/O |
| `npm audit --omit=dev` | **0 reported vulnerabilities** after compatible dependency updates |
| Pinned installed-editor source verification | PASS: 13 scalar definitions and two algorithm identities |

Skipped tests require installed Gen 3 BTS assets or explicitly enabled live hardware. They are not represented as passing. No amplifier connection, write, channel save, firmware operation or live e2e test was performed while preparing this PR. See the [publication validation record](gen1-publication-validation-2026-12-10.md) for evidence-replay and environment details.

## Historical hardware evidence and limitations

Operator-commanded sessions on one physical KATANA-50 Gen 1 verified parameter readbacks and separately approved channel saves. The retained CH2 session stores the approved clean/delay tone at LEVEL70, verifies 24 stored fields/name through a separate read-only connection, and confirms the sampled CH1 fields/name were unchanged. The earlier CH1 save's post-read failure is retained; its save was not resent, and stored memory was verified separately.

Song presets are hand-selected approximations. The analyzer does not identify the original amplifier/effects, infer confirmed delay settings, produce numerical Katana recipes, or establish an artist-tone similarity score. MIDI identity does not prove the exact physical submodel or firmware; firmware remains unknown. Sequential reads/edits are not atomic. Channel snapshots are partial, not complete restorable patch backups. Power-cycle persistence, other models/firmware, full installed-BTS/live regressions and objective acoustic matching remain unverified.

Key review entry points: [preset contracts](gen1-song-presets.md), [pedal bounds and source evidence](gen1-pedal-support.md), [audio-analysis provenance and limits](audio-analysis.md), [CH1 evidence](gen1-save-ch1-2026-11-07.md), [CH2 evidence](gen1-save-ch2-2026-11-07.md), and [operator-command journal](gen1-user-command-log.md).
