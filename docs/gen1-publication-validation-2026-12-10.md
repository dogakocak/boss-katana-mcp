# Gen 1 follow-up publication validation

Publication preparation date: 2026-12-10 (Europe/Istanbul, client date).
Branch: `feat/katana-gen1-support`. Upstream base incorporated: `dogakocak/boss-katana-mcp:main`, `dcef267`. Intended source fork: `ac0z/boss-katana-mcp`. This document does not itself claim that push or PR creation succeeded.

## Automated checks

Windows, Node24.14.1, Vitest4.1.12. Ran with `KATANA_E2E=0`, `KATANA_GEN1_ENABLE_HARDWARE=0`, `KATANA_GEN1_ALLOW_WRITES=0`, and TEMP/TMP under the ignored workspace analysis directory. Default-sandbox attempts encountered local named-pipe / Vite child-process `EPERM`; the checks were rerun with permitted process execution. These initial environment failures are not counted as successful checks.

| Command / scope | Result |
|---|---|
| `npm run build` | PASS |
| `npm test` after upstream integration | 274 PASS /79 SKIPPED;16 files passed /8 skipped |
| `npm run test:gen1` | 150 PASS |
| `npm run test:audio-analysis` | 39 PASS |
| CH2 session `mock-check.mjs` | 7 PASS, no native MIDI import |
| `Verify-Gen1ToneSource.py` | PASS; pinned SWF/map hashes,13 scalar definitions and2 algorithm identities |
| Git-blob evidence replay | 18 PASS /1 SKIPPED; no hardware |
| `npm audit --omit=dev` | PASS;0 reported vulnerabilities after compatible updates |
| Diff whitespace check | PASS |

The skip count includes tests requiring installed Gen3 BTS resources and explicitly gated live e2e operations. No hardware action was performed for publication. Previously recorded manual sessions remain historical evidence, not fresh device qualifications.

Upstream introduced20 Gen3 tools including controls and librarian/livesets. The audio-mode integration test originally assumed the earlier six-tool catalog and failed after merging upstream. It now verifies that opting into audio analysis adds exactly four tools while preserving the entire default catalog for each backend. The final full and targeted suites above passed after this integration correction.

## Dependencies, code and publication review

Current registry audit identified four vulnerable transitive dependencies. Compatible lockfile updates changed `@hono/node-server`2.1.5→2.1.11, `body-parser`2.3.0→2.4.0, `cross-spawn`7.0.6→7.1.2 and `hono`4.13.13→4.13.24. Install scripts were disabled for these updates; development dependencies were restored before final build/tests. No new runtime dependency or proprietary Roland implementation was added. Updated packages retain MIT licenses; project contributions remain under the repository MIT license.

Manual static review covered the Gen1 parameter/mute/write gates, default backend/tool registration, local archive path/size/provenance controls and explicit manual save guards. This is not a new exhaustive security scan or a guarantee about native-driver/firmware internals. A high-specificity secret-pattern check across pending text files found only the deliberate `https://user:pass@...` rejection fixture. No authentication token, private key, production credential, downloaded audio, Roland SWF/binary, or private analysis WAV archive is included in this change. Hardware traces include historical local paths and raw parameter values.

## Evidence preservation

Raw captured JSON/JSONL and session scripts are retained with their original bytes. `.gitattributes` extends the existing `-text` protection to all of `docs/evidence/**`; this prevents automatic line-ending conversion from invalidating retained hashes. New evidence is approximately2.6MB of text, with no audio/binary payloads. Failures and zero-write preflights remain visible rather than being replaced by success reports.

The publication check materialized217 captured files from actual Git blobs into an ignored disposable directory and replayed pure-Python validators there:18 PASS,0 FAIL,1 SKIPPED. The legacy read-only verifier's exclusively-created output was removed only in that disposable copy before replay. Its direct replay against the original correctly refused to overwrite the existing output; no original evidence was deleted. The intentionally blocked initial My Generation application is excluded from successful-application replay and retains its separate zero-message verification. Details are in the [publication evidence summary](evidence/publication-2026-12-10/validation.json).

No original `musicplayer` file was edited. No channel write/save, firmware operation, merge on GitHub, or automated hardware test is part of publication preparation. The [PR description](gen1-pr-description.md) is written in English and describes this final follow-up scope.
