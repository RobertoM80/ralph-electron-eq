import {
  clampGain,
  createPresetMap,
  DEFAULT_PRESETS,
  normalizeGains,
  resampleGains,
  resolvePresetGains
} from "../src/renderer/audio/presets";
import { DEFAULT_EQ_FREQUENCIES, THIRTY_BAND_FREQUENCIES } from "../src/renderer/audio/eq";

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

  it("interpolates in dB on log frequency with exact centres and held endpoints", () => {
    const gains = [0, 6, 3, 2, 1, 0, -1, -2, -3, -4];
    const result = resampleGains(
      gains,
      DEFAULT_EQ_FREQUENCIES,
      [25, 32, 50, 64, 125, 16000, 20000]
    );
    expect(result[2]).toBeCloseTo(3.863137, 5);
    expect(result.filter((_, index) => index !== 2)).toEqual([0, 0, 6, 3, -4, -4]);
    expect(gains).toEqual([0, 6, 3, 2, 1, 0, -1, -2, -3, -4]);
  });

  it("resolves every built-in and custom ten-value preset in both modes", () => {
    for (const preset of DEFAULT_PRESETS) {
      expect(resolvePresetGains(preset.name, {}, createPresetMap(DEFAULT_PRESETS, 10), 10)).toEqual(
        preset.gains
      );
      const builtin = resolvePresetGains(preset.name, {}, createPresetMap(DEFAULT_PRESETS, 30), 30);
      expect(resolvePresetGains(preset.name, {}, createPresetMap(DEFAULT_PRESETS, 10), 30)).toEqual(
        builtin
      );
      const custom = resolvePresetGains("Saved", { Saved: preset.gains }, {}, 30);
      expect(builtin).toEqual(custom);
      expect(builtin).toHaveLength(30);
      expect(builtin?.[0]).toBe(preset.gains[0]);
      expect(builtin?.[7]).toBe(preset.gains[2]); // 125 Hz is shared.
      expect(builtin?.[29]).toBe(preset.gains[9]);
    }
    expect(createPresetMap(DEFAULT_PRESETS, 30).Flat).toEqual(new Array(30).fill(0));
  });

  it("sanitizes malformed and missing gains before interpolation", () => {
    const gains = [NaN, Infinity, -Infinity, 99, -99];
    const result = resampleGains(gains, DEFAULT_EQ_FREQUENCIES, THIRTY_BAND_FREQUENCIES);
    expect(result.every((gain) => Number.isFinite(gain) && Math.abs(gain) <= 12)).toBe(true);
    expect(result[0]).toBe(0);
    expect(result[10]).toBe(12);
    expect(result[13]).toBe(-12);
    expect(result[29]).toBe(0);
  });

  it("samples thirty-band edits back to ten values, accepting lost fine detail", () => {
    const gains = THIRTY_BAND_FREQUENCIES.map((frequency) => (frequency === 40 ? 12 : 0));
    const ten = resampleGains(gains, THIRTY_BAND_FREQUENCIES, DEFAULT_EQ_FREQUENCIES);
    const roundTrip = resampleGains(ten, DEFAULT_EQ_FREQUENCIES, THIRTY_BAND_FREQUENCIES);
    expect(ten).toHaveLength(10);
    expect(ten[0]).toBeGreaterThan(0);
    expect(roundTrip[2]).toBeLessThan(12);
  });
});
