import {
  createEqualizer,
  DEFAULT_EQ_FREQUENCIES,
  getResponseDb,
  setAllBandQ,
  setBandGain,
  setHighCut,
  setLowCut,
  type EqGraph
} from "./audio/eq";
import {
  createPresetMap,
  DEFAULT_PRESETS,
  normalizeGains,
  resolvePresetGains
} from "./audio/presets";
import {
  createAnalyser,
  createStereoAnalysers,
  createStereoMonoRouter,
  ensureAudioPermissions,
  listAudioInputs,
  requestAudioInputStream,
  routeToOutput,
  sampleMeter,
  sampleSpectrum
} from "./audio/io";
import { DEFAULT_PRESET_LABELS, formatFrequencyLabel, renderAppLayout } from "./ui/layout";
import { DEFAULT_EQ_SETTINGS, type EqSettings } from "../shared/eqSettings";

type RalphApi = {
  eqSettings: {
    get: () => Promise<EqSettings>;
    set: (settings: EqSettings) => Promise<void>;
  };
};

type AudioEngine = {
  context: AudioContext;
  stream: MediaStream;
  eq: EqGraph;
  master: GainNode;
  router: ReturnType<typeof createStereoMonoRouter>;
  spectrum: AnalyserNode;
  meters: Array<{ bar: HTMLElement; analyser: AnalyserNode }>;
};

const IDLE_HINT = "Use headphones with a microphone, or the speakers will feed back.";
const BAND_COUNT = DEFAULT_EQ_FREQUENCIES.length;
const CURVE_FREQUENCIES = Array.from({ length: 300 }, (_, i) => 20 * Math.pow(1000, i / 299));
const GRAPH_DB = 18;
const METER_FLOOR_DB = -60;

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const dbToGain = (db: number) => Math.pow(10, db / 20);
const formatSigned = (value: number) => `${value > 0 ? "+" : ""}${value.toFixed(1)}`;

const root = document.getElementById("app");

if (root) {
  root.innerHTML = renderAppLayout({
    frequencies: DEFAULT_EQ_FREQUENCIES,
    presets: DEFAULT_PRESET_LABELS
  });

  const startButton = byId<HTMLButtonElement>("start-audio");
  const inputSelect = byId<HTMLSelectElement>("audio-input");
  const status = byId("audio-status");
  const canvas = byId<HTMLCanvasElement>("freq-response");
  const sliders = Array.from(root.querySelectorAll<HTMLInputElement>(".eq-band__slider"));
  const sliderValues = Array.from(root.querySelectorAll<HTMLElement>(".eq-band__value"));
  const presetButtons = Array.from(root.querySelectorAll<HTMLButtonElement>(".preset-button"));
  const presetSelect = byId<HTMLSelectElement>("preset-select");
  const presetName = byId<HTMLInputElement>("preset-name");
  const deletePreset = byId<HTMLButtonElement>("delete-preset");
  const savePreset = byId<HTMLButtonElement>("save-preset");
  const bypassToggle = byId<HTMLInputElement>("bypass-toggle");
  const qSlider = byId<HTMLInputElement>("q-factor");
  const lowCutToggle = byId<HTMLInputElement>("low-cut-toggle");
  const lowCutSlider = byId<HTMLInputElement>("low-cut-frequency");
  const highCutToggle = byId<HTMLInputElement>("high-cut-toggle");
  const highCutSlider = byId<HTMLInputElement>("high-cut-frequency");
  const monoToggle = byId<HTMLInputElement>("mono-toggle");
  const masterSlider = byId<HTMLInputElement>("master-volume");

  const settingsApi = (window as Window & { ralph?: RalphApi }).ralph?.eqSettings;
  const builtinPresets = createPresetMap(DEFAULT_PRESETS, BAND_COUNT);
  // Never rendered: it only computes the response curve, so the graph works before audio starts.
  const previewEq = createEqualizer(new OfflineAudioContext(1, 1, 48000));

  let settings: EqSettings = { ...DEFAULT_EQ_SETTINGS, gains: normalizeGains([], BAND_COUNT) };
  let engine: AudioEngine | null = null;
  let curve: number[] = [];
  let bandLevels: number[] = [];

  const save = () => {
    settingsApi?.set(settings).catch((error) => console.error("Could not save settings.", error));
  };

  const showStatus = (message: string, isError = false) => {
    status.textContent = message;
    status.classList.toggle("status--error", isError);
  };

  // --- Graph ---

  const draw = () => {
    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }
    const scale = window.devicePixelRatio || 1;
    const width = canvas.width / scale;
    const height = canvas.height / scale;
    const top = 10;
    const bottom = height - 22;
    const xOf = (hz: number) => (Math.log10(hz / 20) / 3) * width;
    const yOf = (db: number) => top + ((GRAPH_DB - db) / (2 * GRAPH_DB)) * (bottom - top);

    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, width, height);
    context.lineWidth = 1;
    context.font = '11px "Segoe UI", system-ui, sans-serif';

    [12, 6, 0, -6, -12].forEach((db) => {
      context.strokeStyle = `rgba(255, 255, 255, ${db === 0 ? 0.28 : 0.09})`;
      context.beginPath();
      context.moveTo(0, yOf(db));
      context.lineTo(width, yOf(db));
      context.stroke();
      context.fillStyle = "#a4abb3";
      context.fillText(`${db > 0 ? "+" : ""}${db}${db === 0 ? " dB" : ""}`, 4, yOf(db) - 3);
    });
    context.textAlign = "center";
    [50, 100, 200, 500, 1000, 2000, 5000, 10000].forEach((hz) => {
      context.strokeStyle = "rgba(255, 255, 255, 0.09)";
      context.beginPath();
      context.moveTo(xOf(hz), top);
      context.lineTo(xOf(hz), bottom);
      context.stroke();
      context.fillText(formatFrequencyLabel(hz), xOf(hz), height - 6);
    });
    context.textAlign = "left";

    if (engine) {
      const bins = sampleSpectrum(engine.spectrum);
      const hzPerBin = engine.context.sampleRate / 2 / bins.length;
      context.fillStyle = "rgba(255, 180, 0, 0.28)";
      context.beginPath();
      context.moveTo(0, bottom);
      bins.forEach((value, bin) => {
        const hz = bin * hzPerBin;
        if (hz >= 20 && hz <= 20000) {
          context.lineTo(xOf(hz), bottom - (value / 255) * (bottom - top));
        }
      });
      context.lineTo(width, bottom);
      context.fill();
    }

    context.save();
    context.beginPath();
    context.rect(0, top, width, bottom - top);
    context.clip();
    context.strokeStyle = "#00ccff";
    context.lineWidth = 2;
    context.beginPath();
    curve.forEach((db, index) => context.lineTo(xOf(CURVE_FREQUENCIES[index]), yOf(db)));
    context.stroke();

    context.fillStyle = "#ffb400";
    bandLevels.forEach((db, index) => {
      context.beginPath();
      context.arc(xOf(DEFAULT_EQ_FREQUENCIES[index]), yOf(db), 2.5, 0, Math.PI * 2);
      context.fill();
    });
    context.restore();
  };

  const setMeter = (bar: HTMLElement, peak: number) => {
    const db = 20 * Math.log10(Math.max(peak, 1e-6));
    const percent = Math.min(100, Math.max(0, (1 - db / METER_FLOOR_DB) * 100));
    bar.style.setProperty("--level", `${percent}%`);
  };

  const renderFrame = () => {
    if (!engine) {
      return;
    }
    engine.meters.forEach(({ bar, analyser }) => setMeter(bar, sampleMeter(analyser).peak));
    draw();
    window.requestAnimationFrame(renderFrame);
  };

  // --- Settings -> audio graph and controls ---

  const applyToEq = (eq: EqGraph) => {
    const active = !settings.bypassed;
    settings.gains.forEach((gain, index) => setBandGain(eq, index, active ? gain : 0));
    setAllBandQ(eq, settings.qValue);
    setLowCut(eq, settings.lowCutHz, active && settings.lowCutEnabled);
    setHighCut(eq, settings.highCutHz, active && settings.highCutEnabled);
  };

  const applyToEngine = ({ eq, master, router }: AudioEngine) => {
    applyToEq(eq);
    master.gain.value = dbToGain(settings.masterDb);
    router.setMono(settings.stereoMode === "mono");
  };

  const renderPresets = () => {
    const saved = Object.keys(settings.customPresets);
    presetSelect.hidden = saved.length === 0;
    presetSelect.replaceChildren(
      new Option("Saved presets", ""),
      ...saved.map((name) => new Option(name, name))
    );
    presetSelect.value = saved.includes(settings.selectedPreset ?? "")
      ? (settings.selectedPreset as string)
      : "";
    deletePreset.hidden = !presetSelect.value;
    presetButtons.forEach((button) => {
      button.setAttribute("aria-pressed", `${button.dataset.preset === settings.selectedPreset}`);
    });
  };

  /** Push the current settings everywhere. Does not save: only user actions do. */
  const update = (changes: Partial<EqSettings> = {}) => {
    settings = { ...settings, ...changes };

    sliders.forEach((slider, index) => {
      slider.value = `${settings.gains[index]}`;
      slider.disabled = settings.bypassed;
      sliderValues[index].textContent = formatSigned(settings.gains[index]);
    });
    bypassToggle.checked = settings.bypassed;
    qSlider.value = `${settings.qValue}`;
    byId("q-value").textContent = settings.qValue.toFixed(1);
    lowCutToggle.checked = settings.lowCutEnabled;
    lowCutSlider.value = `${settings.lowCutHz}`;
    byId("low-cut-value").textContent = formatFrequencyLabel(settings.lowCutHz);
    highCutToggle.checked = settings.highCutEnabled;
    highCutSlider.value = `${settings.highCutHz}`;
    byId("high-cut-value").textContent = formatFrequencyLabel(settings.highCutHz);
    monoToggle.checked = settings.stereoMode === "mono";
    masterSlider.value = `${settings.masterDb}`;
    byId("master-value").textContent = `${formatSigned(settings.masterDb)} dB`;
    renderPresets();

    applyToEq(previewEq);
    curve = getResponseDb(previewEq, CURVE_FREQUENCIES);
    bandLevels = getResponseDb(previewEq, DEFAULT_EQ_FREQUENCIES);
    if (engine) {
      applyToEngine(engine);
    } else {
      draw();
    }
  };

  const applyPreset = (name: string) => {
    const gains = resolvePresetGains(name, settings.customPresets, builtinPresets, BAND_COUNT);
    if (gains) {
      update({ gains, selectedPreset: name });
      save();
    }
  };

  // --- Audio engine ---

  const describeAudioError = (error: unknown): string => {
    switch ((error as DOMException)?.name) {
      case "NotAllowedError":
        return "Microphone access is blocked. Allow it in your system privacy settings, then start again.";
      case "NotFoundError":
      case "OverconstrainedError":
        return "This input is not available. Connect it or choose another one, then start again.";
      case "NotReadableError":
        return "The input is in use by another app. Close that app or choose another input.";
      default:
        return `Audio could not start: ${(error as Error)?.message ?? error}`;
    }
  };

  const stopAudio = () => {
    if (!engine) {
      return;
    }
    engine.stream.getTracks().forEach((track) => track.stop());
    void engine.context.close();
    engine.meters.forEach(({ bar }) => setMeter(bar, 0));
    engine = null;
    startButton.textContent = "Start audio";
    startButton.dataset.running = "false";
    showStatus(IDLE_HINT);
    draw();
  };

  const startAudio = async () => {
    // Blocks a second engine while the permission prompt is open.
    startButton.disabled = true;
    inputSelect.disabled = true;
    let stream: MediaStream | null = null;
    let context: AudioContext | null = null;
    try {
      stream = await requestAudioInputStream(navigator.mediaDevices, inputSelect.value);
      context = new AudioContext();
      // Force two channels, so a mono microphone reaches both sides and both meters.
      const input = context.createGain();
      input.channelCount = 2;
      input.channelCountMode = "explicit";
      context.createMediaStreamSource(stream).connect(input);

      const eq = createEqualizer(context);
      const master = context.createGain();
      const router = createStereoMonoRouter(context);
      const output = router.output as unknown as AudioNode;
      const spectrum = createAnalyser(context, 8192);
      input.connect(eq.input as unknown as AudioNode);
      (eq.output as unknown as AudioNode).connect(master);
      master.connect(router.input as unknown as AudioNode);
      output.connect(spectrum);
      routeToOutput(output, context);

      const [inLeft, inRight] = createStereoAnalysers(input, context);
      const [outLeft, outRight] = createStereoAnalysers(output, context);
      const started: AudioEngine = {
        context,
        stream,
        eq,
        master,
        router,
        spectrum,
        meters: [
          { bar: byId("input-meter-l"), analyser: inLeft },
          { bar: byId("input-meter-r"), analyser: inRight },
          { bar: byId("output-meter-l"), analyser: outLeft },
          { bar: byId("output-meter-r"), analyser: outRight }
        ]
      };
      applyToEngine(started);
      stream.getAudioTracks()[0]?.addEventListener("ended", () => {
        if (engine === started) {
          stopAudio();
          showStatus("The input was disconnected. Connect it or choose another one.", true);
        }
      });
      engine = started;
      startButton.textContent = "Stop audio";
      startButton.dataset.running = "true";
      showStatus("");
      renderFrame();
    } catch (error) {
      console.error("Failed to start audio input.", error);
      stream?.getTracks().forEach((track) => track.stop());
      void context?.close();
      showStatus(describeAudioError(error), true);
    } finally {
      startButton.disabled = false;
      inputSelect.disabled = false;
    }
  };

  const populateInputs = async (keepStatus = false) => {
    try {
      // Device names stay hidden until access has been granted once.
      await ensureAudioPermissions(navigator.mediaDevices);
      const inputs = await listAudioInputs(navigator.mediaDevices);
      const previous = inputSelect.value;
      inputSelect.replaceChildren(
        ...inputs.map((input, i) => new Option(input.label || `Input ${i + 1}`, input.deviceId))
      );
      if (inputs.some((input) => input.deviceId === previous)) {
        inputSelect.value = previous;
      }
      if (!engine && !keepStatus) {
        showStatus(IDLE_HINT);
      }
    } catch (error) {
      console.error("Could not list audio inputs.", error);
      if (!engine) {
        inputSelect.replaceChildren(new Option("No inputs", ""));
        showStatus(describeAudioError(error), true);
      }
    }
  };

  // --- Events: "input" applies live, "change" (on release) saves ---

  root.addEventListener("change", (event) => {
    if (event.target !== inputSelect && event.target !== presetName) {
      save();
    }
  });

  sliders.forEach((slider, index) => {
    slider.addEventListener("input", () => {
      const gains = [...settings.gains];
      gains[index] = Number(slider.value);
      update({ gains, selectedPreset: null });
    });
  });
  const bind = (control: HTMLInputElement, read: () => Partial<EqSettings>) =>
    control.addEventListener("input", () => update(read()));
  bind(bypassToggle, () => ({ bypassed: bypassToggle.checked }));
  bind(qSlider, () => ({ qValue: Number(qSlider.value) }));
  bind(lowCutToggle, () => ({ lowCutEnabled: lowCutToggle.checked }));
  bind(lowCutSlider, () => ({ lowCutHz: Number(lowCutSlider.value) }));
  bind(highCutToggle, () => ({ highCutEnabled: highCutToggle.checked }));
  bind(highCutSlider, () => ({ highCutHz: Number(highCutSlider.value) }));
  bind(monoToggle, () => ({ stereoMode: monoToggle.checked ? "mono" : "stereo" }));
  bind(masterSlider, () => ({ masterDb: Number(masterSlider.value) }));

  presetButtons.forEach((button) => {
    button.addEventListener("click", () => applyPreset(button.dataset.preset ?? ""));
  });
  presetSelect.addEventListener("input", () => applyPreset(presetSelect.value));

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
  deletePreset.addEventListener("click", () => {
    const name = presetSelect.value;
    const { [name]: _deleted, ...customPresets } = settings.customPresets;
    void _deleted;
    // The faders keep the gains and the name goes back in the field, so saving again undoes this.
    update({ customPresets, selectedPreset: null });
    save();
    presetName.value = name;
    checkPresetName();
    presetName.focus();
    showStatus(`"${name}" was deleted. To bring it back, save it again.`);
  });
  byId<HTMLFormElement>("preset-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const name = presetName.value.trim();
    update({
      customPresets: { ...settings.customPresets, [name]: [...settings.gains] },
      selectedPreset: name
    });
    save();
    presetName.value = "";
    savePreset.textContent = "Save preset";
  });

  startButton.addEventListener("click", () => {
    if (engine) {
      stopAudio();
    } else {
      void startAudio();
    }
  });
  inputSelect.addEventListener("change", () => {
    if (engine) {
      stopAudio();
      void startAudio();
    }
  });
  byId("refresh-inputs").addEventListener("click", () => void populateInputs());
  navigator.mediaDevices?.addEventListener("devicechange", () => void populateInputs(true));

  new ResizeObserver(() => {
    const scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
    draw();
  }).observe(canvas);

  const loadSettings = async () => {
    try {
      const stored = await settingsApi?.get();
      if (stored) {
        const { selectedPreset: name, customPresets = {} } = stored;
        const presetGains =
          name && resolvePresetGains(name, customPresets, builtinPresets, BAND_COUNT);
        update({ ...stored, gains: presetGains || normalizeGains(stored.gains, BAND_COUNT) });
      }
    } catch (error) {
      console.error("Could not load settings.", error);
    }
  };

  update();
  void loadSettings();
  void populateInputs();
}
