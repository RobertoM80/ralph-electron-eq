/** Loads the real renderer against stubbed browser audio APIs. */
import { DEFAULT_EQ_SETTINGS, type EqSettings } from "../src/shared/eqSettings";

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const gains = () =>
  Array.from(document.querySelectorAll<HTMLInputElement>(".eq-band__slider"), (s) =>
    Number(s.value)
  );
const preset = (name: string) =>
  document.querySelector<HTMLButtonElement>(`[data-preset="${name}"]`)!;

class StubNode extends EventTarget {
  gain = { value: 1 };
  frequency = { value: 0 };
  Q = { value: 0 };
  frequencyBinCount = 4;
  fftSize = 8;
  connect = jest.fn();
  getFrequencyResponse = (_hz: Float32Array, magnitude: Float32Array) => void magnitude.fill(1);
  getFloatTimeDomainData = (buffer: Float32Array) => void buffer.fill(0.5);
  getByteFrequencyData = jest.fn();
}

let contexts: StubContext[] = [];
class StubContext {
  destination = {};
  sampleRate = 48000;
  close = jest.fn(async () => undefined);
  createGain = () => new StubNode();
  createBiquadFilter = () => new StubNode();
  createAnalyser = () => new StubNode();
  createChannelSplitter = () => new StubNode();
  createChannelMerger = () => new StubNode();
  createMediaStreamSource = () => new StubNode();
}

let set: jest.Mock;
let getUserMedia: jest.Mock;
let track: EventTarget & { stop: jest.Mock };

const loadRenderer = async (stored: Partial<EqSettings> = {}) => {
  jest.resetModules();
  document.body.innerHTML = '<div id="app"></div>';
  contexts = [];
  set = jest.fn(async () => undefined);
  track = Object.assign(new EventTarget(), { stop: jest.fn() });
  getUserMedia = jest.fn(async () => ({ getTracks: () => [track], getAudioTracks: () => [track] }));
  Object.assign(window, {
    ralph: { eqSettings: { get: async () => ({ ...DEFAULT_EQ_SETTINGS, ...stored }), set } },
    OfflineAudioContext: StubContext,
    AudioContext: class extends StubContext {
      constructor() {
        super();
        contexts.push(this);
      }
    },
    ResizeObserver: class {
      observe = jest.fn();
    }
  });
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: Object.assign(new EventTarget(), {
      getUserMedia,
      enumerateDevices: async () => [{ kind: "audioinput", deviceId: "mic", label: "Mic" }]
    })
  });
  await import("../src/renderer/renderer");
  await flush();
};

describe("renderer", () => {
  beforeEach(() => {
    HTMLCanvasElement.prototype.getContext = jest.fn().mockReturnValue(null);
  });

  it("restores saved settings and does not overwrite them at startup", async () => {
    const mine = new Array(30).fill(2);
    await loadRenderer({
      gains: mine,
      masterDb: -6,
      qValue: 3,
      lowCutEnabled: true,
      lowCutHz: 120,
      highCutHz: 9000,
      stereoMode: "mono",
      selectedPreset: "Mine",
      customPresets: { Mine: mine }
    });

    expect(set).not.toHaveBeenCalled();
    expect(gains()).toEqual(mine);
    expect(el<HTMLInputElement>("master-volume").value).toBe("-6");
    expect(el<HTMLInputElement>("q-factor").value).toBe("3");
    expect(el<HTMLInputElement>("low-cut-toggle").checked).toBe(true);
    expect(el<HTMLInputElement>("low-cut-frequency").value).toBe("120");
    expect(el<HTMLInputElement>("high-cut-frequency").value).toBe("9000");
    expect(el<HTMLInputElement>("mono-toggle").checked).toBe(true);
    expect(el<HTMLSelectElement>("preset-select").value).toBe("Mine");
  });

  it("applies built-in presets across all 30 bands", async () => {
    await loadRenderer();
    preset("Rock").click();

    expect(gains()).toHaveLength(30);
    expect(gains()[1]).toBe(4);
    expect(gains()[28]).toBe(5);
    expect(preset("Rock").getAttribute("aria-pressed")).toBe("true");
    expect(set).toHaveBeenLastCalledWith(expect.objectContaining({ selectedPreset: "Rock" }));
  });

  it("repairs a stored built-in preset that only covered the first 10 bands", async () => {
    await loadRenderer({ selectedPreset: "Rock", gains: [4, 3, 2, 1, 0, 1, 2, 3, 4, 5] });
    expect(gains()[28]).toBe(5);
  });

  it("applies while dragging but saves only on release", async () => {
    await loadRenderer();
    const slider = document.querySelector<HTMLInputElement>(".eq-band__slider")!;
    slider.value = "3";
    slider.dispatchEvent(new Event("input", { bubbles: true }));
    expect(document.querySelector(".eq-band__value")!.textContent).toBe("+3.0");
    expect(set).not.toHaveBeenCalled();
    slider.dispatchEvent(new Event("change", { bubbles: true }));
    expect(set).toHaveBeenCalledTimes(1);
    expect(set.mock.calls[0][0].gains[0]).toBe(3);
  });

  it("saves a named preset and refuses built-in names", async () => {
    await loadRenderer();
    const name = el<HTMLInputElement>("preset-name");
    const type = (value: string) => {
      name.value = value;
      name.dispatchEvent(new Event("input", { bubbles: true }));
    };

    type("rock");
    el("save-preset").click();
    expect(set).not.toHaveBeenCalled();

    type("Mine");
    el("save-preset").click();
    expect(set.mock.calls[0][0].customPresets).toHaveProperty("Mine");
    expect(el<HTMLSelectElement>("preset-select").value).toBe("Mine");
    type("Mine");
    expect(el("save-preset").textContent).toBe("Replace preset");
  });

  it("deletes a saved preset and can bring it back", async () => {
    const mine = new Array(30).fill(2);
    await loadRenderer({ gains: mine, selectedPreset: "Mine", customPresets: { Mine: mine } });
    const button = el<HTMLButtonElement>("delete-preset");
    expect(button.hidden).toBe(false);

    button.click();
    expect(set.mock.lastCall[0]).toMatchObject({ customPresets: {}, selectedPreset: null });
    expect(button.hidden).toBe(true);
    expect(gains()).toEqual(mine);

    el("save-preset").click();
    expect(set.mock.lastCall[0].customPresets).toEqual({ Mine: mine });

    preset("Rock").click();
    expect(button.hidden).toBe(true);
  });

  it("runs one audio engine at a time and releases the input on stop", async () => {
    await loadRenderer();
    const start = el<HTMLButtonElement>("start-audio");
    start.click();
    start.click();
    await flush();
    expect(contexts).toHaveLength(1);
    expect(start.textContent).toBe("Stop audio");

    track.stop.mockClear();
    start.click();
    expect(contexts[0].close).toHaveBeenCalled();
    expect(track.stop).toHaveBeenCalled();
    expect(start.textContent).toBe("Start audio");
  });

  it("explains a blocked microphone and an unplugged input", async () => {
    await loadRenderer();
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    getUserMedia.mockRejectedValueOnce(new DOMException("no", "NotAllowedError"));
    el("start-audio").click();
    await flush();
    expect(el("audio-status").textContent).toMatch(/access is blocked/);

    el("start-audio").click();
    await flush();
    track.dispatchEvent(new Event("ended"));
    navigator.mediaDevices.dispatchEvent(new Event("devicechange"));
    await flush();
    expect(el("audio-status").textContent).toMatch(/disconnected/);
    expect(el("start-audio").textContent).toBe("Start audio");
  });
});
