import {
  clampGain,
  createPresetMap,
  DEFAULT_PRESETS,
  normalizeGains,
  resolvePresetGains
} from "../src/renderer/audio/presets";

describe("preset helpers", () => {
  it("clamps gains within bounds", () => {
    expect(clampGain(20)).toBe(12);
    expect(clampGain(-20)).toBe(-12);
    expect(clampGain(3)).toBe(3);
    expect(clampGain(Number.NaN)).toBe(0);
  });

  it("normalizes gains to band count", () => {
    const normalized = normalizeGains([2, 4], 4);
    expect(normalized).toEqual([2, 4, 0, 0]);
  });

  it("creates preset maps with normalized gains", () => {
    const map = createPresetMap([{ name: "Test", gains: [30, -30] }], 3);
    expect(map.Test).toEqual([12, -12, 0]);
  });

  it("resolves custom presets before defaults", () => {
    const defaultMap = createPresetMap(DEFAULT_PRESETS, 10);
    const custom = { Flat: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3] };
    const gains = resolvePresetGains("Flat", custom, defaultMap, 10);
    expect(gains).toEqual(custom.Flat);
  });
});
