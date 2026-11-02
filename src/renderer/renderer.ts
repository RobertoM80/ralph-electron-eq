import {
  createEqualizer,
  DEFAULT_EQ_FREQUENCIES,
  getEqFrequencies,
  replaceEqualizer,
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
  resampleGains,
  resolvePresetGains
} from "./audio/presets";
import {
  createAnalyser,
  createStereoMonoRouter,
  ensureAudioPermissions,
  listAudioInputs,
  requestAudioInputStream,
  routeToOutput,
  sampleMeter,
  sampleWaveform
} from "./audio/io";
import { DEFAULT_PRESET_LABELS, renderAppLayout, renderEqSliders } from "./ui/layout";
import { normalizeBandCount, type EqSettings } from "../shared/eqSettings";

const root = document.getElementById("app");

if (root) {
  root.innerHTML = renderAppLayout({
    frequencies: DEFAULT_EQ_FREQUENCIES,
    presets: DEFAULT_PRESET_LABELS
  });

  const startButton = document.getElementById("start-audio") as HTMLButtonElement | null;
  const refreshButton = document.getElementById("refresh-inputs") as HTMLButtonElement | null;
  const statusText = document.getElementById("audio-status");
  const outputText = document.getElementById("audio-output");
  const inputSelect = document.getElementById("audio-input") as HTMLSelectElement | null;
  const canvas = document.getElementById("audio-visualizer") as HTMLCanvasElement | null;
  const responseCanvas = document.getElementById("freq-response") as HTMLCanvasElement | null;
  let eqSliders = Array.from(document.querySelectorAll<HTMLInputElement>(".eq-band__slider"));
  let eqValueLabels = Array.from(document.querySelectorAll<HTMLElement>(".eq-band__value"));
  const bandCountSelect = document.getElementById("band-count") as HTMLSelectElement;
  const bandStrip = document.getElementById("eq-bands") as HTMLDivElement;
  const modeError = document.getElementById("band-mode-error") as HTMLParagraphElement;
  const presetSaveNote = document.getElementById("preset-save-note") as HTMLParagraphElement;
  const masterSlider = document.getElementById("master-volume") as HTMLInputElement | null;
  const masterValue = document.getElementById("master-value");
  const bypassToggle = document.getElementById("bypass-toggle") as HTMLInputElement | null;
  const bypassStatus = document.getElementById("bypass-status");
  const presetButtons = Array.from(document.querySelectorAll<HTMLButtonElement>(".preset-button"));
  const presetNameInput = document.getElementById("preset-name") as HTMLInputElement | null;
  const savePresetButton = document.getElementById("save-preset") as HTMLButtonElement | null;
  const presetSelect = document.getElementById("preset-select") as HTMLSelectElement | null;
  const loadPresetButton = document.getElementById("load-preset") as HTMLButtonElement | null;
  const resetFlatButton = document.getElementById("reset-flat") as HTMLButtonElement | null;
  const qSlider = document.getElementById("q-factor") as HTMLInputElement | null;
  const qValueLabel = document.getElementById("q-value");
  const lowCutToggle = document.getElementById("low-cut-toggle") as HTMLInputElement | null;
  const lowCutSlider = document.getElementById("low-cut-frequency") as HTMLInputElement | null;
  const lowCutValue = document.getElementById("low-cut-value");
  const highCutToggle = document.getElementById("high-cut-toggle") as HTMLInputElement | null;
  const highCutSlider = document.getElementById("high-cut-frequency") as HTMLInputElement | null;
  const highCutValue = document.getElementById("high-cut-value");
  const monoToggle = document.getElementById("mono-toggle") as HTMLInputElement | null;
  const inputMeter = document.getElementById("input-meter") as HTMLDivElement | null;
  const outputMeter = document.getElementById("output-meter") as HTMLDivElement | null;
  const inputMeterValue = document.getElementById("input-meter-value");
  const outputMeterValue = document.getElementById("output-meter-value");

  let activeEq: EqGraph | null = null;
  let masterGain: GainNode | null = null;
  let stereoRouter: ReturnType<typeof createStereoMonoRouter> | null = null;
  let inputAnalyser: AnalyserNode | null = null;
  let outputAnalyser: AnalyserNode | null = null;
  let isBypassed = false;
  let customPresets: Record<string, number[]> = {};
  let selectedPreset: string | null = null;
  let qValue = Number(qSlider?.value ?? 1);
  let lowCutEnabled = Boolean(lowCutToggle?.checked ?? false);
  let highCutEnabled = Boolean(highCutToggle?.checked ?? false);
  let lowCutHz = Number(lowCutSlider?.value ?? 80);
  let highCutHz = Number(highCutSlider?.value ?? 16000);
  let stereoMode: "stereo" | "mono" = monoToggle?.checked ? "mono" : "stereo";
  let settingsReady = false;

  type RalphApi = {
    version: string;
    eqSettings?: {
      get: () => Promise<EqSettings>;
      set: (settings: EqSettings) => Promise<void>;
    };
  };

  const ralphApi = (window as Window & { ralph?: RalphApi }).ralph;

  const formatDb = (value: number) => `${value > 0 ? "+" : ""}${Number(value.toFixed(3))} dB`;

  const setSliderFill = (slider: HTMLInputElement, value: number) => {
    const min = Number(slider.min);
    const max = Number(slider.max);
    if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) {
      return;
    }
    const percent = ((value - min) / (max - min)) * 100;
    slider.style.setProperty("--value", `${Math.min(100, Math.max(0, percent))}%`);
  };

  const dbToGain = (db: number) => Math.pow(10, db / 20);
  const dbFromLinear = (value: number) => {
    if (value <= 0.000001) {
      return "-inf dB";
    }
    const db = 20 * Math.log10(value);
    return `${db.toFixed(1)} dB`;
  };

  let bandCount: 10 | 30 = 10;
  let frequencies = getEqFrequencies(bandCount);

  const getSettingsSnapshot = (): EqSettings => {
    return {
      bandCount,
      gains: normalizeGains(
        eqSliders.map((slider) => Number(slider.value)),
        bandCount
      ),
      masterDb: Number(masterSlider?.value ?? 0),
      bypassed: isBypassed,
      qValue,
      lowCutEnabled,
      lowCutHz,
      highCutEnabled,
      highCutHz,
      stereoMode,
      selectedPreset,
      customPresets
    };
  };

  const saveSettings = async () => {
    if (!settingsReady || !ralphApi?.eqSettings) {
      return;
    }
    try {
      await ralphApi.eqSettings.set(getSettingsSnapshot());
    } catch {
      if (statusText)
        statusText.textContent = "Could not save settings. Your changes remain active.";
    }
  };

  const updatePresetSelectOptions = () => {
    if (!presetSelect) {
      return;
    }
    const presetNames = [
      ...new Set([...Object.keys(customPresets), ...DEFAULT_PRESETS.map((preset) => preset.name)])
    ];
    presetSelect.innerHTML = "";
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Select preset";
    presetSelect.append(placeholder);
    presetNames.forEach((name) => {
      const option = document.createElement("option");
      option.value = name;
      option.textContent = name;
      presetSelect.append(option);
    });
    if (selectedPreset) {
      presetSelect.value = selectedPreset;
    }
  };

  const updateMaster = () => {
    if (!masterSlider) {
      return;
    }
    const value = Number(masterSlider.value);
    setSliderFill(masterSlider, value);
    if (masterValue) {
      masterValue.textContent = formatDb(value);
    }
    if (masterGain) {
      masterGain.gain.value = dbToGain(value);
    }
  };

  const updateEqValues = () => {
    eqSliders.forEach((slider, index) => {
      const value = Number(slider.value);
      setSliderFill(slider, value);
      const label = eqValueLabels[index];
      if (label) {
        label.textContent = formatDb(value);
      }
      if (activeEq && !isBypassed) {
        setBandGain(activeEq, index, value);
      }
    });
    void saveSettings();
  };

  const updateQValue = () => {
    if (!qSlider) {
      return;
    }
    qValue = Number(qSlider.value);
    if (qValueLabel) {
      qValueLabel.textContent = qValue.toFixed(1);
    }
    if (activeEq) {
      setAllBandQ(activeEq, qValue);
    }
    void saveSettings();
  };

  const updateLowCut = () => {
    if (!lowCutSlider || !lowCutToggle) {
      return;
    }
    lowCutHz = Number(lowCutSlider.value);
    lowCutEnabled = Boolean(lowCutToggle.checked);
    if (lowCutValue) {
      lowCutValue.textContent = `${lowCutHz} Hz`;
    }
    if (activeEq) {
      setLowCut(activeEq, lowCutHz, lowCutEnabled);
    }
    void saveSettings();
  };

  const updateHighCut = () => {
    if (!highCutSlider || !highCutToggle) {
      return;
    }
    highCutHz = Number(highCutSlider.value);
    highCutEnabled = Boolean(highCutToggle.checked);
    if (highCutValue) {
      const label = highCutHz >= 1000 ? `${(highCutHz / 1000).toFixed(1)} kHz` : `${highCutHz} Hz`;
      highCutValue.textContent = label;
    }
    if (activeEq) {
      setHighCut(activeEq, highCutHz, highCutEnabled);
    }
    void saveSettings();
  };

  const updateStereoMode = () => {
    stereoMode = monoToggle?.checked ? "mono" : "stereo";
    if (stereoRouter) {
      stereoRouter.setMono(stereoMode === "mono");
    }
    void saveSettings();
  };

  const startMeterLoop = () => {
    if (!inputAnalyser || !outputAnalyser) {
      return;
    }
    const render = () => {
      if (inputAnalyser && inputMeter && inputMeterValue) {
        const reading = sampleMeter(inputAnalyser);
        inputMeter.style.height = `${Math.min(100, reading.rms * 140)}%`;
        inputMeterValue.textContent = dbFromLinear(reading.peak);
      }
      if (outputAnalyser && outputMeter && outputMeterValue) {
        const reading = sampleMeter(outputAnalyser);
        outputMeter.style.height = `${Math.min(100, reading.rms * 140)}%`;
        outputMeterValue.textContent = dbFromLinear(reading.peak);
      }
      window.requestAnimationFrame(render);
    };
    render();
  };

  const drawResponse = (gains: number[]) => {
    if (!responseCanvas) {
      return;
    }
    const context = responseCanvas.getContext("2d");
    if (!context) {
      return;
    }

    const width = responseCanvas.width;
    const height = responseCanvas.height;
    const padding = 14;
    const minDb = -12;
    const maxDb = 12;
    const minLog = Math.log10(frequencies[0]);
    const maxLog = Math.log10(frequencies[frequencies.length - 1]);

    context.clearRect(0, 0, width, height);
    context.fillStyle = "#0b121a";
    context.fillRect(0, 0, width, height);

    context.strokeStyle = "rgba(255, 255, 255, 0.08)";
    context.lineWidth = 1;
    const gridLines = 4;
    for (let i = 0; i <= gridLines; i += 1) {
      const y = padding + (i / gridLines) * (height - padding * 2);
      context.beginPath();
      context.moveTo(padding, y);
      context.lineTo(width - padding, y);
      context.stroke();
    }

    const zeroY = padding + ((maxDb - 0) / (maxDb - minDb)) * (height - padding * 2);
    context.strokeStyle = "rgba(255, 138, 61, 0.35)";
    context.beginPath();
    context.moveTo(padding, zeroY);
    context.lineTo(width - padding, zeroY);
    context.stroke();

    const points = frequencies.map((frequency, index) => {
      const logPosition = (Math.log10(frequency) - minLog) / (maxLog - minLog);
      const x = padding + logPosition * (width - padding * 2);
      const gain = gains[index] ?? 0;
      const clampedGain = Math.min(maxDb, Math.max(minDb, gain));
      const y = padding + ((maxDb - clampedGain) / (maxDb - minDb)) * (height - padding * 2);
      return { x, y };
    });

    context.strokeStyle = "#2dd4bf";
    context.lineWidth = 2;
    context.beginPath();
    points.forEach((point, index) => {
      if (index === 0) {
        context.moveTo(point.x, point.y);
        return;
      }
      const previous = points[index - 1];
      const midpointX = (previous.x + point.x) / 2;
      const midpointY = (previous.y + point.y) / 2;
      context.quadraticCurveTo(previous.x, previous.y, midpointX, midpointY);
    });
    const lastPoint = points[points.length - 1];
    if (lastPoint) {
      context.lineTo(lastPoint.x, lastPoint.y);
    }
    context.stroke();

    context.fillStyle = "#ff8a3d";
    points.forEach((point) => {
      context.beginPath();
      context.arc(point.x, point.y, 3, 0, Math.PI * 2);
      context.fill();
    });
  };

  const updateResponseGraph = () => {
    const gains = eqSliders.map((slider) => (isBypassed ? 0 : Number(slider.value)));
    drawResponse(gains);
  };

  const applyGains = (gains: number[]) => {
    const normalized = normalizeGains(gains, bandCount);
    eqSliders.forEach((slider, index) => {
      slider.value = normalized[index].toString();
    });
    updateEqValues();
    updateResponseGraph();
  };

  const applyPresetByName = (name: string) => {
    const gains = resolvePresetGains(
      name,
      customPresets,
      createPresetMap(DEFAULT_PRESETS, bandCount),
      bandCount
    );
    if (!gains) {
      return;
    }
    selectedPreset = name;
    if (presetSelect) {
      presetSelect.value = name;
    }
    applyGains(gains);
  };

  const drawWaveform = (analyser: AnalyserNode, canvasElement: HTMLCanvasElement) => {
    const context = canvasElement.getContext("2d");
    if (!context) {
      return () => undefined;
    }

    let rafId = 0;
    const render = () => {
      const data = sampleWaveform(analyser);
      context.clearRect(0, 0, canvasElement.width, canvasElement.height);
      context.fillStyle = "#0f1729";
      context.fillRect(0, 0, canvasElement.width, canvasElement.height);
      context.strokeStyle = "#6ee7b7";
      context.lineWidth = 2;
      context.beginPath();
      const sliceWidth = canvasElement.width / data.length;
      let x = 0;
      data.forEach((value, index) => {
        const v = value / 128;
        const y = (v * canvasElement.height) / 2;
        if (index === 0) {
          context.moveTo(x, y);
        } else {
          context.lineTo(x, y);
        }
        x += sliceWidth;
      });
      context.stroke();
      rafId = window.requestAnimationFrame(render);
    };

    render();
    return () => window.cancelAnimationFrame(rafId);
  };

  const populateInputs = async () => {
    if (!inputSelect || !navigator.mediaDevices) {
      return;
    }
    try {
      await ensureAudioPermissions(navigator.mediaDevices);
      const inputs = await listAudioInputs(navigator.mediaDevices);
      inputSelect.innerHTML = "";
      if (inputs.length === 0) {
        const option = document.createElement("option");
        option.value = "";
        option.textContent = "No audio inputs found";
        inputSelect.append(option);
      } else {
        inputs.forEach((input, index) => {
          const option = document.createElement("option");
          option.value = input.deviceId;
          option.textContent = input.label || `Input ${index + 1}`;
          inputSelect.append(option);
        });
      }
    } catch {
      if (statusText) {
        statusText.textContent = "Audio permissions denied or unavailable.";
      }
    }
  };

  refreshButton?.addEventListener("click", () => {
    void populateInputs();
  });

  bandStrip.addEventListener("input", (event) => {
    if (event.target instanceof HTMLInputElement && event.target.matches(".eq-band__slider")) {
      // Keep manual edits in 1 dB steps while allowing exact interpolated values on restore.
      event.target.value = `${Math.round(Number(event.target.value))}`;
      selectedPreset = null;
      if (presetSelect) {
        presetSelect.value = "";
      }
      updateEqValues();
      updateResponseGraph();
    }
  });

  bandStrip.addEventListener("keydown", (event) => {
    const slider = event.target;
    if (
      !(slider instanceof HTMLInputElement) ||
      !slider.matches(".eq-band__slider") ||
      slider.disabled
    )
      return;
    const delta = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[event.key];
    if (delta === undefined) return;
    event.preventDefault();
    const value = Number(slider.value);
    const next = delta > 0 ? Math.floor(value) + 1 : Math.ceil(value) - 1;
    slider.value = `${Math.max(-12, Math.min(12, next))}`;
    slider.dispatchEvent(new Event("input", { bubbles: true }));
  });

  const renderBands = (count: 10 | 30, gains: number[]) => {
    bandCount = count;
    frequencies = getEqFrequencies(count);
    bandStrip.innerHTML = renderEqSliders(frequencies);
    eqSliders = Array.from(bandStrip.querySelectorAll<HTMLInputElement>(".eq-band__slider"));
    eqValueLabels = Array.from(bandStrip.querySelectorAll<HTMLElement>(".eq-band__value"));
    eqSliders.forEach((slider) => {
      slider.disabled = isBypassed;
    });
    bandCountSelect.value = `${count}`;
    presetSaveNote.hidden = count !== 30;
    applyGains(gains);
  };

  bandCountSelect.addEventListener("change", () => {
    const count = normalizeBandCount(Number(bandCountSelect.value));
    if (count === bandCount) return;
    const gains = resampleGains(
      eqSliders.map((slider) => Number(slider.value)),
      frequencies,
      getEqFrequencies(count)
    );
    try {
      // Synchronous preparation and commit serialize even rapid change events.
      if (activeEq && inputAnalyser && masterGain) {
        activeEq = replaceEqualizer(
          activeEq,
          inputAnalyser,
          masterGain,
          {
            frequencies: getEqFrequencies(count),
            q: qValue,
            lowCutEnabled,
            lowCutFrequency: lowCutHz,
            highCutEnabled,
            highCutFrequency: highCutHz
          },
          isBypassed ? gains.map(() => 0) : gains
        );
      }
      selectedPreset = null;
      if (presetSelect) presetSelect.value = "";
      renderBands(count, gains);
      modeError.hidden = true;
    } catch {
      bandCountSelect.value = `${bandCount}`;
      modeError.textContent =
        "Could not switch EQ bands. The previous mode is still active; try again.";
      modeError.hidden = false;
    }
  });

  masterSlider?.addEventListener("input", () => {
    updateMaster();
    void saveSettings();
  });

  qSlider?.addEventListener("input", updateQValue);
  lowCutSlider?.addEventListener("input", updateLowCut);
  lowCutToggle?.addEventListener("change", updateLowCut);
  highCutSlider?.addEventListener("input", updateHighCut);
  highCutToggle?.addEventListener("change", updateHighCut);
  monoToggle?.addEventListener("change", updateStereoMode);

  bypassToggle?.addEventListener("change", () => {
    isBypassed = Boolean(bypassToggle.checked);
    if (bypassStatus) {
      bypassStatus.textContent = isBypassed ? "EQ Bypassed" : "EQ Active";
      bypassStatus.classList.toggle("status-pill--muted", !isBypassed);
    }
    eqSliders.forEach((slider) => {
      slider.disabled = isBypassed;
    });
    if (activeEq) {
      const eq = activeEq;
      if (isBypassed) {
        eq.bands.forEach((_, index) => setBandGain(eq, index, 0));
      } else {
        updateEqValues();
      }
    }
    updateResponseGraph();
    void saveSettings();
  });

  presetButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const presetName = button.dataset.preset;
      if (!presetName) {
        return;
      }
      applyPresetByName(presetName);
    });
  });

  savePresetButton?.addEventListener("click", () => {
    const name = presetNameInput?.value.trim();
    if (!name) {
      return;
    }
    customPresets = {
      ...customPresets,
      [name]: resampleGains(
        eqSliders.map((slider) => Number(slider.value)),
        frequencies,
        DEFAULT_EQ_FREQUENCIES
      )
    };
    selectedPreset = name;
    updatePresetSelectOptions();
    if (presetNameInput) {
      presetNameInput.value = "";
    }
    void saveSettings();
  });

  loadPresetButton?.addEventListener("click", () => {
    const name = presetSelect?.value;
    if (!name) {
      return;
    }
    applyPresetByName(name);
  });

  resetFlatButton?.addEventListener("click", () => {
    selectedPreset = "Flat";
    if (presetSelect) {
      presetSelect.value = "Flat";
    }
    applyGains(new Array(bandCount).fill(0));
  });

  const loadPersistedSettings = async () => {
    if (!ralphApi?.eqSettings) {
      updatePresetSelectOptions();
      return;
    }
    try {
      const stored = await ralphApi.eqSettings.get();
      const storedBandCount = normalizeBandCount(stored?.bandCount);
      const gains = normalizeGains(stored?.gains ?? [], storedBandCount);
      customPresets = stored?.customPresets ?? {};
      selectedPreset = stored?.selectedPreset ?? null;
      isBypassed = Boolean(stored?.bypassed ?? false);
      qValue = stored?.qValue ?? 1;
      lowCutEnabled = Boolean(stored?.lowCutEnabled ?? false);
      highCutEnabled = Boolean(stored?.highCutEnabled ?? false);
      lowCutHz = Number(stored?.lowCutHz ?? 80);
      highCutHz = Number(stored?.highCutHz ?? 16000);
      stereoMode = stored?.stereoMode === "mono" ? "mono" : "stereo";
      if (bypassToggle) {
        bypassToggle.checked = isBypassed;
      }
      if (bypassStatus) {
        bypassStatus.textContent = isBypassed ? "EQ Bypassed" : "EQ Active";
        bypassStatus.classList.toggle("status-pill--muted", !isBypassed);
      }
      eqSliders.forEach((slider) => {
        slider.disabled = isBypassed;
      });
      if (masterSlider) {
        masterSlider.value = `${Number(stored?.masterDb ?? 0)}`;
      }
      if (qSlider) {
        qSlider.value = `${qValue}`;
      }
      if (qValueLabel) {
        qValueLabel.textContent = qValue.toFixed(1);
      }
      if (lowCutToggle) {
        lowCutToggle.checked = lowCutEnabled;
      }
      if (lowCutSlider) {
        lowCutSlider.value = `${lowCutHz}`;
      }
      if (lowCutValue) {
        lowCutValue.textContent = `${lowCutHz} Hz`;
      }
      if (highCutToggle) {
        highCutToggle.checked = highCutEnabled;
      }
      if (highCutSlider) {
        highCutSlider.value = `${highCutHz}`;
      }
      if (highCutValue) {
        const label =
          highCutHz >= 1000 ? `${(highCutHz / 1000).toFixed(1)} kHz` : `${highCutHz} Hz`;
        highCutValue.textContent = label;
      }
      if (monoToggle) {
        monoToggle.checked = stereoMode === "mono";
      }
      updatePresetSelectOptions();
      renderBands(storedBandCount, gains);
      updateMaster();
      updateQValue();
      updateLowCut();
      updateHighCut();
      updateStereoMode();
    } catch {
      updatePresetSelectOptions();
      if (statusText)
        statusText.textContent =
          "Could not load settings. Restart to retry; stored settings were preserved.";
      return false;
    }
    return true;
  };

  void populateInputs();
  updateEqValues();
  updateMaster();
  updateResponseGraph();
  updateQValue();
  updateLowCut();
  updateHighCut();
  updateStereoMode();
  // Lock controls while restoring so neither defaults nor early edits overwrite stored settings.
  const initialControls = Array.from(
    root.querySelectorAll<HTMLInputElement | HTMLButtonElement | HTMLSelectElement>(
      "input, button, select"
    )
  );
  initialControls.forEach((control) => {
    control.disabled = true;
  });
  const settingsLoaded = loadPersistedSettings().then((loaded) => {
    initialControls.forEach((control) => {
      control.disabled = false;
    });
    eqSliders.forEach((slider) => {
      slider.disabled = isBypassed;
    });
    settingsReady = loaded !== false;
  });

  startButton?.addEventListener("click", () => {
    const AudioContextConstructor =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextConstructor) {
      if (statusText) {
        statusText.textContent = "AudioContext not supported.";
      }
      return;
    }

    if (!navigator.mediaDevices) {
      if (statusText) {
        statusText.textContent = "MediaDevices not supported.";
      }
      return;
    }

    const startAudio = async () => {
      await settingsLoaded;
      try {
        const context = new AudioContextConstructor();
        const deviceId = inputSelect?.value || undefined;
        const stream = await requestAudioInputStream(navigator.mediaDevices, deviceId);
        const source = context.createMediaStreamSource(stream);
        const eqGraph = createEqualizer(context, {
          frequencies,
          q: qValue,
          initialGain: 0,
          lowCutEnabled,
          lowCutFrequency: lowCutHz,
          highCutEnabled,
          highCutFrequency: highCutHz
        });
        const eqInput = eqGraph.input as unknown as AudioNode;
        const eqOutput = eqGraph.output as unknown as AudioNode;
        activeEq = eqGraph;
        setAllBandQ(eqGraph, qValue);
        eqSliders.forEach((slider, index) => {
          if (!isBypassed) {
            setBandGain(eqGraph, index, Number(slider.value));
          }
        });
        const inputMeterAnalyser = createAnalyser(context);
        source.connect(inputMeterAnalyser);
        inputMeterAnalyser.connect(eqInput);
        inputAnalyser = inputMeterAnalyser;
        const analyser = createAnalyser(context);
        const master = context.createGain();
        master.gain.value = dbToGain(Number(masterSlider?.value ?? 0));
        masterGain = master;
        eqOutput.connect(master);
        stereoRouter = createStereoMonoRouter(context);
        stereoRouter.setMono(stereoMode === "mono");
        master.connect(stereoRouter.input as unknown as AudioNode);
        stereoRouter.output.connect(analyser);
        outputAnalyser = analyser;
        routeToOutput(analyser, context);

        if (canvas) {
          drawWaveform(analyser, canvas);
        }
        startMeterLoop();

        if (statusText) {
          statusText.textContent = "Audio engine running.";
        }
        if (outputText) {
          outputText.textContent = "Output: Default system device (Web Audio destination)";
        }
      } catch {
        if (statusText) {
          statusText.textContent = "Failed to start audio input.";
        }
      }
    };

    void startAudio();
  });
}
