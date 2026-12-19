# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed

- Renamed the project from `boss-katana-mcp` to `ampwright`, since the roadmap covers amps beyond the BOSS KATANA
  (#14). GitHub redirects the old repository URL. The npm package, the `bin` entry and the MCP server name are now
  `ampwright`; tool names (`katana_*`), the `katana-tone` skill and the `katana` server registration stay the same.
- The server now loads amps through a small `AmpAdapter` interface (`src/core/adapter.ts`): KATANA Gen 3, KATANA
  Gen 1 and audio analysis are adapters chosen from the same environment variables as before (#14). Tool names,
  tool order and environment variables are unchanged. An unknown `KATANA_BACKEND` is now rejected before any tool is
  registered, also when `KATANA_ENABLE_AUDIO_ANALYSIS=1`.

## [0.1.0] - 2026-12-13

First release.

### Added

- MCP server (stdio) that drives BOSS TONE STUDIO through its WebView2 DevTools port, so the app stays the only
  program talking to the amp.
- Tone tools: `katana_status`, `katana_launch`, `katana_connect`, `katana_get`, `katana_set`, `katana_list_params`.
- Patch tools: `katana_list_patches`, `katana_select_patch`, `katana_write` (refuses to replace a stored patch
  unless `overwrite` is set).
- Liveset tools: list, create, rename, delete, add current tone, load, copy to and from the amp, export and import
  `.tsl` files.
- `katana_controls`: shows footswitch and expression pedal assignments (amp jacks, GA-FC, GA-FC EX).
- `katana-tone` agent skill for Claude Code, Codex CLI and Gemini CLI.
- `Enable-BossKatanaMcp.ps1` / `Disable-BossKatanaMcp.ps1` to turn the per-app debug port policy on and off.
- Experimental KATANA Gen 1 support, including bounded T-SCREAM overdrive and ROOM reverb controls
  (thanks @ac0z, #2).
- Experimental "Ses analizi" mode: offline analysis archive for Songsterr audio exports, with no amp I/O.

[0.1.0]: https://github.com/dogakocak/boss-katana-mcp/releases/tag/v0.1.0
