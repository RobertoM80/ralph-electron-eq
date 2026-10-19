import { fireEvent, screen, waitFor } from "@testing-library/dom";
import { DEFAULT_EQ_SETTINGS, type EqSettings } from "../src/shared/eqSettings";
import { DEFAULT_EQ_FREQUENCIES, THIRTY_BAND_FREQUENCIES } from "../src/renderer/audio/eq";
import { resampleGains } from "../src/renderer/audio/presets";
import { TestAudioContext, TestAudioNode } from "./helpers/audioContext";

const responseContext = {
  clearRect: jest.fn(),
  fillRect: jest.fn(),
  beginPath: jest.fn(),
  moveTo: jest.fn(),
  lineTo: jest.fn(),
  quadraticCurveTo: jest.fn(),
  arc: jest.fn(),
  stroke: jest.fn(),
  fill: jest.fn()
};
const sliders = () => Array.from(document.querySelectorAll<HTMLInputElement>(".eq-band__slider"));
const lastSaved = (save: jest.Mock): EqSettings => save.mock.calls[save.mock.calls.length - 1][0];
const selectMode = (count: number) =>
  fireEvent.change(screen.getByLabelText("EQ bands"), { target: { value: `${count}` } });

async function mount(
  stored: Promise<EqSettings> | (() => Promise<EqSettings>) = Promise.resolve(DEFAULT_EQ_SETTINGS),
  waitForSettings = true
) {
  jest.resetModules();
  document.body.innerHTML = '<div id="app"></div>';
  const save = jest.fn().mockResolvedValue(undefined);
  const get = jest.fn(typeof stored === "function" ? stored : () => stored);
  Object.defineProperty(window, "ralph", {
    configurable: true,
    // The test bridge is replaced between mounts, unlike Electron's read-only bridge.
    writable: true,
    value: { eqSettings: { get, set: save } }
  });
  // Cold module loading in CI can cross an event-loop turn before settings are requested.
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
  await import("../src/renderer/renderer");
  expect(get).toHaveBeenCalledTimes(1);
  if (waitForSettings) {
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Start Audio Engine" })).toBeEnabled()
    );
  }
  return save;
}

describe("renderer band modes and persisted settings", () => {
  let capture: jest.Mock;
  beforeEach(() => {
    jest.restoreAllMocks();
    TestAudioContext.instances = [];
    jest.clearAllMocks();
    jest
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockReturnValue(responseContext as unknown as CanvasRenderingContext2D);
    jest.spyOn(window, "requestAnimationFrame").mockReturnValue(1);
    Object.defineProperty(window, "AudioContext", { configurable: true, value: TestAudioContext });
    const stream = { getTracks: () => [{ stop: jest.fn() }] };
    capture = jest.fn().mockResolvedValue(stream);
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: capture,
        enumerateDevices: jest
          .fn()
          .mockResolvedValue([{ deviceId: "mic", label: "Microphone", kind: "audioinput" }])
      }
    });
  });
  afterEach(() => {
    jest.restoreAllMocks();
    Reflect.deleteProperty(window, "ralph");
  });

  it("renders labelled 10/30 controls, exact labels and contiguous faders with fresh handlers and plotting", async () => {
    const save = await mount();
    expect(sliders()).toHaveLength(10);
    expect(screen.getByLabelText("32Hz gain")).toHaveAttribute("data-band", "0");
    const removed = sliders()[0];
    responseContext.arc.mockClear();
    selectMode(30);
    expect(screen.getByLabelText("EQ bands")).toHaveValue("30");
    expect(sliders()).toHaveLength(30);
    expect(sliders().map((slider) => slider.dataset.band)).toEqual(
      Array.from({ length: 30 }, (_, i) => `${i}`)
    );
    for (const label of ["25Hz", "31Hz", "1.25kHz", "3.15kHz", "12.5kHz", "20kHz"]) {
      expect(screen.getByLabelText(`${label} gain`)).toBeEnabled();
    }
    expect(responseContext.arc).toHaveBeenCalledTimes(30);
    const x1250 = 14 + (Math.log10(1250 / 25) / Math.log10(20000 / 25)) * (760 - 28);
    expect(responseContext.arc.mock.calls[17][0]).toBeCloseTo(x1250, 6);
    fireEvent.input(sliders()[29], { target: { value: "5" } });
    expect(lastSaved(save).gains[29]).toBe(5);
    const writes = save.mock.calls.length;
    fireEvent.input(removed, { target: { value: "12" } });
    expect(save).toHaveBeenCalledTimes(writes);
    fireEvent.keyDown(sliders()[29], { key: "ArrowDown" });
    expect(lastSaved(save).gains[29]).toBe(4);
    selectMode(10);
    expect(sliders()).toHaveLength(10);
    expect(screen.getByLabelText("32Hz gain")).toBeEnabled();
    expect(sliders()[9]).toHaveAttribute("data-band", "9");
  });

  it("loads built-in and saved presets by frequency and saves only ten sampled values with a warning", async () => {
    const custom = { Saved: [0, 6, 3, 2, 1, 0, -1, -2, -3, -4] };
    const save = await mount(Promise.resolve({ ...DEFAULT_EQ_SETTINGS, customPresets: custom }));
    selectMode(30);
    expect(screen.getByText(/Presets save 10 values/)).toBeVisible();
    fireEvent.change(screen.getByLabelText("Load preset"), { target: { value: "Saved" } });
    fireEvent.click(screen.getByRole("button", { name: "Load" }));
    expect(Number((screen.getByLabelText("50Hz gain") as HTMLInputElement).value)).toBeCloseTo(
      3.863137,
      5
    );
    expect(lastSaved(save).gains[3]).toBeCloseTo(3.863137, 5);
    fireEvent.input(screen.getByLabelText("40Hz gain"), { target: { value: "12" } });
    const thirty = lastSaved(save).gains;
    fireEvent.input(screen.getByLabelText("Preset name"), { target: { value: "Fine edit" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(lastSaved(save).customPresets["Fine edit"]).toEqual(
      resampleGains(thirty, THIRTY_BAND_FREQUENCIES, DEFAULT_EQ_FREQUENCIES)
    );
    expect(lastSaved(save).customPresets["Fine edit"]).toHaveLength(10);
    expect(lastSaved(save).customPresets.Saved).toEqual(custom.Saved);
    selectMode(10);
    expect(lastSaved(save).gains).toEqual(
      resampleGains(thirty, THIRTY_BAND_FREQUENCIES, DEFAULT_EQ_FREQUENCIES)
    );
    fireEvent.click(screen.getByRole("button", { name: "Rock" }));
    expect(lastSaved(save).gains).toEqual([4, 3, 2, 1, 0, 1, 2, 3, 4, 5]);
    selectMode(30);
    fireEvent.click(screen.getByRole("button", { name: "Flat" }));
    expect(lastSaved(save).gains).toEqual(new Array(30).fill(0));
  });

  it("preserves fractional restored gains until a manual edit, which keeps the original 1 dB steps", async () => {
    const save = await mount(Promise.resolve({ ...DEFAULT_EQ_SETTINGS, gains: [3.863137] }));
    expect(Number(sliders()[0].value)).toBe(3.863137);
    fireEvent.keyDown(sliders()[0], { key: "ArrowUp" });
    expect(lastSaved(save).gains[0]).toBe(4);
    fireEvent.input(sliders()[0], { target: { value: "2.7" } });
    expect(lastSaved(save).gains[0]).toBe(3);
    selectMode(30);
    fireEvent.input(sliders()[29], { target: { value: "-2.7" } });
    expect(lastSaved(save).gains[29]).toBe(-3);
  });

  it("restores settings across an event-loop turn and replaces the bridge on each mount", async () => {
    const firstSave = await mount(
      () =>
        new Promise<EqSettings>((resolve) => {
          setTimeout(() => resolve({ ...DEFAULT_EQ_SETTINGS, gains: [4] }), 0);
        })
    );
    expect(Number(sliders()[0].value)).toBe(4);
    expect(firstSave).not.toHaveBeenCalled();
    const secondSave = await mount(
      () =>
        new Promise<EqSettings>((resolve) => {
          setTimeout(
            () => resolve({ ...DEFAULT_EQ_SETTINGS, bandCount: 30, gains: new Array(30).fill(-2) }),
            0
          );
        })
    );
    expect(sliders()).toHaveLength(30);
    expect(Number(sliders()[29].value)).toBe(-2);
    fireEvent.input(sliders()[29], { target: { value: "3" } });
    expect(lastSaved(secondSave).gains[29]).toBe(3);
    expect(firstSave).not.toHaveBeenCalled();
    const failedSave = await mount(
      () =>
        new Promise<EqSettings>((_resolve, reject) => {
          setTimeout(() => reject(new Error("delayed read failed")), 0);
        })
    );
    expect(screen.getByText(/Could not load settings/)).toBeVisible();
    selectMode(30);
    expect(failedSave).not.toHaveBeenCalled();
  });

  it.each([undefined, 20, "30", null])(
    "restores legacy/unsupported mode %s as ten bands",
    async (bandCount) => {
      const legacy = { ...DEFAULT_EQ_SETTINGS, gains: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], bandCount };
      const save = await mount(Promise.resolve(legacy as EqSettings));
      expect(sliders()).toHaveLength(10);
      expect(sliders().map((slider) => Number(slider.value))).toEqual(legacy.gains);
      expect(save).not.toHaveBeenCalled();
      fireEvent.input(sliders()[0], { target: { value: "-2" } });
      expect(lastSaved(save).bandCount).toBe(10);
    }
  );

  it("waits for delayed restoration without writes and round trips thirty-band settings", async () => {
    let restore!: (settings: EqSettings) => void;
    const pending = new Promise<EqSettings>((resolve) => {
      restore = resolve;
    });
    const stored: EqSettings = {
      ...DEFAULT_EQ_SETTINGS,
      bandCount: 30,
      gains: Array.from({ length: 30 }, (_, i) => i / 3 - 5),
      masterDb: -4,
      qValue: 2.2,
      lowCutEnabled: true,
      lowCutHz: 95,
      highCutEnabled: true,
      highCutHz: 12500,
      stereoMode: "mono",
      bypassed: true,
      selectedPreset: "Saved",
      customPresets: { Saved: new Array(10).fill(2) }
    };
    const save = await mount(pending, false);
    expect(save).not.toHaveBeenCalled();
    expect(screen.getByLabelText("EQ bands")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Start Audio Engine" })).toBeDisabled();
    restore(stored);
    await waitFor(() => expect(screen.getByLabelText("EQ bands")).toBeEnabled());
    expect(save).not.toHaveBeenCalled();
    expect(sliders()).toHaveLength(30);
    expect(sliders().every((slider) => slider.disabled)).toBe(true);
    expect(sliders().map((slider) => Number(slider.value))).toEqual(stored.gains);
    expect(screen.getByLabelText("Master volume")).toHaveValue("-4");
    expect(screen.getByLabelText("EQ bands")).toBeEnabled();
    fireEvent.input(screen.getByLabelText("Master volume"), { target: { value: "-3" } });
    expect(lastSaved(save)).toEqual({ ...stored, masterDb: -3 });
    const restarted = await mount(Promise.resolve(lastSaved(save)));
    expect(restarted).not.toHaveBeenCalled();
    expect(screen.getByLabelText("EQ bands")).toHaveValue("30");
    expect(sliders().map((slider) => Number(slider.value))).toEqual(stored.gains);
    expect(screen.getByLabelText("Master volume")).toHaveValue("-3");
    expect(screen.getByLabelText("Load preset")).toHaveValue("Saved");
  });

  it("preserves stored data when loading fails and reports save failures", async () => {
    const save = await mount(() => Promise.reject(new Error("read failed")));
    expect(screen.getByText(/Could not load settings/)).toBeVisible();
    selectMode(30);
    expect(save).not.toHaveBeenCalled();
    const workingSave = await mount();
    workingSave.mockRejectedValueOnce(new Error("disk full"));
    selectMode(30);
    await waitFor(() => expect(screen.getByText(/Could not save settings/)).toBeVisible());
    expect(sliders()).toHaveLength(30);
  });

  it("switches live without recapture, preserves audio controls and rolls back an allocation failure", async () => {
    const save = await mount(
      Promise.resolve({
        ...DEFAULT_EQ_SETTINGS,
        gains: new Array(10).fill(3),
        qValue: 2.2,
        masterDb: -6,
        lowCutEnabled: true,
        lowCutHz: 95,
        highCutEnabled: true,
        highCutHz: 12500,
        stereoMode: "mono"
      })
    );
    fireEvent.click(screen.getByRole("button", { name: "Start Audio Engine" }));
    await waitFor(() => expect(screen.getByText("Audio engine running.")).toBeVisible());
    const context = TestAudioContext.instances[0];
    const source = context.analysers[0];
    const previousInput = [...source.connections][0];
    const master = [...context.filters[1].connections][0].connections.values().next()
      .value as TestAudioNode;
    const captureCount = capture.mock.calls.length;
    const retirement = context.nodes.slice(0, 14);
    selectMode(30);
    expect(sliders()).toHaveLength(30);
    expect(source.connections.size).toBe(1);
    expect(source.connections.has(previousInput)).toBe(false);
    expect(retirement.every((node) => node.connections.size === 0)).toBe(true);
    const thirtyFilters = context.filters.slice(12);
    expect(thirtyFilters[0].type).toBe("highpass");
    expect(thirtyFilters[0].frequency.value).toBe(95);
    expect(thirtyFilters[1].frequency.value).toBe(12500);
    expect(
      thirtyFilters.slice(2).every((filter) => filter.gain.value === 3 && filter.Q.value === 2.2)
    ).toBe(true);
    expect(master.gain.value).toBeCloseTo(Math.pow(10, -6 / 20));
    const masterConnections = new Set(master.connections);
    const thirtyInput = [...source.connections][0];
    context.failFilterAt = context.filters.length + 3;
    const writes = save.mock.calls.length;
    selectMode(10);
    expect(screen.getByRole("alert")).toHaveTextContent(/previous mode is still active/);
    expect(screen.getByLabelText("EQ bands")).toHaveValue("30");
    expect(sliders()).toHaveLength(30);
    expect(source.connections).toEqual(new Set([thirtyInput]));
    expect(save).toHaveBeenCalledTimes(writes);
    context.failFilterAt = -1;
    fireEvent.click(screen.getByLabelText("Bypass EQ"));
    for (const count of [10, 30, 10, 30]) selectMode(count);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(source.connections.size).toBe(1);
    expect(context.filters.slice(-30).every((filter) => filter.gain.value === 0)).toBe(true);
    expect(lastSaved(save).gains).toEqual(new Array(30).fill(3));
    expect(master.connections).toEqual(masterConnections);
    expect(lastSaved(save).stereoMode).toBe("mono");
    expect(capture).toHaveBeenCalledTimes(captureCount);
    expect(TestAudioContext.instances).toHaveLength(1);
    fireEvent.click(screen.getByLabelText("Bypass EQ"));
    fireEvent.input(sliders()[29], { target: { value: "7" } });
    expect(context.filters[context.filters.length - 1].gain.value).toBe(7);
    expect(context.filters.slice(-30, -1).every((filter) => filter.gain.value === 3)).toBe(true);
  });
});
