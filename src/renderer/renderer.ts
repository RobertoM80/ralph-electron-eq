import { createEqualizer, DEFAULT_EQ_FREQUENCIES } from "./audio/eq";

const root = document.getElementById("app");

const html = `
  <main style="font-family: 'Segoe UI', Tahoma, sans-serif; padding: 24px;">
    <h1 style="margin: 0 0 8px;">Ralph Electron EQ</h1>
    <p style="margin: 0 0 16px; color: #666;">Renderer is running and bundled with Webpack.</p>
    <button id="start-audio" style="padding: 8px 12px;">Start Audio Engine</button>
    <p id="audio-status" style="margin: 12px 0 0; color: #444;">Audio engine idle.</p>
  </main>
`;

if (root) {
  root.innerHTML = html;

  const startButton = document.getElementById("start-audio");
  const statusText = document.getElementById("audio-status");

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

    const context = new AudioContextConstructor();
    createEqualizer(context, { frequencies: DEFAULT_EQ_FREQUENCIES, q: 1, initialGain: 0 });

    if (statusText) {
      statusText.textContent = "Audio engine ready.";
    }
  });
}
