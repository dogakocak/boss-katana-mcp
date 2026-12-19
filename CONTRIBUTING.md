# Contributing

Thanks for wanting to help! Issues and pull requests are welcome, big or small.

## Where help is welcome

- **Other KATANA models.** The Gen 3 backend has been tested on the KATANA-50 EX Gen 3 only, and the experimental
  Gen 1 backend on one KATANA-50 Gen 1. Reports from other amps are useful even when everything works.
- **Other amps.** Each amp plugs in as an `AmpAdapter` ([`src/core/adapter.ts`](src/core/adapter.ts)): an id, a
  display name and a `register(server, env)` that adds the amp's own tools. Existing adapters are in
  [`src/adapters/`](src/adapters); the plan for more amps is in
  [#14](https://github.com/dogakocak/ampwright/issues/14).
- **Tone recipes.** The starting points in [`skill/katana-tone/SKILL.md`](skill/katana-tone/SKILL.md) can always
  get better: new styles, better values, clearer explanations.
- **Skill evals.** [`skill/katana-tone/evals/`](skill/katana-tone/evals) holds test cases for the skill (a prompt
  plus graders). New cases for tricky requests are welcome.
- **Other agents.** If you use the server with an MCP client other than Claude Code, Codex CLI or Gemini CLI, a
  short setup note for the README helps the next person.
- **macOS.** BOSS TONE STUDIO also exists for macOS; the server is Windows-only today (launcher, debug-port policy).

Issues labelled [`good first issue`](https://github.com/dogakocak/ampwright/labels/good%20first%20issue) are
a good place to start.

## Setup

You need Windows and Node.js 24+. BOSS TONE STUDIO for KATANA Gen 3 is optional: without it you can still build
and run most of the tests.

```powershell
npm install
npm run build
npm test
```

| Command | What it covers | Needs |
| --- | --- | --- |
| `npm test` | All unit tests. | Nothing. The Gen 3 page agent, catalog, tools and librarian tests also need BOSS TONE STUDIO installed (see below); without it they are skipped. |
| `npm run test:gen1` | Gen 1 protocol, safety gates and tone recipes over a mocked MIDI port, and backend selection. | Nothing |
| `npm run test:audio-analysis` | Songsterr source checks, WAV decoding and the analysis archive. | Nothing |
| `npm run test:e2e` | Live round trip: moves `amp.volume` of the current patch by one step and sets it back, then creates, exports, imports and deletes a temporary liveset. | BOSS TONE STUDIO running, amp connected |

**Skipped tests are expected** when BOSS TONE STUDIO is not installed, and `npm test` always skips the e2e tests.
For the full unit suite, install the app and **start it at least once**, so its UI bundle is extracted to
`%LOCALAPPDATA%\Roland\BOSS TONE STUDIO for KATANA Gen 3\html\`; the tests load those scripts into a sandbox, so no
amp is needed.

`npm run test:e2e` has one more opt-in: setting `KATANA_E2E_WRITE_SLOT` (e.g. `A1`) **overwrites that stored patch
on the amp**, then restores it from a temporary liveset backup. Leave it unset unless you mean it.

Never copy Roland's files into the repository; tests always read them from the local installation.

## Pull requests

- Keep a PR to one change, and say in the description how you tested it (unit tests, on a real amp, which CLI).
- Run `npm run build` and `npm test` before opening it.
- Commit messages: short, in English, imperative (`Add chorus rate to the catalog`).
- README images are generated: change `assets/src/build.py` and run `python assets/src/build.py` (Pillow +
  Microsoft Edge) rather than editing the PNGs.

### Review and merge

- `main` only changes through pull requests, and the **CI** check (build and tests on Windows) must pass before a
  merge. Force pushes and deleting `main` are blocked.
- Reviewers are requested automatically from [`.github/CODEOWNERS`](.github/CODEOWNERS): changes to the KATANA
  Gen 1 backend or audio analysis also go to @ac0z, who has the Gen 1 hardware.
- Open review threads must be resolved before merging.
- PRs are **squash-merged**, so `main` gets one commit per PR. The PR title becomes that commit's message: keep it
  short, English and imperative.

By contributing you agree that your contribution is licensed under the [MIT License](LICENSE).
