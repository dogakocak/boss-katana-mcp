# Ses analizi / audio analysis

Experimental, local-only reference library. The user supplies a Songsterr link;
the MCP client obtains the official Plus WAV through the user's browser, invokes
the analyzer, and saves a private JSON + Markdown report for later tone requests.
This mode never opens MIDI, BTS, a microphone or an audio output device.

## User workflow

1. Say **“Ses analizi: SONGSTERR_LINK”**. A section or time range is optional.
2. The client reads the visible song/artist/track information in the authenticated
   Songsterr session and uses **Download → WAV**. No browser cookies or passwords
   are extracted or stored. The user does not prepare or upload a separate file.
3. The client calls `audio_analysis_request` with the link and observed metadata,
   copies the completed official export into the returned private `inbox`, then
   calls `audio_analysis_import` with the request ID and `sourceConfirmed:true`.
4. The analyzer retains the exact WAV, SHA-256, source URL/song ID, selected range,
   method version, measurements and limitations. It writes `analysis.json` and
   `analysis.md`. Link-only requests stay **awaiting_audio**, never analyzed.
5. Later say **“Bu şarkının kayıtlı ses analizini kullanarak ton öner.”** The client
   calls `audio_analysis_list` using the link/name, then `audio_analysis_get` for the
   relevant record/section. This does not apply a tone or save a preset.

The browser acquisition step is performed by a browser-capable MCP client/agent,
not by the stdio server itself. A plain MCP client with no browser capability can
create/search requests, but cannot finish a URL-only analysis until official WAV
acquisition is available. If login/export fails, report that blocker and leave the
request pending. Do not replace missing audio with guessed measurements.

## Source meaning

The observed Songsterr WAV control explicitly says **synthesized audio generated
by Songsterr Engine**. It does not download the original artist recording, even
when the player's Original source is selected. Store `audioKind:songsterr-synth`.
The requested track label and `?part=` are context; neither proves an isolated
guitar export. Solo/mute/export behavior has not been independently verified.

Only HTTPS Songsterr tab links are accepted. Noncanonical hosts, credentials,
nondefault ports, invalid tab paths and local/network file URLs are rejected.
Tracking parameters/fragments are discarded. The server performs no URL fetches,
stream scraping, entitlement changes, YouTube extraction or paywall bypass.

The operator confirmed Plus access on 2026-11-05. This implementation uses
deterministic signal processing, not AI model training or a training dataset.
Sources: [Songsterr terms](https://www.songsterr.com/terms) and
[automated-agent policy](https://www.songsterr.com/ai.txt).

## Measurements and limits

- RMS/peak in dBFS, crest factor, clipping fraction and near-silence flag.
- Hann-window 2048-point FFT, power summed across channels to avoid opposite-phase
  cancellation. Up to 128 uniformly distributed spectra per channel per 20 seconds.
  Global spectra are weighted by represented duration; this is sampled spectral
  analysis, not an exhaustive STFT of every frame.
- Energy shares: 20–250 Hz, 250–2000 Hz, 2000–8000 Hz and above 8000 Hz, limited by
  Nyquist. Spectral centroid and 85% rolloff use power, excluding frequencies below
  20 Hz. These are not physical knob settings or an EQ transfer function.
- Repeated-attack candidates from approximately 10 ms energy-envelope novelty and
  autocorrelation, 80–1000 ms. Played rhythm/drums can produce the same peaks.
  `delayConfirmed` is always false; these are not recommended delay times.
- Mono/stereo RIFF/WAVE PCM16/24/32 or IEEE float32, 8–192 kHz, maximum 128 MiB.
  Compatible full-valid-bits WAVE_FORMAT_EXTENSIBLE is accepted. MP3/RF64/ADPCM,
  malformed chunks, partial downloads, invalid float samples and unsupported
  layouts fail explicitly. No new codec dependency or external process is used.
- Default: analyze the full remaining export, maximum 600 seconds, in 20-second
  sections. Longer files need an explicit 1–600 second range. No silent truncation.
- Effect classification, amp/gain/EQ reconstruction, reverb decay estimation,
  exact artist matching and automatic Katana recipe generation are **not implemented**.

Full-mix and synthesized signals have limited value as artist-tone references.
Tone requests must retain that source distinction and check range/quality. The
archive provides context to the client; it does not alter the existing Gen 1
preset catalog, enable unsupported MIDI writes or bypass hardware safety gates.

## Enable the mode

Build first with `npm run build`. In the MCP server's environment:

```json
{
  "KATANA_MODE": "audio-analysis"
}
```

This registers exactly four tools and **no amp tools**, regardless of any existing
hardware/write environment flags. `scripts/Start-AudioAnalysis.ps1` also starts this
stdio-only server. It restores its process environment on exit.

For tone work with archive access, keep `KATANA_MODE=tone` (default) and set:

```json
{
  "KATANA_BACKEND": "gen1",
  "KATANA_ENABLE_AUDIO_ANALYSIS": "1"
}
```

This adds the same four tools alongside the existing Gen 1 tools. It also works
with `KATANA_BACKEND=gen3`. Defaults and pre-existing Gen 1/Gen 3 tool names remain
unchanged without opt-in. Restart the configured MCP process after changing its
environment; this feature does not silently edit the user's MCP configuration.

Tools:

| Tool | Purpose |
| --- | --- |
| `audio_analysis_request` | Record a link/range and return browser acquisition instructions + inbox |
| `audio_analysis_import` | Analyze an official WAV in that inbox; persist JSON, MD and source snapshot |
| `audio_analysis_list` | Search completed records by text or link; optionally include pending requests |
| `audio_analysis_get` | Retrieve verified stored measurements and context by ID |

Example request:

```json
{
  "url": "https://www.songsterr.com/a/wsa/limp-bizkit-dirty-rotten-bizkit-tab-s520691",
  "title": "Dirty Rotten Bizkit",
  "artist": "Limp Bizkit",
  "trackLabel": "Wes Borland / Distortion Guitar"
}
```

Client-side bridge after the official browser export (not a direct URL downloader):

```powershell
node scripts/Analyze-Songsterr.mjs SONGSTERR_URL OFFICIAL_EXPORT.wav --source-confirmed --title 'Song' --artist 'Artist'
```

The bridge invokes the actual MCP stdio tools, copies the export with a unique
name, and verifies retrieval by ID and URL. `--start`, `--duration`, `--section`,
`--track` and `--archive` are optional. It does not play audio or contact hardware.

## Storage and integrity

Default location is `data/audio-analysis/` relative to this installed repository,
independent of the process working directory. It is Git-ignored. Override using
`KATANA_AUDIO_ANALYSIS_DIR` (an operator-controlled configuration path).

```text
data/audio-analysis/
  inbox/<unique-export>.wav
  records/<analysis-id>/
    request.json
    completed.json
    <result-id>/
      source.wav
      analysis.json
      analysis.md
      marker.json
```

Original source snapshots and results are retained; no cleanup/delete tool is
provided. Imports are bounded, serialized within the archive instance and never
overwrite completed records. Different processes may create independent result
directories; exclusive marker creation allows only one completion per request.
Failed output before publication remains unreferenced. A crash during marker
publication may leave an unusable marker, reported as an issue, not as a successful
analysis. Recovery requires inspecting that request locally or creating a new one;
there is no automatic overwrite/retry. Storage growth requires operator management.

The source SHA-256 identifies the exact measured byte snapshot. Completion markers
contain hashes of both JSON and MD; retrieval checks both and the request identity.
This detects accidental corruption, not a signature against an attacker who can
rewrite the entire archive. Only inbox basenames/UUIDs are accepted through MCP;
symlinks/path redirection, arbitrary paths/URLs, excessive files and invalid IDs
are rejected. Text metadata is untrusted data, escaped for Markdown, never treated
as executable instructions. Nothing is uploaded, committed or published.

## Validation

`npm run test:audio-analysis` covers analytical sine RMS/peak/centroid, known
two-band energy ratios, opposite-phase stereo, PCM/float decoding, malformed WAV,
range boundaries, silence/clipping, URL validation, path restrictions, missing
audio, source confirmation, persistence/retrieval, corruption, interrupted markers,
concurrency, SDK input validation and hardware-free mode isolation.

`npm test` retains the existing Gen 1 and runnable Gen 3 regression checks. Live
tests must stay disabled unless the user separately requests hardware operations.
The real Songsterr download/analysis evidence is recorded separately in
[the 2026-11-05 validation note](audio-analysis-validation-2026-11-05.md).
