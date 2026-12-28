# Ralph EQ

A real-time equalizer for Windows: music files, microphones and everything the computer plays.

[Download the latest version](https://github.com/RobertoM80/ralph-electron-eq/releases/latest).
The installer is not signed yet, so Windows may show a warning before it runs.

## What it does

- 10 or 30 faders, or up to 10 parametric bands you drag on the graph
- Headphone corrections from [AutoEq](https://github.com/jaakkopasanen/AutoEq) (MIT licence),
  downloaded only when that window is opened
- Presets, undo, two versions to compare, automatic level, stereo width and balance
- Closing the window while sound is playing keeps it running in the tray, near the clock
- New versions download by themselves and install when you restart the app

**Computer sound** mutes the default Windows output and plays the equalized sound on the device
chosen in "Listen on", so it needs two outputs (for example speakers and headphones).

## Development

It needs [Bun](https://bun.sh).

- `bun install`, then `bun run dev` to run it
- `bun run typecheck`, `bun run lint` and `bun run test` to check it
- `bun run package` builds the installer into `release/`

## Releasing

1. Raise `version` in `package.json` and merge it to `main`.
2. Push a matching tag, such as `v0.3.0`. GitHub builds the installer and creates a draft release.
3. Add the release notes and publish the draft. Installed copies find it within six hours.
