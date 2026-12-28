/** Loads the real renderer against stubbed browser audio APIs. */
import { DEFAULT_EQ_SETTINGS, type EqSettings } from "../src/shared/eqSettings";

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const gains = () =>
  Array.from(document.querySelectorAll<HTMLInputElement>(".fader__slider"), (s) => Number(s.value));
const input = (control: HTMLInputElement | HTMLSelectElement, value: string) => {
  control.value = value;
  control.dispatchEvent(new Event("input", { bubbles: true }));
};
const release = (control: HTMLElement) =>
  control.dispatchEvent(new Event("change", { bubbles: true }));
const choosePreset = (name: string) => input(el<HTMLSelectElement>("preset-select"), name);
const lastSaved = (): EqSettings => set.mock.lastCall![0];

class StubNode extends EventTarget {
  type = "";
  gain = { value: 1 };
  threshold = { value: 0 };
  knee = { value: 0 };
  ratio = { value: 0 };
  attack = { value: 0 };
  release = { value: 0 };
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
  filters: StubNode[] = [];
  createBiquadFilter = () => {
    this.filters.push(new StubNode());
    return this.filters[this.filters.length - 1];
  };
  createAnalyser = () => new StubNode();
  createDynamicsCompressor = () => new StubNode();
  setSinkId = jest.fn(async () => undefined);
  createChannelSplitter = () => new StubNode();
  createChannelMerger = () => new StubNode();
  createMediaStreamSource = () => new StubNode();
}

const bridge = {
  setAudioState: jest.fn(),
  showWindow: jest.fn(),
  onUpdateReady: jest.fn(),
  installUpdate: jest.fn()
};
let set: jest.Mock;
let getUserMedia: jest.Mock;
let getDisplayMedia: jest.Mock;
let track: EventTarget & { stop: jest.Mock };

const loadRenderer = async (stored: Partial<EqSettings> = {}, platform = "linux") => {
  jest.resetModules();
  Object.values(bridge).forEach((mock) => mock.mockClear());
  localStorage.clear();
  document.body.innerHTML = '<div id="app"></div>';
  contexts = [];
  set = jest.fn(async () => undefined);
  track = Object.assign(new EventTarget(), { stop: jest.fn() });
  getDisplayMedia = jest.fn(async () => ({
    getTracks: () => [track],
    getAudioTracks: () => [track],
    getVideoTracks: () => []
  }));
  getUserMedia = jest.fn(async () => ({ getTracks: () => [track], getAudioTracks: () => [track] }));
  Object.assign(window, {
    bridge: {
      ...bridge,
      platform,
      eqSettings: { get: async () => ({ ...DEFAULT_EQ_SETTINGS, ...stored }), set }
    },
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
      getDisplayMedia,
      enumerateDevices: async () => [
        { kind: "audioinput", deviceId: "mic", label: "Mic" },
        { kind: "audiooutput", deviceId: "default", label: "Default - Speakers" },
        { kind: "audiooutput", deviceId: "spk", label: "Speakers" },
        { kind: "audiooutput", deviceId: "hp", label: "Headphones" }
      ]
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
    expect(el<HTMLInputElement>("low-cut-toggle").checked).toBe(true);
    expect(el<HTMLInputElement>("low-cut-frequency").value).toBe("120");
    expect(el<HTMLInputElement>("high-cut-frequency").value).toBe("9000");
    expect(el<HTMLInputElement>("mono-toggle").checked).toBe(true);
    expect(el<HTMLSelectElement>("preset-select").value).toBe("Mine");
  });

  it("applies built-in presets across all 30 bands", async () => {
    await loadRenderer();
    choosePreset("Rock");

    expect(gains()).toHaveLength(30);
    expect(gains()[1]).toBe(4);
    expect(gains()[28]).toBe(5);
    expect(el<HTMLSelectElement>("preset-select").value).toBe("Rock");
    expect(set).toHaveBeenLastCalledWith(expect.objectContaining({ selectedPreset: "Rock" }));
  });

  it("repairs a stored built-in preset that only covered the first 10 bands", async () => {
    await loadRenderer({ selectedPreset: "Rock", gains: [4, 3, 2, 1, 0, 1, 2, 3, 4, 5] });
    expect(gains()[28]).toBe(5);
  });

  it("switches between 10 and 30 bands without changing what a preset sounds like", async () => {
    const detailed = new Array(30).fill(0).map((_, band) => (band === 3 ? 6 : 0));
    await loadRenderer({ customPresets: { Detailed: detailed } });
    const show = (bands: number) =>
      document.querySelector<HTMLButtonElement>(`button[data-bands="${bands}"]`)!.click();
    choosePreset("Rock");
    const rock = gains();
    show(10);
    expect(gains()).toEqual(rock);
    expect(lastSaved()).toMatchObject({ bandCount: 10, selectedPreset: "Rock" });

    // 63 Hz and 125 Hz are shown; the two bands between them follow.
    input(document.querySelectorAll<HTMLInputElement>(".fader__slider")[4], "9");
    expect(gains().slice(4, 8)).toEqual([9, 6.7, 4.3, 2]);

    choosePreset("Detailed");
    expect(lastSaved()).toMatchObject({ bandCount: 30, gains: detailed });
    show(10);
    expect(lastSaved()).toMatchObject({ selectedPreset: null, gains: new Array(30).fill(0) });
    el("undo").click();
    expect(gains()).toEqual(detailed);
  });

  it("spreads settings from the old 10-band version over all 30 bands", async () => {
    await loadRenderer({ bandCount: 10, gains: [4, 3, 2, 1, 0, 1, 2, 3, 4, 5] });
    expect(gains()[1]).toBe(4);
    expect(gains()[28]).toBe(5);
  });

  it("applies while dragging but saves only on release", async () => {
    await loadRenderer();
    const slider = document.querySelector<HTMLInputElement>(".fader__slider")!;
    slider.value = "3";
    slider.dispatchEvent(new Event("input", { bubbles: true }));
    expect(document.querySelector(".fader__value")!.textContent).toBe("+3.0");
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

  it("deletes a saved preset, and undo brings it back", async () => {
    const mine = new Array(30).fill(2);
    await loadRenderer({ gains: mine, selectedPreset: "Mine", customPresets: { Mine: mine } });
    const button = el<HTMLButtonElement>("delete-preset");
    expect(button.hidden).toBe(false);

    button.click();
    expect(lastSaved()).toMatchObject({ customPresets: {}, selectedPreset: null });
    expect(button.hidden).toBe(true);

    el("undo").click();
    expect(lastSaved()).toMatchObject({ customPresets: { Mine: mine }, selectedPreset: "Mine" });
  });

  it("undoes and redoes finished actions only", async () => {
    await loadRenderer();
    const fader = document.querySelector<HTMLInputElement>(".fader__slider")!;
    expect(el<HTMLButtonElement>("undo").disabled).toBe(true);
    ["1", "2", "3"].forEach((value) => input(fader, value));
    release(fader);
    release(fader);
    choosePreset("Rock");

    el("undo").click();
    expect(gains()[0]).toBe(3);
    el("undo").click();
    expect(gains()[0]).toBe(0);
    expect(el<HTMLButtonElement>("undo").disabled).toBe(true);
    el("redo").click();
    el("redo").click();
    expect(gains()[0]).toBe(4);
    expect(el<HTMLButtonElement>("redo").disabled).toBe(true);
  });

  it("keeps two versions to compare", async () => {
    await loadRenderer();
    const version = (name: string) =>
      document.querySelector<HTMLButtonElement>(`[data-slot="${name}"]`)!.click();
    choosePreset("Rock");
    version("B");
    expect(gains()[1]).toBe(4);
    choosePreset("Flat");
    version("A");
    expect(gains()[1]).toBe(4);
    version("B");
    expect(gains()[1]).toBe(0);
  });

  it("edits parametric bands and saves them as a preset", async () => {
    await loadRenderer();
    document.querySelector<HTMLButtonElement>('button[data-mode="parametric"]')!.click();
    el("add-band").click();
    const gain = document.querySelector<HTMLInputElement>('[aria-label="Band 5 dB"]')!;
    input(gain, "6");
    release(gain);
    input(gain, "99");
    release(gain);
    expect(lastSaved().bands[4]).toEqual({ type: "peaking", frequency: 1000, gain: 6, q: 1 });

    const handle = document.querySelectorAll<HTMLButtonElement>(".handle")[4];
    handle.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
    expect(lastSaved().bands[4].gain).toBe(6.5);

    input(el<HTMLInputElement>("preset-name"), "Bright");
    el("save-preset").click();
    choosePreset("Rock");
    expect(lastSaved().mode).toBe("graphic");
    choosePreset("Bright");
    expect(lastSaved().mode).toBe("parametric");
    expect(lastSaved().bands[4].gain).toBe(6.5);

    handle.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true }));
    expect(lastSaved().bands).toHaveLength(4);
  });

  it("asks for a second output before muting the default one for computer sound", async () => {
    await loadRenderer({}, "win32");
    const source = el<HTMLSelectElement>("audio-input");
    const output = el<HTMLSelectElement>("audio-output");
    source.value = "system";
    release(source);
    for (const id of ["default", "spk"]) {
      output.value = id;
      release(output);
      el("start-audio").click();
      await flush();
      expect(getDisplayMedia).not.toHaveBeenCalled();
      expect(el("audio-status").textContent).toMatch(/another device: Speakers is muted/);
    }

    output.value = "hp";
    release(output);
    el("start-audio").click();
    await flush();
    expect(getDisplayMedia).toHaveBeenCalledTimes(1);
    expect(contexts[0].setSinkId).toHaveBeenCalledWith("hp");
  });

  it("runs one audio engine at a time and releases the input on stop", async () => {
    await loadRenderer();
    const start = el<HTMLButtonElement>("start-audio");
    start.click();
    start.click();
    await flush();
    expect(contexts).toHaveLength(1);
    expect(start.textContent).toBe("Stop");

    track.stop.mockClear();
    start.click();
    expect(contexts[0].close).toHaveBeenCalled();
    expect(track.stop).toHaveBeenCalled();
    expect(start.textContent).toBe("Start");
  });

  it("bypasses every band and both cut filters, then puts them back", async () => {
    await loadRenderer({ lowCutEnabled: true, highCutEnabled: true });
    choosePreset("Rock");
    el("start-audio").click();
    await flush();
    const filters = () => contexts[0].filters.map(({ type, gain }) => `${type} ${gain.value}`);
    const before = filters();
    expect(before.some((filter) => filter.startsWith("highpass"))).toBe(true);
    expect(before.some((filter) => filter.startsWith("lowpass"))).toBe(true);

    el("bypass-toggle").click();
    expect(filters().every((filter) => /^(peaking 0|allpass .*)$/.test(filter))).toBe(true);
    el("bypass-toggle").click();
    expect(filters()).toEqual(before);
  });

  it("explains a blocked microphone and an unplugged input", async () => {
    await loadRenderer();
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    getUserMedia.mockRejectedValueOnce(new DOMException("no", "NotAllowedError"));
    el("start-audio").click();
    await flush();
    expect(el("audio-status").textContent).toMatch(/is blocked/);

    el("start-audio").click();
    await flush();
    track.dispatchEvent(new Event("ended"));
    navigator.mediaDevices.dispatchEvent(new Event("devicechange"));
    await flush();
    expect(el("audio-status").textContent).toMatch(/disconnected/);
    expect(el("start-audio").textContent).toBe("Start");
  });

  it("keeps the tray informed and shows itself when a start from the tray fails", async () => {
    await loadRenderer();
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    el("start-audio").click();
    await flush();
    expect(bridge.setAudioState).toHaveBeenLastCalledWith({ running: true, bypassed: false });
    el("bypass-toggle").click();
    expect(bridge.setAudioState).toHaveBeenLastCalledWith({ running: true, bypassed: true });
    el("start-audio").click();
    expect(bridge.setAudioState).toHaveBeenLastCalledWith({ running: false, bypassed: true });
    expect(bridge.showWindow).not.toHaveBeenCalled();

    getUserMedia.mockRejectedValueOnce(new DOMException("no", "NotReadableError"));
    el("start-audio").click();
    await flush();
    expect(bridge.showWindow).toHaveBeenCalled();
  });

  it("offers an update only when one is ready", async () => {
    await loadRenderer();
    expect(el("install-update").hidden).toBe(true);
    bridge.onUpdateReady.mock.calls[0][0]("0.3.0");
    expect(el("install-update").hidden).toBe(false);
    el("install-update").click();
    expect(bridge.installUpdate).toHaveBeenCalled();
  });
});
