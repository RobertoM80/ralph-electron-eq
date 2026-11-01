import { DEFAULT_PRESETS } from "../audio/presets";

export const DEFAULT_PRESET_LABELS = DEFAULT_PRESETS.map((preset) => preset.name);

export function formatFrequencyLabel(frequency: number): string {
  if (frequency >= 1000) {
    const value = frequency / 1000;
    return `${value}kHz`;
  }
  return `${frequency}Hz`;
}

export function renderEqSliders(frequencies: number[]): string {
  return frequencies
    .map((frequency, index) => {
      const label = formatFrequencyLabel(frequency);
      return `
        <div class="eq-band" style="--band-index: ${index};">
          <span class="eq-band__label">${label}</span>
          <div class="eq-band__track">
            <input
              class="eq-band__slider"
              type="range"
              min="-12"
              max="12"
              step="any"
              value="0"
              data-band="${index}"
              aria-label="${label} gain"
            />
          </div>
          <span class="eq-band__value">0 dB</span>
        </div>
      `;
    })
    .join("");
}

export function renderPresetButtons(presets: string[]): string {
  return presets
    .map(
      (preset) =>
        `<button class="preset-button" type="button" data-preset="${preset}">${preset}</button>`
    )
    .join("");
}

export function renderAppLayout(options: { frequencies: number[]; presets: string[] }): string {
  const sliders = renderEqSliders(options.frequencies);
  const presets = renderPresetButtons(options.presets);

  return `
    <style>
      :root {
        color-scheme: dark;
        --ink: #e5eff3;
        --muted: #a1b3bf;
        --panel: rgba(18, 29, 40, 0.72);
        --panel-strong: rgba(7, 16, 25, 0.64);
        --accent: #ff8a3d;
        --accent-2: #2dd4bf;
        --line: rgba(195, 224, 240, 0.13);
        --track: #243241;
      }

      * { box-sizing: border-box; }

      body {
        margin: 0;
        font-family: "Avenir Next", "Futura", "Trebuchet MS", sans-serif;
        font-size: 12px;
        color: var(--ink);
        background:
          radial-gradient(ellipse at 10% 0%, rgba(45, 212, 191, 0.12), transparent 55%),
          radial-gradient(ellipse at 100% 70%, rgba(78, 112, 160, 0.16), transparent 60%),
          #080f18;
        background-attachment: fixed;
      }

      #app { min-height: 100vh; }
      .app { padding: 20px; }
      .app__shell { max-width: 1400px; margin: 0 auto; }
      .app__header {
        display: flex;
        align-items: center;
        gap: 20px;
        flex-wrap: wrap;
        margin-bottom: 18px;
        padding: 0 4px;
      }
      .app__header > div { flex: 1; }
      .app__title { margin: 0 0 4px; font-size: 22px; letter-spacing: 0.6px; }
      .app__subtitle { margin: 0; color: var(--muted); }
      .app__badge {
        padding: 5px 8px;
        border: 1px solid var(--line);
        border-radius: 4px;
        background: rgba(45, 212, 191, 0.07);
        color: var(--accent-2);
        font-size: 9px;
        text-transform: uppercase;
        letter-spacing: 1.5px;
      }
      .band-mode { display: flex; align-items: center; gap: 8px; color: var(--muted); }
      button, input, select { font: inherit; color: var(--ink); }
      button, select, input[type="text"] {
        height: 24px;
        min-width: 0;
        padding: 0 8px;
        border: 1px solid var(--line);
        border-radius: 4px;
        background: rgba(126, 162, 184, 0.08);
      }
      select { background-color: #172633; }
      button { cursor: pointer; white-space: nowrap; }
      button:hover { background: rgba(126, 162, 184, 0.18); border-color: rgba(195, 224, 240, 0.3); }
      button[data-variant="primary"] {
        background: rgba(45, 212, 191, 0.18);
        border-color: rgba(45, 212, 191, 0.4);
        color: #b9fff0;
      }
      button[data-variant="ghost"] { color: var(--accent-2); }
      :is(button, select, input):focus-visible {
        outline: 2px solid var(--accent-2);
        outline-offset: 3px;
      }
      .app__grid {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 268px;
        gap: 16px;
        align-items: start;
      }
      .panel {
        min-width: 0;
        padding: 16px;
        border: 1px solid var(--line);
        border-radius: 12px;
        background: linear-gradient(145deg, rgba(73, 102, 123, 0.12), transparent 65%), var(--panel);
        backdrop-filter: blur(18px);
        box-shadow: inset 0 1px rgba(224, 243, 255, 0.05), 0 16px 40px rgba(0, 0, 0, 0.3);
      }
      .panel__title { margin: 0 0 5px; font-size: 14px; letter-spacing: 0.4px; }
      .panel__subtitle { margin: 0 0 14px; color: var(--muted); font-size: 11px; line-height: 1.5; }
      .response-card, .advanced-card {
        margin-bottom: 12px;
        padding: 10px;
        border: 1px solid var(--line);
        border-radius: 8px;
        background: var(--panel-strong);
        box-shadow: inset 0 1px 8px rgba(0, 0, 0, 0.18);
      }
      .response-header { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 8px; }
      .response-title, .advanced-title { margin: 0; font-size: 11px; font-weight: 500; letter-spacing: 0.5px; }
      .response-graph, .visualizer {
        overflow: hidden;
        border: 1px solid var(--line);
        border-radius: 5px;
        background: rgba(4, 12, 20, 0.65);
      }
      .response-graph canvas { display: block; width: 100%; height: 96px; }
      .master-row { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: 14px; margin-top: 10px; }
      .master-control, .advanced-control { display: flex; flex-direction: column; gap: 8px; color: var(--muted); font-size: 11px; }
      .master-value, .advanced-value, .eq-band__value, .meter-value {
        font-family: "Cascadia Code", "Consolas", monospace;
        font-size: 10px;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      .advanced-title { margin-bottom: 10px; }
      .advanced-grid { display: grid; grid-template-columns: 0.9fr 1.3fr 1.3fr 0.7fr; gap: 12px; }
      .advanced-grid > * { min-width: 0; }
      .filter-row { display: flex; flex-direction: column; gap: 8px; }
      .filter-header { display: flex; align-items: center; justify-content: space-between; gap: 4px; }
      .filter-title { color: var(--muted); font-size: 10px; white-space: nowrap; }
      .master-slider, .advanced-grid input[type="range"] {
        width: 100%;
        height: 4px;
        margin: 3px 0;
        appearance: none;
        border-radius: 2px;
        background: var(--track);
      }
      .master-slider { background: linear-gradient(90deg, var(--accent-2) var(--value, 80%), var(--track) var(--value, 80%)); }
      .master-slider::-webkit-slider-thumb, .advanced-grid input[type="range"]::-webkit-slider-thumb {
        appearance: none;
        width: 8px;
        height: 12px;
        border: 1px solid #b7d2dd;
        border-radius: 2px;
        background: #d7e6ed;
      }
      .master-slider::-moz-range-thumb, .advanced-grid input[type="range"]::-moz-range-thumb {
        width: 8px;
        height: 12px;
        border: 1px solid #b7d2dd;
        border-radius: 2px;
        background: #d7e6ed;
      }
      .eq-grid {
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: minmax(52px, 1fr);
        gap: 6px;
        align-items: end;
        overflow-x: auto;
        padding: 6px 4px 12px;
        scrollbar-color: #3c5969 transparent;
        scrollbar-width: thin;
      }
      .eq-band {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
        padding: 8px 2px;
        border: 1px solid var(--line);
        border-radius: 5px;
        background: rgba(122, 166, 190, 0.04);
      }
      .eq-band__label { color: var(--muted); font-size: 10px; white-space: nowrap; }
      .eq-band__track {
        position: relative;
        width: 24px;
        height: 140px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .eq-band__slider {
        position: absolute;
        flex: none;
        width: 140px;
        height: 4px;
        margin: 0;
        appearance: none;
        border-radius: 2px;
        background: linear-gradient(90deg, var(--accent-2) var(--value, 50%), var(--track) var(--value, 50%));
        transform: rotate(-90deg);
      }
      /* Rotation turns the native 8x18 thumb into the visible 18x8 handle. */
      .eq-band__slider::-webkit-slider-thumb {
        appearance: none;
        width: 8px;
        height: 18px;
        border: 1px solid #a9c5d2;
        border-radius: 2px;
        background: #d7e6ed;
        box-shadow: 2px 0 5px rgba(0, 0, 0, 0.5);
      }
      .eq-band__slider::-moz-range-thumb {
        width: 8px;
        height: 18px;
        border: 1px solid #a9c5d2;
        border-radius: 2px;
        background: #d7e6ed;
      }
      .eq-band__slider:focus-visible { outline-offset: 5px; }
      .eq-band__value { color: var(--ink); }
      .preset-manager {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr) auto auto;
        align-items: end;
        gap: 8px;
        margin-top: 4px;
      }
      .preset-manager label, .io-grid label { display: flex; flex-direction: column; gap: 6px; color: var(--muted); font-size: 11px; }
      .preset-row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
      .preset-button { font-size: 11px; }
      #preset-save-note { margin: 8px 0 0; color: var(--muted); font-size: 10px; }
      .io-grid { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: end; gap: 8px; }
      #start-audio { grid-column: 1 / -1; }
      .status-row { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; margin-top: 12px; font-size: 10px; line-height: 1.5; }
      .status-pill { padding: 3px 6px; border-radius: 3px; background: rgba(45, 212, 191, 0.1); color: var(--accent-2); font-size: 10px; }
      .status-pill--muted { background: rgba(148, 163, 184, 0.08); color: var(--muted); }
      .meter-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 16px; }
      .meter { display: grid; justify-items: center; gap: 6px; padding: 10px 6px; border: 1px solid var(--line); border-radius: 6px; background: var(--panel-strong); }
      .meter-label { color: var(--muted); font-size: 10px; }
      .meter-track { position: relative; height: 96px; width: 10px; overflow: hidden; border-radius: 2px; background: var(--track); }
      .meter-fill {
        position: absolute;
        bottom: 0;
        left: 0;
        width: 100%;
        height: 0%;
        background: linear-gradient(0deg, #2dd4bf, #c6d775 70%, #ff8a3d);
        transition: height 0.1s ease;
      }
      .meter-value { color: var(--ink); }
      .visualizer { margin-top: 12px; }
      .visualizer canvas { display: block; width: 100%; height: 140px; }
      .toggle { display: inline-flex; align-items: center; gap: 6px; position: relative; cursor: pointer; color: var(--muted); font-size: 10px; white-space: nowrap; }
      .toggle input { position: absolute; opacity: 0; width: 1px; height: 1px; }
      .toggle__track { position: relative; flex: none; width: 28px; height: 16px; border: 1px solid var(--line); border-radius: 8px; background: var(--track); }
      .toggle__track::after { content: ""; position: absolute; top: 3px; left: 3px; width: 8px; height: 8px; border-radius: 50%; background: #d7e6ed; transition: transform 0.15s ease; }
      .toggle input:checked + .toggle__track { background: rgba(45, 212, 191, 0.4); border-color: rgba(45, 212, 191, 0.6); }
      .toggle input:checked + .toggle__track::after { transform: translateX(12px); }
      .toggle input:focus-visible + .toggle__track { outline: 2px solid var(--accent-2); outline-offset: 3px; }
      :is(input, button, select):disabled { opacity: 0.5; cursor: not-allowed; }

      @media (max-width: 860px) {
        .app__grid { grid-template-columns: minmax(0, 1fr); }
        .app { padding: 16px; }
        .app__badge { display: none; }
      }
      @media (max-width: 600px) {
        .advanced-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .preset-manager { grid-template-columns: minmax(0, 1fr) auto; }
        .master-row { gap: 8px; }
      }
      @media (prefers-reduced-motion: reduce) {
        *, *::after { transition: none !important; }
      }
    </style>
    <main class="app">
      <div class="app__shell">
        <header class="app__header">
          <div>
            <h1 class="app__title">Ralph EQ Studio</h1>
            <p class="app__subtitle">Shape the mix with a live equalizer.</p>
          </div>
          <label class="band-mode" for="band-count">
            EQ bands
            <select id="band-count">
              <option value="10"${options.frequencies.length === 10 ? " selected" : ""}>10 bands</option>
              <option value="30"${options.frequencies.length === 30 ? " selected" : ""}>30 bands</option>
            </select>
          </label>
          <span class="app__badge">Studio Prototype</span>
        </header>
        <section class="app__grid">
          <section class="panel">
            <h2 class="panel__title">Equalizer Bands</h2>
            <p class="panel__subtitle">Dial in boosts and cuts. Scroll the strip or Tab through the bands.</p>
            <p id="band-mode-error" role="alert" hidden></p>
            <div class="response-card">
              <div class="response-header">
                <h3 class="response-title">Frequency Response</h3>
                <span id="bypass-status" class="status-pill status-pill--muted">EQ Active</span>
              </div>
              <div class="response-graph">
                <canvas id="freq-response" width="760" height="160"></canvas>
              </div>
              <div class="master-row">
                <label class="master-control">
                  Master volume
                  <input
                    id="master-volume"
                    class="master-slider"
                    type="range"
                    min="-24"
                    max="6"
                    step="1"
                    value="0"
                    aria-label="Master volume"
                  />
                </label>
                <label class="toggle">
                  <input id="bypass-toggle" type="checkbox" />
                  <span class="toggle__track" aria-hidden="true"></span>
                  <span class="toggle__label">Bypass EQ</span>
                </label>
                <span id="master-value" class="master-value">0 dB</span>
              </div>
            </div>
            <div class="advanced-card">
              <h3 class="advanced-title">Advanced Controls</h3>
              <div class="advanced-grid">
                <label class="advanced-control">
                  Parametric Q
                  <input
                    id="q-factor"
                    type="range"
                    min="0.3"
                    max="5"
                    step="0.1"
                    value="1"
                  />
                  <span id="q-value" class="advanced-value">1.0</span>
                </label>
                <div class="filter-row">
                  <div class="filter-header">
                    <span class="filter-title">Low-cut</span>
                    <label class="toggle">
                      <input id="low-cut-toggle" type="checkbox" aria-label="Low-cut enabled" />
                      <span class="toggle__track" aria-hidden="true"></span>
                      <span class="toggle__label">Enable</span>
                    </label>
                  </div>
                  <input
                    id="low-cut-frequency" aria-label="Low-cut frequency"
                    type="range"
                    min="20"
                    max="200"
                    step="5"
                    value="80"
                  />
                  <span id="low-cut-value" class="advanced-value">80 Hz</span>
                </div>
                <div class="filter-row">
                  <div class="filter-header">
                    <span class="filter-title">High-cut</span>
                    <label class="toggle">
                      <input id="high-cut-toggle" type="checkbox" aria-label="High-cut enabled" />
                      <span class="toggle__track" aria-hidden="true"></span>
                      <span class="toggle__label">Enable</span>
                    </label>
                  </div>
                  <input
                    id="high-cut-frequency" aria-label="High-cut frequency"
                    type="range"
                    min="2000"
                    max="20000"
                    step="250"
                    value="16000"
                  />
                  <span id="high-cut-value" class="advanced-value">16 kHz</span>
                </div>
                <div class="advanced-control">
                  <span>Stereo / Mono</span>
                  <label class="toggle">
                    <input id="mono-toggle" type="checkbox" />
                    <span class="toggle__track" aria-hidden="true"></span>
                    <span class="toggle__label">Mono</span>
                  </label>
                </div>
              </div>
            </div>
            <div id="eq-bands" class="eq-grid" role="group" aria-label="Equalizer bands">${sliders}</div>
            <div class="preset-manager" aria-label="Preset manager">
              <label>
                Preset name
                <input id="preset-name" type="text" placeholder="Name" />
              </label>
              <button id="save-preset" type="button" data-variant="primary" aria-describedby="preset-save-note">Save</button>
              <label>
                Load preset
                <select id="preset-select"></select>
              </label>
              <button id="load-preset" type="button">Load</button>
              <button id="reset-flat" type="button" data-variant="ghost">Reset Flat</button>
            </div>
            <p id="preset-save-note" role="status"${options.frequencies.length === 30 ? "" : " hidden"}>Presets save 10 values; fine detail from 30 bands is reduced.</p>
            <div class="preset-row" aria-label="Preset buttons">${presets}</div>
          </section>
          <section class="panel">
            <h2 class="panel__title">Input + Monitor</h2>
            <p class="panel__subtitle">Choose an input, then start the audio engine.</p>
            <div class="io-grid">
              <label>
                Input source
                <select id="audio-input"></select>
              </label>
              <button id="refresh-inputs" type="button">Refresh Inputs</button>
              <button id="start-audio" type="button" data-variant="primary">Start Audio Engine</button>
            </div>
            <div class="status-row">
              <span id="audio-status" class="status-pill">Audio engine idle.</span>
              <span id="audio-output" style="color: var(--muted);">Output: Default system device</span>
            </div>
            <div class="meter-grid">
              <div class="meter">
                <div class="meter-label">Input meter</div>
                <div class="meter-track">
                  <div id="input-meter" class="meter-fill"></div>
                </div>
                <div id="input-meter-value" class="meter-value">-inf dB</div>
              </div>
              <div class="meter">
                <div class="meter-label">Output meter</div>
                <div class="meter-track">
                  <div id="output-meter" class="meter-fill"></div>
                </div>
                <div id="output-meter-value" class="meter-value">-inf dB</div>
              </div>
            </div>
            <div class="visualizer">
              <canvas id="audio-visualizer" width="840" height="180"></canvas>
            </div>
          </section>
        </section>
      </div>
    </main>
  `;
}
