import { DEFAULT_PRESETS } from "../audio/presets";
import { MAX_BANDS } from "../../shared/eqSettings";

export const DEFAULT_PRESET_LABELS = DEFAULT_PRESETS.map((preset) => preset.name);

export function formatFrequencyLabel(frequency: number): string {
  return frequency >= 1000 ? `${Number((frequency / 1000).toFixed(2))}kHz` : `${frequency}Hz`;
}

export function renderEqSliders(frequencies: number[]): string {
  return frequencies
    .map((frequency, index) => {
      const label = formatFrequencyLabel(frequency);
      return `
        <div class="fader">
          <span class="fader__value">0.0</span>
          <input
            class="fader__slider"
            type="range"
            min="-12"
            max="12"
            step="0.1"
            value="0"
            data-band="${index}"
            aria-label="${label} gain"
          />
          <span class="fader__label" aria-hidden="true">${label.replace("Hz", "")}</span>
        </div>
      `;
    })
    .join("");
}

const BAND_TYPES: Array<[BiquadFilterType, string]> = [
  ["peaking", "Bell"],
  ["lowshelf", "Low shelf"],
  ["highshelf", "High shelf"],
  ["highpass", "Low cut"],
  ["lowpass", "High cut"],
  ["notch", "Notch"]
];

export function renderBandEditors(): string {
  return Array.from({ length: MAX_BANDS }, (_, index) => {
    const name = `Band ${index + 1}`;
    return `
      <fieldset class="band" data-band="${index}" hidden>
        <legend>${name}</legend>
        <select data-field="type" aria-label="${name} shape">
          ${BAND_TYPES.map(([type, label]) => `<option value="${type}">${label}</option>`).join("")}
        </select>
        <label>Hz<input data-field="frequency" type="number" min="20" max="20000" step="1" aria-label="${name} Hz" /></label>
        <label>dB<input data-field="gain" type="number" min="-18" max="18" step="0.1" aria-label="${name} dB" /></label>
        <label>Q<input data-field="q" type="number" min="0.1" max="12" step="0.1" aria-label="${name} Q" /></label>
        <button type="button" data-remove aria-label="Remove ${name.toLowerCase()}">Remove</button>
      </fieldset>
    `;
  }).join("");
}

const renderHandles = () =>
  Array.from(
    { length: MAX_BANDS },
    (_, index) =>
      `<button class="handle" type="button" data-band="${index}" hidden>${index + 1}</button>`
  ).join("");

const renderMeter = (id: string, label: string) => `
  <div class="meter" aria-hidden="true">
    <div class="meter__body">
      <div class="meter__bar" id="${id}-meter-l"></div>
      <div class="meter__bar" id="${id}-meter-r"></div>
    </div>
    <span>${label}</span>
  </div>
`;

const renderKnob = (options: {
  id: string;
  label: string;
  valueId: string;
  range: string;
  toggle?: string;
  name?: string;
}) => `
  <div class="setting" id="${options.id}-setting">
    <div class="setting__head">
      ${
        options.toggle
          ? `<label class="toggle"><input id="${options.toggle}" type="checkbox" />${options.label}</label>`
          : `<label for="${options.id}">${options.label}</label>`
      }
      <span id="${options.valueId}" class="setting__value"></span>
    </div>
    <input id="${options.id}" type="range" ${options.range}
      ${options.name ? `aria-label="${options.name}"` : ""} />
  </div>
`;

const icon = (path: string) =>
  `<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;

export function renderAppLayout(options: { frequencies: number[]; presets: string[] }): string {
  return `
    <main class="app" data-mode="graphic">
      <header class="top">
        <h1>TintEQ</h1>
        <label class="field">Source<select id="audio-input"></select></label>
        <label class="field">Listen on<select id="audio-output"></select></label>
        <button id="start-audio" class="primary" type="button">Start</button>
        <div id="seek" class="seek" hidden>
          <input id="seek-position" type="range" min="0" max="1" step="0.1" value="0" aria-label="Position in the file" />
          <span id="seek-time"></span>
        </div>
        <p id="audio-status" class="status" role="status"></p>
        <input id="audio-file" type="file" accept="audio/*" hidden />
      </header>

      <div class="tools">
        <div class="segmented" role="group" aria-label="Equalizer type">
          <button type="button" data-mode="graphic" data-bands="10">10 bands</button>
          <button type="button" data-mode="graphic" data-bands="30">30 bands</button>
          <button type="button" data-mode="parametric">Parametric</button>
        </div>
        <label class="field">Preset
          <select id="preset-select">
            <option value="">Custom</option>
            <optgroup id="saved-presets" label="Saved" hidden></optgroup>
            <optgroup label="Built in">
              ${options.presets.map((name) => `<option value="${name}">${name}</option>`).join("")}
            </optgroup>
          </select>
        </label>
        <button id="save-open" type="button" popovertarget="preset-form" aria-label="Save preset">Save</button>
        <button id="delete-preset" type="button" aria-label="Delete preset" hidden>Delete</button>
        <button id="headphones-open" type="button">Headphones</button>
        <div class="tools__end">
          <button id="install-update" class="primary" type="button" hidden>Restart to update</button>
          <button id="undo" class="icon" type="button" aria-label="Undo" title="Undo (Ctrl+Z)">${icon('<path d="M7 4 3 8l4 4"/><path d="M3 8h9a5 5 0 0 1 0 10H8"/>')}</button>
          <button id="redo" class="icon" type="button" aria-label="Redo" title="Redo (Ctrl+Y)">${icon('<path d="m13 4 4 4-4 4"/><path d="M17 8H8a5 5 0 0 0 0 10h4"/>')}</button>
          <div class="segmented" role="group" aria-label="Compare two versions">
            <button type="button" data-slot="A" title="First version">A</button>
            <button type="button" data-slot="B" title="Second version">B</button>
          </div>
          <label class="toggle"><input id="bypass-toggle" type="checkbox" />Bypass</label>
        </div>
      </div>

      <form id="preset-form" class="popover" popover>
        <label for="preset-name">Preset name</label>
        <input id="preset-name" type="text" maxlength="40" autocomplete="off" required autofocus />
        <button id="save-preset" class="primary" type="submit">Save preset</button>
      </form>

      <section class="stage" aria-label="Levels and frequency response">
        ${renderMeter("input", "In")}
        <div class="graph" id="graph">
          <canvas id="freq-response" role="img" aria-label="Frequency response curve"></canvas>
          ${renderHandles()}
        </div>
        ${renderMeter("output", "Out")}
      </section>

      <section class="faders" aria-label="Equalizer bands">${renderEqSliders(options.frequencies)}</section>
      <section class="bands" aria-label="Parametric bands">
        ${renderBandEditors()}
        <button id="add-band" type="button">Add band</button>
      </section>

      <footer class="settings">
        ${renderKnob({ id: "low-cut-frequency", label: "Low cut", valueId: "low-cut-value", toggle: "low-cut-toggle", name: "Low cut frequency", range: 'min="20" max="400" step="5"' })}
        ${renderKnob({ id: "high-cut-frequency", label: "High cut", valueId: "high-cut-value", toggle: "high-cut-toggle", name: "High cut frequency", range: 'min="2000" max="20000" step="100"' })}
        ${renderKnob({ id: "width", label: "Width", valueId: "width-value", range: 'min="0" max="2" step="0.05"' })}
        ${renderKnob({ id: "balance", label: "Balance", valueId: "balance-value", range: 'min="-1" max="1" step="0.05"' })}
        <label class="toggle"><input id="mono-toggle" type="checkbox" />Mono</label>
        <label class="toggle" title="Turns the level down as much as the curve boosts it, so it cannot distort">
          <input id="auto-level" type="checkbox" />Auto level<span id="auto-level-value" class="setting__value"></span>
        </label>
        ${renderKnob({ id: "master-volume", label: "Volume", valueId: "master-value", name: "Master volume", range: 'min="-24" max="6" step="0.1"' })}
      </footer>

      <dialog id="headphones" class="dialog" aria-labelledby="headphones-title">
        <div class="dialog__head">
          <h2 id="headphones-title">Headphone correction</h2>
          <button id="headphones-close" type="button">Close</button>
        </div>
        <p id="headphones-current" class="dialog__current">
          <span></span><button id="headphones-remove" type="button">Remove correction</button>
        </p>
        <label for="headphones-search">Your headphones</label>
        <input id="headphones-search" type="text" autocomplete="off" spellcheck="false" placeholder="Sony WH-1000XM4" />
        <p id="headphones-status" class="dialog__status" role="status"></p>
        <ul id="headphones-results"></ul>
        <div class="dialog__foot">
          <span>Measurements from the AutoEq project</span>
          <button id="headphones-file-open" type="button">Open a correction file</button>
          <input id="headphones-file" type="file" accept=".txt" hidden />
        </div>
      </dialog>
    </main>
  `;
}
