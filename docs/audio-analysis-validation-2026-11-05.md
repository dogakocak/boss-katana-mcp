# Ses analizi — doğrulama, 2026-11-05

User-authorized new feature: accept a Songsterr link, save measured audio reference
data locally, and retrieve it for later tone requests. No PR, publication, amp test,
tone application or preset save was requested or performed in this work.

## Real acquisition and archive

- Source: [Dirty Rotten Bizkit — Limp Bizkit](https://www.songsterr.com/a/wsa/limp-bizkit-dirty-rotten-bizkit-tab-s520691).
- The operator confirmed an active Plus account. The existing Chrome session was
  signed in. The official Download → WAV control was used; no credentials were
  extracted, no private stream endpoints were called, and no gate was bypassed.
- The visible WAV description identified **Songsterr Engine synthesized audio**.
  Original playback was selected in the player, but that does not change what the
  WAV export represents. Requested track context: Wes Borland / Distortion Guitar.
  Isolated-guitar scope was not independently verified.
- A standalone native HTTP attempt returned 403. Browser-based official acquisition
  worked. The server does not contain a hidden HTTP or headless download fallback.
- Download result: stereo PCM16, 44,100 Hz, 7,620,608 frames, 30,482,476 bytes,
  duration **172.80290249433108 seconds**. No hardware endpoint was opened.
- The client bridge invoked the real SDK stdio server in analysis-only mode,
  imported the completed WAV, then retrieved the result by ID and source URL.
- Final validated analysis ID: `8784efb2-d57d-4cf6-a857-75f2d01d35ed`.
- Result ID: `da0ed38b-c063-4211-bfab-29d4e0f4d2fc`.
- Source SHA-256:
  `006978f697c1546001b9c34c80cf043cc283840f5ecf43c1fd59516359e36da2`.
- Full duration analyzed in **9 sections** (20 seconds each, shorter final section).
  An earlier development-run record is retained separately; no existing record was
  overwritten. Only one official WAV download was needed.

Private output is under `data/audio-analysis/records/<analysis-id>/<result-id>/`:
`analysis.json`, `analysis.md`, `source.wav`, `marker.json`, plus the independently
generated `independent-verification.json`. The parent request contains
`request.json` and `completed.json`. This directory is excluded from Git.

## Observed measurements

| Measurement | Value |
| --- | ---: |
| RMS | -17.64 dBFS |
| Peak | -0.38 dBFS |
| Crest | 17.26 dB |
| Samples at or above 0.999 full scale | 0 |
| Power spectral centroid | 1734.404 Hz |
| 85% rolloff | 3617.578 Hz |
| 20–250 Hz energy | 44.412% |
| 250–2000 Hz energy | 12.297% |
| 2000–8000 Hz energy | 42.151% |
| Above 8000 Hz energy | 1.140% |

These describe the exported signal. They do not identify a particular amp, gain,
EQ knobs, pedal chain or original recorded tone. Repeated-attack candidates remain
unverified and are never labeled as confirmed delay settings.

## Checks

| Check | Result |
| --- | --- |
| `npm run build` | PASS |
| `node --check scripts/Analyze-Songsterr.mjs` | PASS |
| `npm run test:audio-analysis` | PASS — 39 tests |
| `npm test`, `KATANA_E2E=0` | PASS — 199 tests; 49 SKIPPED |
| Existing runnable Gen 1 / Gen 3 regressions | PASS, included above |
| Official browser WAV acquisition | PASS, one real download |
| Real SDK stdio request → import → get → list by URL | PASS |
| Independent Python `wave`/`array`/`hashlib` verification | PASS |
| Live MIDI/BTS/hardware tests | SKIPPED — outside requested scope |
| Independent full-song spectral comparison | SKIPPED — no second FFT implementation |
| Original artist tone / acoustic listening match | SKIPPED — not established |

Independent Python verification did not import the implementation. It recomputed
the full-file RMS, peak, crest and full-scale sample fraction, all nine section RMS
values, frame count/duration, exact WAV SHA-256 and JSON/Markdown completion hashes.
Spectral features instead have analytical sine, known two-band energy and
opposite-phase stereo fixtures. This is not an artist-tone similarity benchmark.

The first test attempt was blocked by the Windows sandbox's default Vite temp
cache rename. Using a repository-local ignored TEMP/TMP directory resolved it.
An early hardlink-based completion marker was unsupported in the sandbox; it was
replaced with exclusive file creation plus strict marker/report verification.
Final tests exercised the shipped implementation. Interrupted markers fail safely.

## Review and limits

- No dependency or lockfile changes; new signal-processing code is authored here
  under the repository MIT license. No Roland editor code was copied.
- Test samples are mathematical signals. Downloaded Songsterr audio, user reports,
  credentials and browser data are not included in the contribution.
- Analysis-only mode registers four tools, no amp tools, even if hardware/write
  flags are enabled. Combined mode is explicit opt-in; existing defaults remain.
- URL and inbox-path validation, malformed samples, range checks, source
  confirmation, concurrency, persistence, report corruption and interrupted
  publication are covered by the new tests.
- A browser-capable MCP client performs official acquisition. A bare stdio server
  cannot autonomously download a Songsterr link. Login/download failure remains
  `awaiting_audio` and is never reported as completed analysis.
- Numeric Katana tone generation from these features is future work. Retrieval
  supplies reference context to the client now; it neither writes hardware nor
  saves presets. Tonal or artist authenticity remains unverified.

See [setup and workflow](audio-analysis.md).
