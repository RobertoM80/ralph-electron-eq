import { createEqualizer, DEFAULT_EQ_FREQUENCIES } from "./audio/eq";
import {
  createAnalyser,
  ensureAudioPermissions,
  listAudioInputs,
  requestAudioInputStream,
  routeToOutput,
  sampleWaveform
} from "./audio/io";

const root = document.getElementById("app");

const html = `
  <main style="font-family: 'Avenir Next', 'Futura', 'Trebuchet MS', sans-serif; padding: 28px; max-width: 900px; margin: 0 auto;">
    <section style="background: linear-gradient(120deg, #f6f4ef 0%, #f1f7ff 100%); border-radius: 16px; padding: 24px; box-shadow: 0 16px 40px rgba(34, 46, 86, 0.08);">
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap;">
        <div>
          <h1 style="margin: 0 0 6px; letter-spacing: 0.4px;">Ralph Electron EQ</h1>
          <p style="margin: 0; color: #3a4b67;">Audio input, routing, and visualization.</p>
        </div>
        <span style="font-size: 12px; text-transform: uppercase; letter-spacing: 1.6px; color: #8b5f2a;">Prototype</span>
      </div>
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin-top: 20px;">
        <label style="display: flex; flex-direction: column; gap: 6px; font-size: 13px; color: #3a4b67;">
          Input source
          <select id="audio-input" style="padding: 8px 10px; border-radius: 10px; border: 1px solid #c9d5ea; background: #fff;"></select>
        </label>
        <button id="refresh-inputs" style="align-self: end; padding: 10px 14px; border-radius: 10px; border: none; background: #1c2e4a; color: #fff; cursor: pointer;">Refresh Inputs</button>
        <button id="start-audio" style="align-self: end; padding: 10px 14px; border-radius: 10px; border: none; background: #c87f3a; color: #fff; cursor: pointer;">Start Audio Engine</button>
      </div>
      <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-top: 16px;">
        <p id="audio-status" style="margin: 0; color: #3a4b67;">Audio engine idle.</p>
        <p id="audio-output" style="margin: 0; color: #60708b;">Output: Default system device</p>
      </div>
      <div style="margin-top: 18px; background: #0f1729; border-radius: 12px; padding: 16px;">
        <canvas id="audio-visualizer" width="840" height="180" style="width: 100%; height: 180px; display: block;"></canvas>
      </div>
    </section>
  </main>
`;

if (root) {
  root.innerHTML = html;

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
