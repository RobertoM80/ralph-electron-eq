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
        --ink: #e6edf6;
        --muted: #9aa4b4;
        --panel: #131a23;
        --panel-strong: #1a2431;
        --accent: #ff8a3d;
        --accent-2: #2dd4bf;
        --line: rgba(255, 255, 255, 0.08);
        --track: #243241;
        --shadow: 0 24px 50px rgba(6, 10, 16, 0.6);
      }

      * {
        box-sizing: border-box;
      }

      body {
        margin: 0;
        font-family: "Avenir Next", "Futura", "Trebuchet MS", sans-serif;
        color: var(--ink);
        background:
          radial-gradient(circle at top left, rgba(255, 138, 61, 0.18), transparent 55%),
          radial-gradient(circle at 75% 15%, rgba(45, 212, 191, 0.14), transparent 50%),
          radial-gradient(circle at 20% 80%, rgba(59, 130, 246, 0.12), transparent 45%),
          linear-gradient(160deg, #0a0f16 0%, #101925 55%, #0d121b 100%);
      }

      #app {
        min-height: 100vh;
      }

      .app {
        padding: 32px 24px 48px;
      }

      .app__shell {
        max-width: 1200px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        gap: 28px;
      }

      .app__header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 16px;
        flex-wrap: wrap;
      }

      .app__title {
        margin: 0 0 6px;
        font-size: clamp(26px, 3vw, 38px);
        letter-spacing: 0.6px;
      }

      .app__subtitle {
        margin: 0;
        color: var(--muted);
      }

      .app__badge {
        padding: 8px 14px;
        border-radius: 999px;
        border: 1px solid var(--line);
        background: rgba(251, 247, 241, 0.8);
        font-size: 12px;
        text-transform: uppercase;
        letter-spacing: 1.6px;
        color: var(--accent);
      }

      .band-mode {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 12px;
      }

      .band-mode select {
        height: 24px;
        color: var(--ink);
        background: var(--panel-strong);
        border: 1px solid var(--line);
        border-radius: 4px;
      }

      .band-mode select:focus-visible {
        outline: 2px solid var(--accent-2);
        outline-offset: 2px;
      }

      .app__grid {
        display: grid;
        grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
        gap: 24px;
      }

      .panel {
        min-width: 0;
        background: var(--panel);
        border-radius: 18px;
        padding: 24px;
        box-shadow: var(--shadow);
        border: 1px solid var(--line);
      }

      .panel__title {
        margin: 0 0 10px;
        font-size: 18px;
        letter-spacing: 0.4px;
      }

      .panel__subtitle {
        margin: 0 0 18px;
        color: var(--muted);
        font-size: 14px;
      }

      .eq-grid {
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: minmax(70px, 1fr);
        overflow-x: auto;
        padding: 4px 0 16px;
        gap: 16px;
        align-items: end;
      }

      .eq-band {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
        padding: 12px 8px;
        border-radius: 16px;
        background: var(--panel-strong);
        border: 1px solid var(--line);
        min-height: 260px;
        position: relative;
        animation: rise 0.6s ease both;
        animation-delay: calc(var(--band-index) * 40ms);
      }

      .eq-band__label {
        font-size: 12px;
        text-transform: uppercase;
        letter-spacing: 1.2px;
        color: var(--muted);
      }

      .eq-band__track {
        height: 140px;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .eq-band__slider {
        width: 140px;
        height: 10px;
        appearance: none;
        background:
          linear-gradient(
            90deg,
            rgba(255, 138, 61, 0.95) 0%,
            rgba(45, 212, 191, 0.9) var(--value, 50%),
            var(--track) var(--value, 50%),
            var(--track) 100%
          );
        border-radius: 999px;
        transform: rotate(-90deg);
        box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06);
        transition: background 0.25s ease, box-shadow 0.25s ease;
      }

      .eq-band__slider::-webkit-slider-thumb {
        appearance: none;
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: #f8fafc;
        border: 2px solid var(--accent);
        box-shadow: 0 6px 14px rgba(0, 0, 0, 0.4);
        transition: transform 0.2s ease, box-shadow 0.2s ease;
      }

      .eq-band__slider::-moz-range-thumb {
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: #f8fafc;
        border: 2px solid var(--accent);
        box-shadow: 0 6px 14px rgba(0, 0, 0, 0.4);
        transition: transform 0.2s ease, box-shadow 0.2s ease;
      }

      .eq-band__slider:active::-webkit-slider-thumb,
      .eq-band__slider:focus-visible::-webkit-slider-thumb {
        transform: scale(1.08);
        box-shadow: 0 10px 18px rgba(0, 0, 0, 0.45);
      }

      .eq-band__slider:active::-moz-range-thumb,
      .eq-band__slider:focus-visible::-moz-range-thumb {
        transform: scale(1.08);
        box-shadow: 0 10px 18px rgba(0, 0, 0, 0.45);
      }

      .eq-band__value {
        font-size: 12px;
        color: var(--muted);
      }

      .preset-row {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        margin-top: 18px;
      }

      .preset-manager {
        display: grid;
        grid-template-columns: minmax(0, 1.2fr) auto minmax(0, 1fr) auto auto;
        gap: 10px;
        align-items: center;
        margin-top: 16px;
      }

      .preset-manager label {
        display: flex;
        flex-direction: column;
        gap: 6px;
        font-size: 12px;
        color: var(--muted);
      }

      .preset-manager input,
      .preset-manager select,
      .preset-manager button {
        padding: 10px 12px;
        border-radius: 12px;
        border: 1px solid var(--line);
        font-family: inherit;
        color: var(--ink);
        background: rgba(255, 255, 255, 0.04);
      }

      .preset-manager button {
        cursor: pointer;
        transition: transform 0.2s ease, box-shadow 0.2s ease;
      }

      .preset-manager button:hover {
        transform: translateY(-1px);
        box-shadow: 0 8px 16px rgba(0, 0, 0, 0.35);
      }

      .preset-manager button[data-variant="primary"] {
        background: var(--accent);
        border-color: transparent;
      }

      .preset-manager button[data-variant="ghost"] {
        background: rgba(45, 212, 191, 0.18);
        border-color: rgba(45, 212, 191, 0.4);
        color: #d1fae5;
      }

      .preset-button {
        border: 1px solid var(--line);
        background: rgba(255, 255, 255, 0.04);
        color: var(--ink);
        padding: 8px 14px;
        border-radius: 999px;
        font-size: 13px;
        cursor: pointer;
        transition: transform 0.2s ease, box-shadow 0.2s ease;
      }

      .preset-button:hover {
        transform: translateY(-1px);
        box-shadow: 0 8px 16px rgba(0, 0, 0, 0.35);
      }

      .io-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
      }

      .io-grid label {
        display: flex;
        flex-direction: column;
        gap: 6px;
        font-size: 13px;
        color: var(--muted);
      }

      .io-grid select,
      .io-grid button {
        padding: 10px 12px;
        border-radius: 12px;
        border: 1px solid var(--line);
        font-family: inherit;
      }

      .io-grid button {
        background: var(--accent-2);
        color: #ffffff;
        border: none;
        cursor: pointer;
      }

      .io-grid button[data-variant="primary"] {
        background: var(--accent);
      }

      .status-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        margin-top: 14px;
        font-size: 13px;
      }

      .status-pill {
        padding: 6px 12px;
        border-radius: 999px;
        background: rgba(45, 212, 191, 0.15);
        color: var(--accent-2);
      }

      .status-pill--muted {
        background: rgba(148, 163, 184, 0.14);
        color: var(--muted);
      }

      .visualizer {
        margin-top: 16px;
        background: #0f1a24;
        border-radius: 16px;
        padding: 14px;
        border: 1px solid rgba(255, 255, 255, 0.08);
      }

      .visualizer canvas {
        width: 100%;
        height: 180px;
        display: block;
      }

      .response-card {
        margin-bottom: 20px;
        padding: 18px;
        border-radius: 16px;
        background: rgba(15, 23, 32, 0.6);
        border: 1px solid var(--line);
      }

      .advanced-card {
        margin-bottom: 20px;
        padding: 18px;
        border-radius: 16px;
        background: rgba(19, 26, 35, 0.7);
        border: 1px solid var(--line);
      }

      .advanced-title {
        margin: 0 0 12px;
        font-size: 15px;
        letter-spacing: 0.4px;
      }

      .advanced-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
        gap: 14px;
      }

      .advanced-control {
        display: flex;
        flex-direction: column;
        gap: 8px;
        font-size: 12px;
        color: var(--muted);
      }

      .advanced-control input[type="range"] {
        width: 100%;
        height: 6px;
        appearance: none;
        background: linear-gradient(90deg, rgba(255, 138, 61, 0.8), rgba(45, 212, 191, 0.8));
        border-radius: 999px;
      }

      .advanced-value {
        font-size: 12px;
        color: var(--ink);
      }

      .filter-row {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 12px;
        border-radius: 12px;
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid var(--line);
      }

      .filter-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }

      .filter-title {
        font-size: 12px;
        text-transform: uppercase;
        letter-spacing: 1px;
        color: var(--muted);
      }

      .meter-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
        margin-top: 14px;
      }

      .meter {
        padding: 12px;
        border-radius: 12px;
        border: 1px solid var(--line);
        background: rgba(15, 23, 32, 0.7);
      }

      .meter-label {
        font-size: 12px;
        color: var(--muted);
        margin-bottom: 6px;
      }

      .meter-track {
        position: relative;
        height: 8px;
        border-radius: 999px;
        background: #1f2a38;
        overflow: hidden;
      }

      .meter-fill {
        position: absolute;
        inset: 0;
        width: 0%;
        background: linear-gradient(90deg, #22c55e, #f59e0b, #ef4444);
        transition: width 0.1s ease;
      }

      .meter-value {
        margin-top: 6px;
        font-size: 12px;
        color: var(--ink);
      }

      .response-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 12px;
      }

      .response-title {
        margin: 0;
        font-size: 15px;
        letter-spacing: 0.4px;
      }

      .response-graph {
        background: #0b121a;
        border-radius: 14px;
        padding: 12px;
        border: 1px solid rgba(255, 255, 255, 0.06);
      }

      .response-graph canvas {
        width: 100%;
        height: 160px;
        display: block;
      }

      .master-row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto auto;
        gap: 14px;
        align-items: center;
        margin-top: 16px;
      }

      .master-control {
        display: flex;
        flex-direction: column;
        gap: 8px;
        font-size: 13px;
        color: var(--muted);
      }

      .master-slider {
        width: 100%;
        height: 8px;
        appearance: none;
        background:
          linear-gradient(
            90deg,
            rgba(255, 138, 61, 0.9) 0%,
            rgba(45, 212, 191, 0.9) var(--value, 50%),
            var(--track) var(--value, 50%),
            var(--track) 100%
          );
        border-radius: 999px;
        box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06);
        transition: background 0.25s ease;
      }

      .master-slider::-webkit-slider-thumb {
        appearance: none;
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: #f8fafc;
        border: 2px solid var(--accent-2);
        box-shadow: 0 6px 14px rgba(0, 0, 0, 0.4);
        transition: transform 0.2s ease, box-shadow 0.2s ease;
      }

      .master-slider::-moz-range-thumb {
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: #f8fafc;
        border: 2px solid var(--accent-2);
        box-shadow: 0 6px 14px rgba(0, 0, 0, 0.4);
        transition: transform 0.2s ease, box-shadow 0.2s ease;
      }

      .master-slider:focus-visible::-webkit-slider-thumb,
      .master-slider:active::-webkit-slider-thumb {
        transform: scale(1.08);
      }

      .master-slider:focus-visible::-moz-range-thumb,
      .master-slider:active::-moz-range-thumb {
        transform: scale(1.08);
      }

      .master-value {
        font-size: 13px;
        color: var(--muted);
        white-space: nowrap;
      }

      .toggle {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        font-size: 13px;
        color: var(--muted);
        cursor: pointer;
        position: relative;
      }

      .toggle input {
        position: absolute;
        opacity: 0;
        width: 1px;
        height: 1px;
      }

      .toggle__track {
        position: relative;
        width: 44px;
        height: 24px;
        border-radius: 999px;
        background: var(--track);
        border: 1px solid rgba(255, 255, 255, 0.08);
        transition: background 0.2s ease;
      }

      .toggle__track::after {
        content: "";
        position: absolute;
        top: 3px;
        left: 4px;
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: #f8fafc;
        transition: transform 0.2s ease;
      }

      .toggle input:checked + .toggle__track {
        background: rgba(45, 212, 191, 0.35);
      }

      .toggle input:checked + .toggle__track::after {
        transform: translateX(18px);
      }

      .eq-band__slider:disabled,
      .master-slider:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }

      @keyframes rise {
        from {
          opacity: 0;
          transform: translateY(10px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }

      @media (max-width: 960px) {
        .app__grid {
          grid-template-columns: 1fr;
        }

        .preset-manager {
          grid-template-columns: 1fr;
        }
      }

      @media (max-width: 640px) {
        .app {
          padding: 24px 16px 36px;
        }

        .io-grid {
          grid-template-columns: 1fr;
        }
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
                      <input id="low-cut-toggle" type="checkbox" />
                      <span class="toggle__track" aria-hidden="true"></span>
                      <span class="toggle__label">Enable</span>
                    </label>
                  </div>
                  <input
                    id="low-cut-frequency"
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
                      <input id="high-cut-toggle" type="checkbox" />
                      <span class="toggle__track" aria-hidden="true"></span>
                      <span class="toggle__label">Enable</span>
                    </label>
                  </div>
                  <input
                    id="high-cut-frequency"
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
