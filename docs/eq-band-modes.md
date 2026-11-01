# EQ band modes

Choose **EQ bands → 10 bands / 30 bands** in the header. The original ten centres
remain 32, 64, 125, 250, 500, 1000, 2000, 4000, 8000 and 16000 Hz. Thirty-band mode
uses the approved centres from 25 Hz to 20 kHz. Scroll the fader strip horizontally
or Tab through its controls at smaller window sizes. Arrow keys change gain by 1 dB;
interpolated values retain fractional dB precision.

Switching samples the current edits at the new frequencies, interpolating gain in dB
on a log-frequency axis and holding the nearest endpoint outside the source range.
A 30 → 10 → 30 round trip loses fine detail. Different filter counts can produce
different acoustic responses even with a similar gain curve.

Built-in and saved presets retain ten values. Loading them in thirty-band mode uses
the same interpolation. Saving in thirty-band mode samples the current curve at the
original ten centres; a visible message beside Save explains the reduction in detail.
Existing preset definitions are left intact unless the user explicitly saves over one.

Settings persist the selected `bandCount` and active gains separately from preset
definitions. Legacy settings without a mode, and unsupported mode values, open in
ten-band mode. Startup waits for stored settings before enabling editing or saving.
If loading fails, stored data is preserved and the UI reports the failure; restart
to retry restoration. Save failures leave the current session active and show a message.

During playback, switching prepares a new graph on the existing audio context and
input stream. It disconnects the old input path and all retired graph nodes before
committing the new mode. Q, cut filters, master volume, stereo/mono and the existing
bypass behavior are retained. Switching is synchronous, so consecutive change events
complete in order. If preparation or routing fails, the candidate is disconnected,
the old graph and UI remain active, and an error invites retrying.

## Verification

Run the existing package scripts through Bun:

```text
bun run typecheck
bun run test --runInBand
bun run lint
bun run build
```

`rendererBandModes.test.ts` imports the application renderer and checks editing,
presets, delayed restoration, restart snapshots, live replacement and failure recovery.
`audioSwitching.test.ts` tracks connections and injects allocation/routing failures.
Preset and layout tests cover numerical interpolation, malformed gains and both counts.

Windows Electron checks for independent QA, using a disposable settings profile:

1. At both 1024×720 and 720×480, use the keyboard to select both modes and reach the first and last
   faders. Check horizontal scrolling and full labels, including 1.25 and 3.15 kHz.
2. Load Rock and a saved ten-value preset in both modes. Edit narrow bands, switch
   down and back up, then save in thirty-band mode and check the visible warning.
3. Restart with thirty-band settings and confirm mode, fractional gains, Q, cuts,
   master, mono/bypass and preset definitions. Repeat with a legacy ten-gain profile.
4. With an available audio input, switch repeatedly during playback, edit the newly
   rendered faders and check that capture is reused. Confirm the audio controls persist.
5. Inject a filter-allocation or routing failure in a development session: the selected
   mode and working audio path must survive, with an error visible and retry succeeding.
6. Check the Glass Console's translucent panel layers, legibility and scrolling in
   both modes at both window sizes. Measure 24px button heights, 140px EQ tracks,
   and visible 18×8px fader handles after rotation. Confirm controls do not overlap.
7. Tab to Bypass EQ, Low-cut, High-cut and Mono. Each displayed toggle track must
   show a focus ring and Space must change its checked state, including after mode
   switching. Confirm exactly one `#app` remains throughout.
8. Save a trimmed preset name, reject blank names, load it and use Reset Flat in
   both modes. Reset must zero every fader and displayed gain while retaining
   master volume, Q, cut filters, mono and bypass. Check that both meter fills
   stay anchored at the bottom and grow upward as levels increase.

Synthetic-input and mock checks do not establish real-device audio quality, absence
of audible switching transients, or packaged-app behavior. CI and independent QA must
run on the exact launcher-assigned candidate revision before integration.
