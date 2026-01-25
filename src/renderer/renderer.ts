import { createEqualizer, DEFAULT_EQ_FREQUENCIES } from "./audio/eq";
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

  void populateInputs();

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
        source.connect(eqInput);
        const analyser = createAnalyser(context);
        eqOutput.connect(analyser);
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
