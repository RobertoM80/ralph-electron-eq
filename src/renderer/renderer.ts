import {
  DEFAULT_EQ_FREQUENCIES,
  getResponseDb,
  graphFilters,
  setBandGain,
  setFilterBank,
  setHighCut,
  setLowCut,
  solveBandGains
} from "./audio/eq";
import {
  createFilterStages,
  startEngine,
  type AudioEngine,
  type EngineSource,
  type FilterStages
} from "./audio/engine";
import {
  fetchHeadphoneBands,
  fetchHeadphoneIndex,
  parseParametricEq,
  searchHeadphones,
  type HeadphoneProfile
} from "./audio/headphones";
import {
  ensureAudioPermissions,
  listAudioInputs,
  listAudioOutputs,
  sampleMeter,
  sampleSpectrum
} from "./audio/io";
import {
  clampGain,
  createPresetMap,
  DEFAULT_PRESETS,
  normalizeGains,
  resolvePresetGains,
  smoothToOctaves
} from "./audio/presets";
import { createGraph, curveFrequencies, pitchColor } from "./ui/graph";
import { DEFAULT_PRESET_LABELS, formatFrequencyLabel, renderAppLayout } from "./ui/layout";
import type { AppApi } from "../main/preload";
import {
  DEFAULT_EQ_SETTINGS,
  MAX_BANDS,
  type EqSettings,
  type ParametricBand
} from "../shared/eqSettings";

const BAND_COUNT = DEFAULT_EQ_FREQUENCIES.length;
const METER_FLOOR_DB = -60;
const HISTORY_LIMIT = 100;
const RESULTS_LIMIT = 60;
const SYSTEM_SOURCE = "system";
const FILE_SOURCE = "file";
const OPEN_FILE = "open-file";

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const dbToGain = (db: number) => Math.pow(10, db / 20);
const formatSigned = (value: number) => `${value > 0 ? "+" : ""}${value.toFixed(1)}`;
const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${`${Math.floor(seconds % 60)}`.padStart(2, "0")}`;
const isSame = (a: number[], b: number[]) => a.every((gain, index) => gain === b[index]);
const errorMessage = (error: unknown) => (error as Error)?.message ?? `${error}`;

const root = document.getElementById("app");

if (root) {
  root.innerHTML = renderAppLayout({
    frequencies: DEFAULT_EQ_FREQUENCIES,
    presets: DEFAULT_PRESET_LABELS
  });

  const app = root.querySelector<HTMLElement>(".app")!;
  const startButton = byId<HTMLButtonElement>("start-audio");
  const inputSelect = byId<HTMLSelectElement>("audio-input");
  const outputSelect = byId<HTMLSelectElement>("audio-output");
  const status = byId("audio-status");
  const fileInput = byId<HTMLInputElement>("audio-file");
  const seek = byId("seek");
  const seekPosition = byId<HTMLInputElement>("seek-position");
  const graphArea = byId("graph");
  const canvas = byId<HTMLCanvasElement>("freq-response");
  const faders = Array.from(root.querySelectorAll<HTMLInputElement>(".fader__slider"));
  const faderValues = Array.from(root.querySelectorAll<HTMLElement>(".fader__value"));
  const handles = Array.from(root.querySelectorAll<HTMLButtonElement>(".handle"));
  const bandEditors = Array.from(root.querySelectorAll<HTMLFieldSetElement>(".band"));
  const addBandButton = byId<HTMLButtonElement>("add-band");
  const presetSelect = byId<HTMLSelectElement>("preset-select");
  const savedPresets = byId<HTMLOptGroupElement>("saved-presets");
  const presetForm = byId<HTMLFormElement>("preset-form");
  const presetName = byId<HTMLInputElement>("preset-name");
  const savePreset = byId<HTMLButtonElement>("save-preset");
  const deletePreset = byId<HTMLButtonElement>("delete-preset");
  const modeButtons = Array.from(app.querySelectorAll<HTMLButtonElement>("button[data-mode]"));
  const slotButtons = Array.from(app.querySelectorAll<HTMLButtonElement>("button[data-slot]"));
  const undoButton = byId<HTMLButtonElement>("undo");
  const redoButton = byId<HTMLButtonElement>("redo");

  const bridge = (window as Window & { bridge?: AppApi }).bridge;
  const builtinPresets = createPresetMap(DEFAULT_PRESETS, BAND_COUNT);
  const graph = createGraph(canvas);
  // Never rendered: it only computes the response curve, so the graph works before audio starts.
  const preview = createFilterStages(new OfflineAudioContext(1, 1, 48000));

  let settings: EqSettings = { ...DEFAULT_EQ_SETTINGS, gains: normalizeGains([], BAND_COUNT) };
  let history: EqSettings[] = [settings];
  let historyIndex = 0;
  let slot: "A" | "B" = "A";
  let otherSlot: EqSettings | null = null;

  let engine: AudioEngine | null = null;
  let starting = false;
  let currentInput = "";
  let file: { url: string; name: string; position: number } | null = null;

  /** What the graphic filters are set to, so that their sum matches settings.gains. */
  let filterGains: number[] = [];
  let solvedFor: number[] | null = null;
  let curve: number[] = [];
  let shownCurve: number[] = [];
  let correctionCurve: number[] | null = null;
  let frame = 0;

  const showStatus = (message: string, isError = false) => {
    status.textContent = message;
    status.classList.toggle("status--error", isError);
  };

  /** Keep the tray menu in step. */
  let reported = "";
  const reportState = () => {
    const state = { running: Boolean(engine), bypassed: settings.bypassed };
    if (JSON.stringify(state) !== reported) {
      reported = JSON.stringify(state);
      bridge?.setAudioState(state);
    }
  };

  // --- Drawing ---

  const setMeter = (id: string, peak: number) => {
    const db = 20 * Math.log10(Math.max(peak, 1e-6));
    byId(id).style.setProperty("--level", `${clamp((1 - db / METER_FLOOR_DB) * 100, 0, 100)}%`);
  };

  const renderFrame = () => {
    frame = 0;
    // The curve glides to its new shape, so a preset change shows what it changed.
    const still =
      shownCurve.length !== curve.length ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let moving = false;
    shownCurve = curve.map((target, index) => {
      const distance = still ? 0 : target - shownCurve[index];
      moving ||= Math.abs(distance) > 0.05;
      return Math.abs(distance) > 0.05 ? target - distance * 0.7 : target;
    });

    if (engine) {
      setMeter("input-meter-l", sampleMeter(engine.inputMeters[0]).peak);
      setMeter("input-meter-r", sampleMeter(engine.inputMeters[1]).peak);
      setMeter("output-meter-l", sampleMeter(engine.outputMeters[0]).peak);
      setMeter("output-meter-r", sampleMeter(engine.outputMeters[1]).peak);
      if (engine.player && file) {
        file.position = engine.player.currentTime;
        seekPosition.max = `${engine.player.duration || 1}`;
        seekPosition.value = `${file.position}`;
        byId("seek-time").textContent = formatTime(file.position);
      }
    }
    graph.draw({
      curve: shownCurve,
      correction: correctionCurve,
      spectrum: engine && {
        levels: sampleSpectrum(engine.spectrum),
        sampleRate: engine.sampleRate
      }
    });
    if (engine || moving) {
      requestDraw();
    }
  };

  const requestDraw = () => {
    frame ||= window.requestAnimationFrame(renderFrame);
  };

  const placeHandles = () => {
    handles.forEach((handle, index) => {
      const band = settings.bands[index];
      handle.hidden = !band;
      if (band) {
        handle.style.left = `${graph.xOf(band.frequency)}px`;
        handle.style.top = `${graph.yOf(clamp(band.gain, -18, 18))}px`;
        handle.style.setProperty("--pitch", pitchColor(band.frequency));
        handle.setAttribute(
          "aria-label",
          `Band ${index + 1}: ${formatFrequencyLabel(Math.round(band.frequency))}, ${formatSigned(band.gain)} dB. Arrow keys move it, Delete removes it.`
        );
      }
    });
  };

  // --- Settings -> filters and controls ---

  const applyToStages = ({ correction, parametric, graphic }: FilterStages) => {
    const active = !settings.bypassed;
    const isGraphic = active && settings.mode === "graphic";
    const isParametric = active && settings.mode === "parametric";
    setFilterBank(correction, active ? (settings.headphone?.bands ?? []) : []);
    setFilterBank(parametric, isParametric ? settings.bands : []);
    filterGains.forEach((gain, index) => setBandGain(graphic, index, isGraphic ? gain : 0));
    setLowCut(graphic, settings.lowCutHz, active && settings.lowCutEnabled);
    setHighCut(graphic, settings.highCutHz, active && settings.highCutEnabled);
  };

  const autoLevelDb = () =>
    settings.autoLevel && !settings.bypassed ? Math.min(0, -Math.max(...curve)) : 0;

  const applyToEngine = (target: AudioEngine) => {
    applyToStages(target.stages);
    target.level.gain.value = dbToGain(settings.masterDb + autoLevelDb());
    target.field.set(settings.stereoMode === "mono" ? 0 : settings.width, settings.balance);
    target.limiter.setActive(!settings.bypassed);
  };

  const setValue = (control: HTMLInputElement | HTMLSelectElement, value: string | number) => {
    // Leave a number field alone while it is being typed in.
    if (control !== document.activeElement || (control as HTMLInputElement).type !== "number") {
      control.value = `${value}`;
    }
  };

  const renderPresets = () => {
    const saved = Object.keys(settings.customPresets);
    savedPresets.hidden = saved.length === 0;
    savedPresets.replaceChildren(...saved.map((name) => new Option(name, name)));
    presetSelect.value = settings.selectedPreset ?? "";
    deletePreset.hidden = !saved.includes(settings.selectedPreset ?? "");
  };

  const renderControls = () => {
    app.dataset.mode = settings.mode;
    app.dataset.bands = `${settings.bandCount}`;
    app.dataset.bypassed = `${settings.bypassed}`;
    modeButtons.forEach((button) => {
      const { mode, bands } = button.dataset;
      const isOn = mode === settings.mode && (!bands || Number(bands) === settings.bandCount);
      button.setAttribute("aria-pressed", `${isOn}`);
    });
    slotButtons.forEach((button) =>
      button.setAttribute("aria-pressed", `${button.dataset.slot === slot}`)
    );
    undoButton.disabled = historyIndex === 0;
    redoButton.disabled = historyIndex === history.length - 1;
    renderPresets();

    faders.forEach((fader, index) => {
      const gain = settings.gains[index];
      fader.value = `${gain}`;
      fader.disabled = settings.bypassed;
      fader.style.setProperty("--t", `${(gain + 12) / 24}`);
      faderValues[index].textContent = formatSigned(gain);
    });
    bandEditors.forEach((editor, index) => {
      const band = settings.bands[index];
      editor.hidden = !band;
      editor.disabled = settings.bypassed;
      if (band) {
        editor.style.setProperty("--pitch", pitchColor(band.frequency));
        editor.querySelectorAll<HTMLInputElement>("[data-field]").forEach((control) => {
          const value = band[control.dataset.field as keyof ParametricBand];
          setValue(control, typeof value === "number" ? Number(value.toFixed(2)) : value);
        });
      }
    });
    addBandButton.disabled = settings.bypassed || settings.bands.length >= MAX_BANDS;

    byId<HTMLInputElement>("bypass-toggle").checked = settings.bypassed;
    byId<HTMLInputElement>("low-cut-toggle").checked = settings.lowCutEnabled;
    byId<HTMLInputElement>("high-cut-toggle").checked = settings.highCutEnabled;
    byId<HTMLInputElement>("mono-toggle").checked = settings.stereoMode === "mono";
    byId<HTMLInputElement>("auto-level").checked = settings.autoLevel;
    const show = (id: string, value: number, valueId: string, text: string) => {
      byId<HTMLInputElement>(id).value = `${value}`;
      byId(valueId).textContent = text;
    };
    const { lowCutHz, highCutHz, balance } = settings;
    show("low-cut-frequency", lowCutHz, "low-cut-value", formatFrequencyLabel(lowCutHz));
    show("high-cut-frequency", highCutHz, "high-cut-value", formatFrequencyLabel(highCutHz));
    show("width", settings.width, "width-value", `${Math.round(settings.width * 100)}%`);
    show(
      "balance",
      balance,
      "balance-value",
      balance === 0 ? "Centre" : `${balance < 0 ? "L" : "R"} ${Math.round(Math.abs(balance) * 100)}`
    );
    show(
      "master-volume",
      settings.masterDb,
      "master-value",
      `${formatSigned(settings.masterDb)} dB`
    );

    const name = settings.headphone?.name;
    byId("headphones-open").textContent = name ? `Headphones: ${name}` : "Headphones";
    byId("headphones-current").hidden = !name;
    byId("headphones-current").firstElementChild!.textContent = name ?? "";
  };

  /** Push the current settings everywhere. Does not save: only commit() does. */
  const update = (changes: Partial<EqSettings> = {}) => {
    settings = { ...settings, ...changes };
    if (settings.gains !== solvedFor) {
      solvedFor = settings.gains;
      filterGains = solveBandGains(preview.graphic, settings.gains);
    }
    applyToStages(preview);
    const allFilters = [
      ...preview.correction,
      ...preview.parametric,
      ...graphFilters(preview.graphic)
    ];
    curve = getResponseDb(allFilters, curveFrequencies);
    correctionCurve =
      settings.headphone && !settings.bypassed
        ? getResponseDb(preview.correction, curveFrequencies)
        : null;
    const reduction = autoLevelDb();
    byId("auto-level-value").textContent = reduction < -0.05 ? `${reduction.toFixed(1)} dB` : "";
    if (engine) {
      applyToEngine(engine);
    }
    renderControls();
    placeHandles();
    requestDraw();
    reportState();
  };

  const save = () => {
    bridge?.eqSettings
      .set(settings)
      .catch((error) => console.error("Could not save settings.", error));
  };

  /** Keep the result of a finished action: one undo step, written to disk. */
  const commit = (changes: Partial<EqSettings> = {}) => {
    settings = { ...settings, ...changes };
    const previous = history[historyIndex];
    const keys = Object.keys(settings) as Array<keyof EqSettings>;
    if (keys.some((key) => settings[key] !== previous[key])) {
      history = [...history.slice(0, historyIndex + 1), settings].slice(-HISTORY_LIMIT);
      historyIndex = history.length - 1;
    }
    update();
    // update() copies the settings; keep history pointing at the live object.
    history[historyIndex] = settings;
    save();
  };

  const travel = (steps: number) => {
    const target = history[historyIndex + steps];
    if (target) {
      historyIndex += steps;
      update(target);
      history[historyIndex] = settings;
      save();
    }
  };

  // --- Equalizer ---

  /** With 10 bands, the faders that are not shown follow the ones that are. */
  const setGains = (gains: number[]) =>
    update({
      gains: settings.bandCount === 10 ? smoothToOctaves(gains) : gains,
      selectedPreset: null
    });

  const setGain = (index: number, gain: number) =>
    setGains(settings.gains.map((old, i) => (i === index ? clampGain(gain) : old)));

  /** Set every fader between two points of a stroke, so a fast one does not skip any. */
  const drawGains = (from: { hz: number; db: number }, to: { hz: number; db: number }) => {
    const distances = DEFAULT_EQ_FREQUENCIES.map((band, index) =>
      settings.bandCount === 10 && index % 3 !== 1 ? Infinity : Math.abs(Math.log(band / to.hz))
    );
    const nearest = distances.indexOf(Math.min(...distances));
    const [low, high] = from.hz < to.hz ? [from, to] : [to, from];
    setGains(
      settings.gains.map((old, index) => {
        const band = DEFAULT_EQ_FREQUENCIES[index];
        if (index === nearest) {
          return clampGain(to.db);
        }
        if (band <= low.hz || band >= high.hz) {
          return old;
        }
        const position = Math.log(band / low.hz) / Math.log(high.hz / low.hz);
        return clampGain(Math.round((low.db + (high.db - low.db) * position) * 10) / 10);
      })
    );
  };

  const setBand = (index: number, changes: Partial<ParametricBand>) =>
    update({
      bands: settings.bands.map((band, i) => (i === index ? { ...band, ...changes } : band)),
      selectedPreset: null
    });

  const addBand = (frequency: number, gain: number) => {
    if (settings.bands.length < MAX_BANDS) {
      const band: ParametricBand = { type: "peaking", frequency, gain, q: 1 };
      commit({ bands: [...settings.bands, band], selectedPreset: null });
      handles[settings.bands.length - 1].focus();
    }
  };

  const removeBand = (index: number) => {
    commit({ bands: settings.bands.filter((_, i) => i !== index), selectedPreset: null });
    addBandButton.focus();
  };

  const applyPreset = (name: string) => {
    if (!name) {
      commit({ selectedPreset: null });
      return;
    }
    const saved = settings.customPresets[name];
    if (saved && !Array.isArray(saved)) {
      commit({ mode: "parametric", bands: saved.bands, selectedPreset: name });
      return;
    }
    const gains = resolvePresetGains(
      name,
      saved ? { [name]: saved } : {},
      builtinPresets,
      BAND_COUNT
    );
    if (gains) {
      // A preset with more detail than 10 faders can show opens with all 30.
      const bandCount = isSame(gains, smoothToOctaves(gains)) ? settings.bandCount : 30;
      commit({ mode: "graphic", bandCount, gains, selectedPreset: name });
    }
  };

  const pointOnGraph = (event: MouseEvent) => {
    const box = graphArea.getBoundingClientRect();
    return {
      hz: clamp(Math.round(graph.hzAt(event.clientX - box.left)), 20, 20000),
      db: clamp(Math.round(graph.dbAt(event.clientY - box.top) * 10) / 10, -18, 18)
    };
  };

  // Drag a handle in parametric mode; in graphic mode, draw the curve and the faders follow.
  graphArea.addEventListener("pointerdown", (event) => {
    const handle = (event.target as HTMLElement).closest<HTMLElement>(".handle");
    if (event.button !== 0 || settings.bypassed || (settings.mode === "parametric" && !handle)) {
      return;
    }
    let last = pointOnGraph(event);
    const drag = (move: PointerEvent) => {
      const point = pointOnGraph(move);
      if (handle) {
        setBand(Number(handle.dataset.band), { frequency: point.hz, gain: point.db });
      } else {
        drawGains(last, point);
      }
      last = point;
    };
    const start = settings;
    const end = () => {
      graphArea.removeEventListener("pointermove", drag);
      graphArea.removeEventListener("pointerup", end);
      graphArea.removeEventListener("pointercancel", end);
      if (settings !== start) {
        commit();
      }
    };
    (handle ?? graphArea).setPointerCapture(event.pointerId);
    graphArea.addEventListener("pointermove", drag);
    graphArea.addEventListener("pointerup", end);
    graphArea.addEventListener("pointercancel", end);
    if (!handle) {
      drag(event);
    }
  });

  graphArea.addEventListener("dblclick", (event) => {
    const onHandle = (event.target as HTMLElement).closest(".handle");
    if (settings.mode === "parametric" && !settings.bypassed && !onHandle) {
      const { hz, db } = pointOnGraph(event);
      addBand(hz, db);
    }
  });

  let wheelTimer = 0;
  graphArea.addEventListener(
    "wheel",
    (event) => {
      const handle = (event.target as HTMLElement).closest<HTMLElement>(".handle");
      if (handle) {
        event.preventDefault();
        const index = Number(handle.dataset.band);
        const q = settings.bands[index].q * (event.deltaY < 0 ? 1.1 : 1 / 1.1);
        setBand(index, { q: clamp(q, 0.1, 12) });
        window.clearTimeout(wheelTimer);
        wheelTimer = window.setTimeout(() => commit(), 300);
      }
    },
    { passive: false }
  );

  handles.forEach((handle, index) => {
    handle.addEventListener("keydown", (event) => {
      const { frequency, gain } = settings.bands[index];
      const semitone = Math.pow(2, 1 / 12);
      const moves: Record<string, Partial<ParametricBand>> = {
        ArrowUp: { gain: clamp(gain + 0.5, -18, 18) },
        ArrowDown: { gain: clamp(gain - 0.5, -18, 18) },
        ArrowLeft: { frequency: clamp(Math.round(frequency / semitone), 20, 20000) },
        ArrowRight: { frequency: clamp(Math.round(frequency * semitone), 20, 20000) }
      };
      if (moves[event.key]) {
        event.preventDefault();
        setBand(index, moves[event.key]);
        commit();
      } else if (event.key === "Delete" || event.key === "Backspace") {
        removeBand(index);
      }
    });
  });

  bandEditors.forEach((editor, index) => {
    editor.querySelectorAll<HTMLInputElement>("[data-field]").forEach((control) => {
      const field = control.dataset.field as keyof ParametricBand;
      control.addEventListener("input", () => {
        if (field === "type") {
          setBand(index, { type: control.value as BiquadFilterType });
        } else if (control.value !== "" && control.checkValidity()) {
          setBand(index, { [field]: Number(control.value) });
        }
      });
      // On leaving the field, put back the value in use if what was typed is not allowed.
      control.addEventListener("blur", () => renderControls());
    });
    editor.querySelector("[data-remove]")!.addEventListener("click", () => removeBand(index));
  });
  addBandButton.addEventListener("click", () => addBand(1000, 0));

  faders.forEach((fader, index) => {
    fader.style.setProperty("--pitch", pitchColor(DEFAULT_EQ_FREQUENCIES[index]));
    fader.addEventListener("input", () => setGain(index, Number(fader.value)));
  });

  // --- Settings controls: "input" applies live, "change" (on release) commits ---

  const bind = (id: string, read: (control: HTMLInputElement) => Partial<EqSettings>) => {
    const control = byId<HTMLInputElement>(id);
    control.addEventListener("input", () => update(read(control)));
  };
  bind("bypass-toggle", ({ checked }) => ({ bypassed: checked }));
  bind("low-cut-toggle", ({ checked }) => ({ lowCutEnabled: checked }));
  bind("low-cut-frequency", ({ value }) => ({ lowCutHz: Number(value), lowCutEnabled: true }));
  bind("high-cut-toggle", ({ checked }) => ({ highCutEnabled: checked }));
  bind("high-cut-frequency", ({ value }) => ({ highCutHz: Number(value), highCutEnabled: true }));
  bind("width", ({ value }) => ({ width: Number(value) }));
  bind("balance", ({ value }) => ({ balance: Number(value) }));
  bind("mono-toggle", ({ checked }) => ({ stereoMode: checked ? "mono" : "stereo" }));
  bind("auto-level", ({ checked }) => ({ autoLevel: checked }));
  bind("master-volume", ({ value }) => ({ masterDb: Number(value) }));

  root.addEventListener("change", (event) => {
    if ((event.target as HTMLElement).closest(".faders, .bands, .settings, .tools__end")) {
      commit();
    }
  });

  modeButtons.forEach((button) =>
    button.addEventListener("click", () => {
      if (button.dataset.mode === "parametric") {
        commit({ mode: "parametric", selectedPreset: null });
        return;
      }
      const bandCount = button.dataset.bands === "10" ? 10 : 30;
      const smoothed = smoothToOctaves(settings.gains);
      const keep = bandCount === 30 || isSame(settings.gains, smoothed);
      commit({
        mode: "graphic",
        bandCount,
        gains: keep ? settings.gains : smoothed,
        selectedPreset: keep && settings.mode === "graphic" ? settings.selectedPreset : null
      });
    })
  );
  presetSelect.addEventListener("input", () => applyPreset(presetSelect.value));

  // --- Undo and compare ---

  undoButton.addEventListener("click", () => travel(-1));
  redoButton.addEventListener("click", () => travel(1));
  document.addEventListener("keydown", (event) => {
    const isTyping = (event.target as HTMLElement).matches("input[type=text], input[type=number]");
    const key = event.key.toLowerCase();
    if ((event.ctrlKey || event.metaKey) && !isTyping && (key === "z" || key === "y")) {
      event.preventDefault();
      travel(key === "y" || event.shiftKey ? 1 : -1);
    }
  });
  slotButtons.forEach((button) =>
    button.addEventListener("click", () => {
      if (button.dataset.slot !== slot) {
        const next = otherSlot ?? settings;
        otherSlot = settings;
        slot = button.dataset.slot as "A" | "B";
        // Saved presets belong to both versions.
        commit({ ...next, customPresets: settings.customPresets });
      }
    })
  );

  // --- Saving presets ---

  const checkPresetName = () => {
    const name = presetName.value.trim();
    const isBuiltin = DEFAULT_PRESET_LABELS.some(
      (label) => label.toLowerCase() === name.toLowerCase()
    );
    presetName.setCustomValidity(
      isBuiltin
        ? `${name} is a built-in preset. Choose another name.`
        : presetName.value && !name
          ? "Enter a name."
          : ""
    );
    savePreset.textContent = Object.hasOwn(settings.customPresets, name)
      ? "Replace preset"
      : "Save preset";
  };
  presetName.addEventListener("input", checkPresetName);
  presetForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = presetName.value.trim();
    const preset =
      settings.mode === "graphic" ? [...settings.gains] : { bands: [...settings.bands] };
    commit({
      customPresets: { ...settings.customPresets, [name]: preset },
      selectedPreset: name
    });
    presetName.value = "";
    checkPresetName();
    presetForm.hidePopover?.();
  });
  deletePreset.addEventListener("click", () => {
    const name = settings.selectedPreset ?? "";
    const { [name]: _deleted, ...customPresets } = settings.customPresets;
    void _deleted;
    commit({ customPresets, selectedPreset: null });
    undoButton.focus();
    showStatus(`"${name}" was deleted. Undo brings it back.`);
  });

  // --- Sound source and engine ---

  const defaultOutputName = () => outputSelect.options[0]?.dataset.device ?? "";

  /** Computer sound mutes the default output, so listening has to happen on another one. */
  const needsOtherOutput = () => {
    const chosen = outputSelect.selectedOptions[0];
    return (
      inputSelect.value === SYSTEM_SOURCE &&
      (!chosen || chosen.value === "default" || chosen.dataset.device === defaultOutputName())
    );
  };

  const showSourceHint = () => {
    const source = inputSelect.value;
    seek.hidden = source !== FILE_SOURCE;
    startButton.textContent = source === FILE_SOURCE ? "Play" : "Start";
    if (source === FILE_SOURCE) {
      showStatus("");
    } else if (source !== SYSTEM_SOURCE) {
      showStatus("Use headphones with a microphone, or the speakers will feed back.");
    } else if (needsOtherOutput()) {
      showStatus(
        `Listen on another device: ${defaultOutputName() || "the default output"} is muted while its sound is equalized.`
      );
    } else {
      showStatus(`${defaultOutputName()} is muted while this runs.`);
    }
  };

  const describeAudioError = (error: unknown): string => {
    switch ((error as DOMException)?.name) {
      case "NotAllowedError":
        return "Access to this sound is blocked. Allow it in your system privacy settings, then start again.";
      case "NotFoundError":
      case "OverconstrainedError":
        return "This device is not available. Connect it or choose another one, then start again.";
      case "NotReadableError":
        return "The device is in use by another app. Close that app or choose another device.";
      case "NotSupportedError":
        return "This audio file cannot be played. Choose another one.";
      default:
        return `Audio could not start: ${errorMessage(error)}`;
    }
  };

  const stopAudio = () => {
    if (!engine) {
      return;
    }
    if (engine.player && file) {
      // Drawing pauses while the window is hidden, so the last drawn position can be old.
      file.position = engine.player.currentTime;
    }
    engine.stop();
    engine = null;
    reportState();
    ["input-meter-l", "input-meter-r", "output-meter-l", "output-meter-r"].forEach((id) =>
      setMeter(id, 0)
    );
    showSourceHint();
    requestDraw();
  };

  const startAudio = async () => {
    if (needsOtherOutput()) {
      showSourceHint();
      status.classList.add("status--error");
      outputSelect.focus();
      bridge?.showWindow();
      return;
    }
    const kind = inputSelect.value;
    const source: EngineSource =
      kind === SYSTEM_SOURCE
        ? { kind }
        : kind === FILE_SOURCE && file
          ? { kind, url: file.url, position: file.position }
          : { kind: "device", deviceId: kind };
    // Blocks a second engine while a permission prompt is open.
    starting = true;
    [startButton, inputSelect, outputSelect].forEach((control) => (control.disabled = true));
    try {
      const started: AudioEngine = await startEngine(source, outputSelect.value, () => {
        if (engine === started) {
          stopAudio();
          showStatus("The source was disconnected. Connect it or choose another one.", true);
        }
      });
      engine = started;
      reportState();
      applyToEngine(started);
      startButton.textContent = kind === FILE_SOURCE ? "Pause" : "Stop";
      showStatus(kind === SYSTEM_SOURCE ? `${defaultOutputName()} is muted while this runs.` : "");
      requestDraw();
    } catch (error) {
      console.error("Failed to start audio.", error);
      showStatus(describeAudioError(error), true);
      bridge?.showWindow(); // it may have been started from the tray
    } finally {
      starting = false;
      [startButton, inputSelect, outputSelect].forEach((control) => (control.disabled = false));
    }
  };

  const restartAudio = async () => {
    const wasRunning = Boolean(engine);
    stopAudio();
    showSourceHint();
    if (wasRunning) {
      await startAudio();
    }
  };

  const listSources = async (keepStatus = false) => {
    const devices = navigator.mediaDevices;
    let inputs: MediaDeviceInfo[] = [];
    let problem: unknown = null;
    try {
      // Device names stay hidden until access has been granted once.
      await ensureAudioPermissions(devices);
    } catch (error) {
      console.error("No access to audio inputs.", error);
      problem = error;
    }
    try {
      inputs = problem ? [] : await listAudioInputs(devices);
      const outputs = await listAudioOutputs(devices);
      const wantedOutput = outputSelect.value || localStorage.getItem("output") || "default";
      const defaultLabel = outputs.find(({ deviceId }) => deviceId === "default")?.label ?? "";
      outputSelect.replaceChildren(
        ...outputs.map(({ deviceId, label }, index) => {
          // The default entry is labelled "Default - Speakers"; remember the device behind it.
          const isDefault = deviceId === "default";
          const real = outputs.find(
            (other) => other.deviceId !== "default" && defaultLabel.endsWith(other.label)
          );
          const device = isDefault ? (real?.label ?? label) : label;
          const option = new Option(
            isDefault ? `Default: ${device}` : label || `Output ${index + 1}`,
            deviceId
          );
          option.dataset.device = device;
          return option;
        })
      );
      if (outputs.some(({ deviceId }) => deviceId === wantedOutput)) {
        outputSelect.value = wantedOutput;
      }
    } catch (error) {
      console.error("Could not list audio devices.", error);
    }

    const wantedInput = inputSelect.value || localStorage.getItem("input") || "";
    inputSelect.replaceChildren(
      ...(bridge?.platform === "win32" ? [new Option("Computer sound", SYSTEM_SOURCE)] : []),
      ...(file ? [new Option(file.name, FILE_SOURCE)] : []),
      new Option("Open an audio file", OPEN_FILE),
      ...inputs.map(
        (input, index) => new Option(input.label || `Input ${index + 1}`, input.deviceId)
      )
    );
    const options = Array.from(inputSelect.options, ({ value }) => value);
    inputSelect.value = options.includes(wantedInput)
      ? wantedInput
      : (inputs[0]?.deviceId ?? options[0]);
    currentInput = inputSelect.value;
    if (!engine && !keepStatus) {
      showSourceHint();
      if (problem && inputSelect.value !== SYSTEM_SOURCE) {
        showStatus(describeAudioError(problem), true);
      }
    }
  };

  const openFile = async (chosen: File) => {
    stopAudio();
    if (file) {
      URL.revokeObjectURL(file.url);
    }
    file = { url: URL.createObjectURL(chosen), name: chosen.name, position: 0 };
    byId("seek-time").textContent = formatTime(0);
    seekPosition.value = "0";
    Array.from(inputSelect.options)
      .find(({ value }) => value === FILE_SOURCE)
      ?.remove();
    inputSelect.add(new Option(file.name, FILE_SOURCE), 0);
    inputSelect.value = FILE_SOURCE;
    currentInput = FILE_SOURCE;
    showSourceHint();
    await startAudio();
  };

  inputSelect.addEventListener("change", () => {
    if (inputSelect.value === OPEN_FILE) {
      // Opening a file is an action, not a source: keep the old source until one is picked.
      inputSelect.value = currentInput;
      fileInput.click();
      return;
    }
    currentInput = inputSelect.value;
    if (currentInput !== FILE_SOURCE) {
      localStorage.setItem("input", currentInput);
    }
    void restartAudio();
  });
  outputSelect.addEventListener("change", () => {
    localStorage.setItem("output", outputSelect.value);
    void restartAudio();
  });
  fileInput.addEventListener("change", () => {
    const chosen = fileInput.files?.[0];
    fileInput.value = "";
    if (chosen) {
      void openFile(chosen);
    }
  });
  document.addEventListener("dragover", (event) => event.preventDefault());
  document.addEventListener("drop", (event) => {
    event.preventDefault();
    const dropped = event.dataTransfer?.files[0];
    if (dropped && !starting) {
      void openFile(dropped);
    }
  });
  seekPosition.addEventListener("input", () => {
    if (file) {
      file.position = Number(seekPosition.value);
      byId("seek-time").textContent = formatTime(file.position);
      if (engine?.player) {
        engine.player.currentTime = file.position;
      }
    }
  });
  startButton.addEventListener("click", () => {
    if (engine) {
      stopAudio();
    } else {
      void startAudio();
    }
  });
  navigator.mediaDevices?.addEventListener("devicechange", () => void listSources(true));

  // --- Headphone correction ---

  const dialog = byId<HTMLDialogElement>("headphones");
  const search = byId<HTMLInputElement>("headphones-search");
  const results = byId("headphones-results");
  const dialogStatus = byId("headphones-status");
  const correctionFile = byId<HTMLInputElement>("headphones-file");
  let profiles: HeadphoneProfile[] = [];

  const useCorrection = (name: string, bands: ParametricBand[]) => {
    commit({ headphone: { name, bands } });
    dialog.close();
  };

  const showResults = () => {
    const found = searchHeadphones(profiles, search.value);
    results.replaceChildren(
      ...found.slice(0, RESULTS_LIMIT).map((profile) => {
        const item = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        [profile.name, profile.source].forEach((text) => {
          const span = document.createElement("span");
          span.textContent = text;
          button.append(span);
        });
        button.addEventListener("click", async () => {
          dialogStatus.textContent = `Getting ${profile.name}`;
          try {
            useCorrection(profile.name, await fetchHeadphoneBands(profile));
          } catch (error) {
            dialogStatus.textContent = `Could not get ${profile.name}. ${errorMessage(error)}`;
          }
        });
        item.append(button);
        return item;
      })
    );
    dialogStatus.textContent =
      profiles.length === 0 || !search.value.trim()
        ? ""
        : found.length === 0
          ? "No match. Try only the model name."
          : found.length > RESULTS_LIMIT
            ? `Showing ${RESULTS_LIMIT} of ${found.length}. Type more to narrow it down.`
            : "";
  };

  search.addEventListener("input", showResults);
  byId("headphones-open").addEventListener("click", async () => {
    dialog.showModal();
    search.focus();
    if (profiles.length === 0) {
      dialogStatus.textContent = "Getting the headphone list";
      try {
        profiles = await fetchHeadphoneIndex();
        showResults();
      } catch (error) {
        console.error("Could not get the headphone list.", error);
        dialogStatus.textContent =
          "Could not get the headphone list. Check your internet connection, then open this again.";
      }
    }
  });
  byId("headphones-close").addEventListener("click", () => dialog.close());
  byId("headphones-remove").addEventListener("click", () => {
    commit({ headphone: null });
    search.focus();
  });
  byId("headphones-file-open").addEventListener("click", () => correctionFile.click());
  correctionFile.addEventListener("change", async () => {
    const chosen = correctionFile.files?.[0];
    correctionFile.value = "";
    if (chosen) {
      try {
        const name = chosen.name.replace(/( ParametricEQ)?\.txt$/i, "");
        useCorrection(name, parseParametricEq(await chosen.text()));
      } catch (error) {
        dialogStatus.textContent = `Could not use ${chosen.name}. ${errorMessage(error)}`;
      }
    }
  });

  // --- Updates ---

  const updateButton = byId<HTMLButtonElement>("install-update");
  updateButton.addEventListener("click", () => bridge?.installUpdate());
  bridge?.onUpdateReady((version) => {
    updateButton.title = `Version ${version} is ready`;
    updateButton.hidden = false;
  });

  // --- Start ---

  new ResizeObserver(() => {
    graph.resize();
    placeHandles();
    // Draw now: resizing clears the canvas, and waiting a frame would flash.
    window.cancelAnimationFrame(frame);
    renderFrame();
  }).observe(canvas);

  const loadSettings = async () => {
    try {
      const stored = await bridge?.eqSettings.get();
      if (stored) {
        const { selectedPreset: name, customPresets = {} } = stored;
        const saved = name ? customPresets[name] : undefined;
        // A built-in preset is always taken from the current list, which repairs older copies.
        const builtin = name && !saved ? builtinPresets[name] : undefined;
        update({
          ...stored,
          customPresets,
          gains: builtin ?? normalizeGains(stored.gains ?? [], BAND_COUNT)
        });
        history = [settings];
      }
    } catch (error) {
      console.error("Could not load settings.", error);
    }
  };

  update();
  void loadSettings();
  void listSources();
}
