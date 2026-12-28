import { DEFAULT_PRESETS } from "../audio/presets";

export const DEFAULT_PRESET_LABELS = DEFAULT_PRESETS.map((preset) => preset.name);

export function formatFrequencyLabel(frequency: number): string {
  return frequency >= 1000 ? `${Number((frequency / 1000).toFixed(2))}kHz` : `${frequency}Hz`;
}

export function renderEqSliders(frequencies: number[]): string {
  return frequencies
    .map((frequency, index) => {
      const label = formatFrequencyLabel(frequency);
      return `
        <div class="eq-band">
          <span class="eq-band__value">0.0</span>
          <input
            class="eq-band__slider"
            type="range"
            min="-12"
            max="12"
            step="0.1"
            value="0"
            data-band="${index}"
            aria-label="${label} gain"
          />
          <span class="eq-band__label" aria-hidden="true">${label.replace("Hz", "")}</span>
        </div>
      `;
    })
    .join("");
}

export function renderPresetButtons(presets: string[]): string {
  return presets
    .map(
      (preset) =>
        `<button class="preset-button" type="button" data-preset="${preset}" aria-pressed="false">${preset}</button>`
    )
    .join("");
}

const renderMeter = (id: string, label: string) => `
  <div class="meter" aria-hidden="true">
    <div class="meter__body">
      <div class="meter__bar" id="${id}-meter-l"></div>
      <div class="meter__bar" id="${id}-meter-r"></div>
      <div class="meter__scale">
        <span>0</span><span>-12</span><span>-24</span><span>-36</span><span>-48</span><span>-60</span>
      </div>
    </div>
    <span>${label}</span>
  </div>
`;

const STYLES = `
  :root {
    color-scheme: dark;
    --chassis: #c9cbcc;
    --chassis-edge: #8b8e90;
    --chassis-ink: #26282a;
    --panel: #2b2d2e;
    --panel-line: #55585a;
    --panel-ink: #e2e4e5;
    --display: #0a0c10;
    --display-ink: #a4abb3;
    --accent: #ffb400;
    --focus: #0067c0;
  }

  * {
    box-sizing: border-box;
  }

  [hidden] {
    display: none !important;
  }

  body {
    margin: 0;
    background: var(--panel);
    color: var(--panel-ink);
    font: 13px/1.3 "Segoe UI", system-ui, sans-serif;
    font-variant-numeric: tabular-nums;
    user-select: none;
  }

  .app {
    height: 100vh;
    min-width: 920px;
    min-height: 480px;
    display: grid;
    grid-template-rows: 50px minmax(120px, 2fr) auto minmax(200px, 3fr) auto;
  }

  .bar {
    display: flex;
    align-items: center;
    gap: 20px;
    padding: 8px 14px;
  }

  .group {
    display: flex;
    align-items: center;
    gap: 8px;
    white-space: nowrap;
  }

  .push-right {
    margin-left: auto;
  }

  .wordmark {
    margin: 0;
    font-size: 17px;
    font-weight: 800;
    letter-spacing: 1px;
  }

  .status {
    flex: 1;
    min-width: 0;
    margin: 0;
  }

  .status--error {
    color: #ffb3a8;
  }

  button,
  select,
  input[type="text"] {
    height: 28px;
    padding: 0 10px;
    border: 1px solid #6d7173;
    border-radius: 3px;
    background: #3d4042;
    color: #fff;
    font: inherit;
  }

  button {
    cursor: pointer;
  }

  button:hover:not(:disabled) {
    background: #505456;
  }

  button:disabled {
    cursor: default;
    opacity: 0.6;
  }

  .start {
    min-width: 96px;
    border-color: var(--accent);
    background: var(--accent);
    color: #1b1300;
    font-weight: 600;
  }

  .start:hover:not(:disabled) {
    background: #ffc53d;
  }

  .start[data-running="true"] {
    background: transparent;
    color: var(--accent);
  }

  #audio-input {
    width: 190px;
  }

  #preset-select {
    width: 140px;
  }

  #preset-name {
    width: 130px;
    user-select: text;
  }

  :focus-visible {
    outline: 2px solid #6cc1ff;
    outline-offset: 2px;
  }

  .toggle {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    white-space: nowrap;
    cursor: pointer;
  }

  .toggle input {
    appearance: none;
    width: 14px;
    height: 14px;
    margin: 0;
    border: 2px solid #8d9294;
    border-radius: 50%;
    background: #141617;
    cursor: pointer;
  }

  .toggle input:checked {
    border-color: #d8ffd8;
    background: #21d321;
  }

  .display {
    display: grid;
    grid-template-columns: auto 1fr auto;
    min-height: 0;
    background: var(--display);
    color: var(--display-ink);
  }

  .response {
    position: relative;
    min-width: 0;
  }

  .response canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  .meter {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 10px 12px 6px;
    font-size: 11px;
  }

  .meter__body {
    flex: 1;
    min-height: 0;
    display: flex;
    gap: 3px;
  }

  .meter__bar {
    position: relative;
    width: 9px;
    background: #1c2025;
  }

  .meter__bar::after {
    content: "";
    position: absolute;
    inset: 0;
    background: linear-gradient(0deg, #1fbf4a 0 70%, #e8c62a 80% 90%, #f0402c 95%);
    clip-path: inset(calc(100% - var(--level, 0%)) 0 0 0);
  }

  .meter__scale {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    margin-left: 3px;
    line-height: 1;
    text-align: right;
  }

  .bar--presets {
    gap: 6px;
    background: var(--chassis);
    color: var(--chassis-ink);
  }

  .bar--presets :focus-visible,
  .eq-grid :focus-visible {
    outline-color: var(--focus);
  }

  .bar--presets .group {
    margin-left: 10px;
  }

  .bar--presets .push-right {
    margin-left: auto;
  }

  .preset-button[aria-pressed="true"] {
    border-color: #1b1300;
    background: var(--accent);
    color: #1b1300;
  }

  .eq-grid {
    display: flex;
    min-height: 0;
    padding: 4px 10px 8px;
    border-bottom: 1px solid var(--chassis-edge);
    background: linear-gradient(#c9cbcc, #e6e8e9);
    color: var(--chassis-ink);
  }

  .eq-band {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    font-size: 11px;
    white-space: nowrap;
  }

  .eq-band__slider {
    appearance: none;
    flex: 1;
    min-height: 0;
    width: 22px;
    margin: 0;
    writing-mode: vertical-lr;
    direction: rtl;
    cursor: pointer;
    /* the slot, and a tick at 0 dB */
    background:
      linear-gradient(#17191a, #17191a) center / 3px 100% no-repeat,
      linear-gradient(#777b7d, #777b7d) center / 100% 1px no-repeat;
  }

  .eq-band__slider::-webkit-slider-thumb {
    appearance: none;
    width: 22px;
    height: 30px;
    border: 1px solid #111;
    border-radius: 2px;
    background: linear-gradient(
      #333,
      #8a8d8f calc(50% - 2px),
      var(--accent) calc(50% - 1px) calc(50% + 1px),
      #8a8d8f calc(50% + 2px),
      #333
    );
  }

  .eq-band__slider:disabled {
    cursor: default;
  }

  .eq-band__slider:disabled::-webkit-slider-thumb {
    background: #8a8d8f;
  }

  .bar--controls {
    justify-content: space-between;
  }

  .bar--controls input[type="range"] {
    width: 84px;
    margin: 0;
    accent-color: var(--accent);
  }

  .readout {
    min-width: 48px;
    color: var(--accent);
    text-align: right;
  }

  .readout--short {
    min-width: 22px;
  }
`;

export function renderAppLayout(options: { frequencies: number[]; presets: string[] }): string {
  return `
    <style>${STYLES}</style>
    <main class="app">
      <header class="bar">
        <h1 class="wordmark">RALPH</h1>
        <button id="start-audio" class="start" type="button">Start audio</button>
        <div class="group">
          <label for="audio-input">Input</label>
          <select id="audio-input"></select>
          <button id="refresh-inputs" type="button">Refresh</button>
        </div>
        <p id="audio-status" class="status" role="status"></p>
        <label class="toggle"><input id="bypass-toggle" type="checkbox" />Bypass EQ</label>
      </header>

      <section class="display" aria-label="Levels and frequency response">
        ${renderMeter("input", "Input")}
        <div class="response">
          <canvas id="freq-response" role="img" aria-label="Frequency response curve"></canvas>
        </div>
        ${renderMeter("output", "Output")}
      </section>

      <section class="bar bar--presets" aria-label="Presets">
        ${renderPresetButtons(options.presets)}
        <select id="preset-select" aria-label="Saved presets" hidden></select>
        <button id="delete-preset" type="button" hidden>Delete preset</button>
        <form id="preset-form" class="group push-right">
          <label for="preset-name">Preset name</label>
          <input id="preset-name" type="text" maxlength="40" required />
          <button id="save-preset" type="submit">Save preset</button>
        </form>
      </section>

      <section class="eq-grid" aria-label="Equalizer bands">
        ${renderEqSliders(options.frequencies)}
      </section>

      <footer class="bar bar--controls">
        <div class="group">
          <label for="q-factor">Q</label>
          <input id="q-factor" type="range" min="0.3" max="5" step="0.1" />
          <span id="q-value" class="readout readout--short"></span>
        </div>
        <div class="group">
          <label class="toggle"><input id="low-cut-toggle" type="checkbox" />Low cut</label>
          <input id="low-cut-frequency" type="range" min="20" max="400" step="5" aria-label="Low cut frequency" />
          <span id="low-cut-value" class="readout"></span>
        </div>
        <div class="group">
          <label class="toggle"><input id="high-cut-toggle" type="checkbox" />High cut</label>
          <input id="high-cut-frequency" type="range" min="2000" max="20000" step="100" aria-label="High cut frequency" />
          <span id="high-cut-value" class="readout"></span>
        </div>
        <label class="toggle"><input id="mono-toggle" type="checkbox" />Mono</label>
        <div class="group">
          <label for="master-volume">Volume</label>
          <input id="master-volume" type="range" min="-24" max="6" step="0.1" aria-label="Master volume" />
          <span id="master-value" class="readout"></span>
        </div>
      </footer>
    </main>
  `;
}
