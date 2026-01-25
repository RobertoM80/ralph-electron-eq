import { createEqualizer, DEFAULT_EQ_FREQUENCIES, setBandGain, type EqGraph } from "./audio/eq";
import {
  createAnalyser,
  ensureAudioPermissions,
  listAudioInputs,
  requestAudioInputStream,
  routeToOutput,
  sampleWaveform
} from "./audio/io";
import { DEFAULT_PRESET_LABELS, renderAppLayout } from "./ui/layout";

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
  const eqSliders = Array.from(document.querySelectorAll<HTMLInputElement>(".eq-band__slider"));
  const eqValueLabels = Array.from(document.querySelectorAll<HTMLElement>(".eq-band__value"));
  const masterSlider = document.getElementById("master-volume") as HTMLInputElement | null;
  const masterValue = document.getElementById("master-value");
  const bypassToggle = document.getElementById("bypass-toggle") as HTMLInputElement | null;
  const bypassStatus = document.getElementById("bypass-status");

  let activeEq: EqGraph | null = null;
  let masterGain: GainNode | null = null;
  let isBypassed = false;

  const formatDb = (value: number) => `${value > 0 ? "+" : ""}${value} dB`;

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
    const minLog = Math.log10(DEFAULT_EQ_FREQUENCIES[0]);
    const maxLog = Math.log10(DEFAULT_EQ_FREQUENCIES[DEFAULT_EQ_FREQUENCIES.length - 1]);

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

    const points = DEFAULT_EQ_FREQUENCIES.map((frequency, index) => {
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

  eqSliders.forEach((slider) => {
    slider.addEventListener("input", () => {
      updateEqValues();
      updateResponseGraph();
    });
  });

  masterSlider?.addEventListener("input", () => {
    updateMaster();
  });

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
  });

  void populateInputs();
  updateEqValues();
  updateMaster();
  updateResponseGraph();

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
      try {
        const context = new AudioContextConstructor();
        const deviceId = inputSelect?.value || undefined;
        const stream = await requestAudioInputStream(navigator.mediaDevices, deviceId);
        const source = context.createMediaStreamSource(stream);
        const eqGraph = createEqualizer(context, {
          frequencies: DEFAULT_EQ_FREQUENCIES,
          q: 1,
          initialGain: 0
        });
        const eqInput = eqGraph.input as unknown as AudioNode;
        const eqOutput = eqGraph.output as unknown as AudioNode;
        activeEq = eqGraph;
        eqSliders.forEach((slider, index) => {
          if (!isBypassed) {
            setBandGain(eqGraph, index, Number(slider.value));
          }
        });
        source.connect(eqInput);
        const analyser = createAnalyser(context);
        const master = context.createGain();
        master.gain.value = dbToGain(Number(masterSlider?.value ?? 0));
        masterGain = master;
        eqOutput.connect(master);
        master.connect(analyser);
        routeToOutput(analyser, context);

        if (canvas) {
          drawWaveform(analyser, canvas);
        }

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
