# Local song presets — 2026-10-29

These experimental recipes retain the raw targets from the operator-commanded
2026-10-28 sessions. They are hand-selected approximations, not authenticated
artist presets. Parameter readback succeeded historically; listening and exact
recording/tempo matching remain unverified.

| MCP name | Amp | Gain | Bass | Middle | Treble | Presence | NS threshold | Delay |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `break-stuff` | Brown / 23 | 72 | 62 | 32 | 60 | 38 | 50 | OFF |
| `douche-bag` | Brown / 23 | 78 | 60 | 45 | 58 | 35 | 55 | OFF |
| `hot-dog` | Brown / 23 | 80 | 62 | 38 | 62 | 42 | 55 | OFF |
| `livin-it-up` | Clean / 8 | 35 | 48 | 55 | 60 | 35 | 30 | ON / level 45 |

NS1 is ON; Booster, Mod, FX and Reverb are OFF. Hot Dog covers the heavy rhythm
sound only; verse envelope-filter controls are unsupported. All values are raw
DSP values, not panel knob conversions. Inactive delay level is preserved by the
first three recipes; they disable the effect without overwriting that level.

## MCP use

`katana_gen1_list_presets {}` lists these recipes and the existing `metal` recipe
with zero MIDI I/O. The Gen 1 backend now registers nine tools; Gen 3 is unchanged.

`katana_gen1_apply_tone {"name":"break-stuff"}` previews without opening MIDI.
Compact aliases `breakstuff`, `douchebag`, `hotdog`, `livinitup` and `livin it up`
are also accepted. Applying requires `dryRun:false`, a verified connection and
the existing hardware/write/low-MASTER gates. Default output is
`min(previous LEVEL, 5)`; an explicit `outputLevel` can be 0..30 but never raises
the previous level. Catalog creation, listing, preview and preset import do not
authorize a device operation or permanent patch save.

Livin It Up requires **existing DelayTime=456 and DelayFeedback=35**. These two
parameters remain read-only. Their values are read before any DT1 and checked
again before raising LEVEL. A mismatch aborts before writes; drift during an
application stops with the fault lock and no automatic unmute/retry/rollback.
Configure them separately in Tone Studio and close Tone Studio before a new MIDI
session. The algorithm is preserved and was not captured in the historical MCP
trial; passing these prerequisites does not prove the same audible delay.

Restart an already-running MCP server to load the new tool catalog. Defaults
remain hardware OFF and writes OFF; no server restart or live apply was performed
as part of this delivery.

## ToneForge desktop library

`scripts/Export-Gen1SongPresets.mjs NEW_DIRECTORY` exports four local ToneForge
JSON design documents after a build. Stable IDs permit repeat imports without
replacing user edits. Raw temporary controls stay in `parameterRawValues`;
`ampTypeRaw` is null to avoid interpreting effective Brown=23 as a PANEL code.
No unknown algorithm or software effect assignment is fabricated.

Four documents were installed in the user's `%LOCALAPPDATA%\ToneForge\Presets`
library through the existing store API. The desktop's **PRESET LIBRARY → Yerel
yükle** opens the design document; it does not apply hardware values. A running
desktop needs reopening to refresh its startup-loaded list. No original product
source was edited: the delivery adds data plus a local import/validation helper
under `musicplayer/tools/ToneForge.PresetLibrary`.

## BOSS Tone Studio local Librarian

At the operator's subsequent request, a separate **Limp Bizkit - MCP** liveset
was imported into the installed original Katana Tone Studio Librarian:
BREAK STUFF, DOUCHE BAG, HOT DOG, LIVIN IT UP. The native UI reported Import
Completed and all four entries were visibly verified. Existing livesets remain.
No Apply Liveset, hardware WRITE, channel-save or firmware action was invoked.
This is UI workflow evidence, not a raw MIDI traffic capture.

The private `.tsl` delivery is under the local musicplayer data directory, outside
this contribution. It uses a complete scaffold from the user's own Tone Studio
export plus the known targets above, LEVEL=5 and disabled extra effect switches.
Other scaffold fields are inherited; this is not a reconstruction of every
historical hardware parameter. Livin It Up uses the scaffold's DIGITAL delay
type 0 with time 456 and feedback 35; its historical algorithm was unknown.
No proprietary editor or third-party implementation code was copied into MCP.

## Validation

- `npm run build`: PASS.
- `npm run test:gen1`: **139 PASS**.
- `npm test`: **160 PASS / 49 SKIPPED**, live e2e explicitly disabled.
- Existing runnable Gen 3 checks remain passing; installed-BTS/live checks stay
  skipped. No new hardware tests were run.
- ToneForge strict JSON store and simulated real ViewModel loading: **4/4 PASS**,
  simulation traffic count unchanged at zero. Local library install: **4/4 PASS**.
- Tone Studio local Import: PASS, four names and liveset title visually confirmed.
- Tone Studio parameter round-trip, device application, acoustic match and
  hardware persistence for these exported livesets: **NOT RUN**.

Historical raw sessions and reports remain unchanged. Source/build hashes inside
those reports describe the recorded session version, not this later catalog.
