export const DEFAULT_PRESET_LABELS = ["Flat", "Rock", "Pop", "Jazz", "Vocal", "Bass"];

export function formatFrequencyLabel(frequency: number): string {
  if (frequency >= 1000) {
    const value = frequency / 1000;
    const label = Number.isInteger(value) ? value.toString() : value.toFixed(1);
    return `${label}kHz`;
  }
  return `${frequency}Hz`;
}

export function renderEqSliders(frequencies: number[]): string {
  return frequencies
    .map((frequency, index) => {
      const label = formatFrequencyLabel(frequency);
      return `
        <div class="eq-band">
          <span class="eq-band__label">${label}</span>
          <div class="eq-band__track">
            <input
              class="eq-band__slider"
              type="range"
              min="-12"
              max="12"
              step="1"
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
    .map((preset) => `<button class="preset-button" type="button">${preset}</button>`)
    .join("");
}

export function renderAppLayout(options: { frequencies: number[]; presets: string[] }): string {
  const sliders = renderEqSliders(options.frequencies);
  const presets = renderPresetButtons(options.presets);

  return `
    <style>
      :root {
        color-scheme: light;
        --ink: #182232;
        --muted: #5b6777;
        --panel: #fbf7f1;
        --panel-strong: #f1ece3;
        --accent: #c55a2d;
        --accent-2: #1d6e76;
        --line: #d7d0c6;
        --shadow: 0 18px 40px rgba(24, 34, 50, 0.12);
      }

      * {
        box-sizing: border-box;
      }

      body {
        margin: 0;
        font-family: "Avenir Next", "Futura", "Trebuchet MS", sans-serif;
        color: var(--ink);
        background:
          radial-gradient(circle at top left, rgba(197, 90, 45, 0.12), transparent 60%),
          radial-gradient(circle at 80% 20%, rgba(29, 110, 118, 0.18), transparent 55%),
          linear-gradient(145deg, #f6f2ec 0%, #f1f4f6 100%);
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

      .app__grid {
        display: grid;
        grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
        gap: 24px;
      }

      .panel {
        background: var(--panel);
        border-radius: 18px;
        padding: 24px;
        box-shadow: var(--shadow);
        border: 1px solid rgba(215, 208, 198, 0.6);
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
        grid-template-columns: repeat(auto-fit, minmax(70px, 1fr));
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
        background: linear-gradient(90deg, rgba(197, 90, 45, 0.6), rgba(29, 110, 118, 0.7));
        border-radius: 999px;
        transform: rotate(-90deg);
      }

      .eq-band__slider::-webkit-slider-thumb {
        appearance: none;
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: #ffffff;
        border: 2px solid var(--accent);
        box-shadow: 0 4px 10px rgba(24, 34, 50, 0.18);
      }

      .eq-band__slider::-moz-range-thumb {
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: #ffffff;
        border: 2px solid var(--accent);
        box-shadow: 0 4px 10px rgba(24, 34, 50, 0.18);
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

      .preset-button {
        border: 1px solid var(--line);
        background: #ffffff;
        color: var(--ink);
        padding: 8px 14px;
        border-radius: 999px;
        font-size: 13px;
        cursor: pointer;
        transition: transform 0.2s ease, box-shadow 0.2s ease;
      }

      .preset-button:hover {
        transform: translateY(-1px);
        box-shadow: 0 8px 16px rgba(24, 34, 50, 0.12);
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
        background: rgba(29, 110, 118, 0.1);
        color: var(--accent-2);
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

      @media (max-width: 960px) {
        .app__grid {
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
            <p class="app__subtitle">Shape the mix with a live, ten-band equalizer.</p>
          </div>
          <span class="app__badge">Studio Prototype</span>
        </header>
        <section class="app__grid">
          <section class="panel">
            <h2 class="panel__title">Equalizer Bands</h2>
            <p class="panel__subtitle">Dial in sculpted boosts and cuts across the spectrum.</p>
            <div class="eq-grid">${sliders}</div>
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
            <div class="visualizer">
              <canvas id="audio-visualizer" width="840" height="180"></canvas>
            </div>
          </section>
        </section>
      </div>
    </main>
  `;
}
