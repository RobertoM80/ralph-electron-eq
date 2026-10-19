import { DEFAULT_EQ_FREQUENCIES, getEqFrequencies } from "./eq";

export interface EqPresetDefinition {
  name: string;
  gains: number[];
}

export const DEFAULT_PRESETS: EqPresetDefinition[] = [
  { name: "Flat", gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { name: "Rock", gains: [4, 3, 2, 1, 0, 1, 2, 3, 4, 5] },
  { name: "Pop", gains: [-1, 1, 3, 4, 3, 1, 0, 1, 2, 3] },
  { name: "Jazz", gains: [2, 2, 1, 0, -1, 1, 2, 2, 3, 4] },
  { name: "Vocal", gains: [-2, -1, 0, 2, 4, 4, 2, 1, 0, -1] },
  { name: "Bass", gains: [6, 5, 4, 2, 0, -1, -2, -2, -2, -3] }
];

export const clampGain = (value: number, minDb = -12, maxDb = 12): number => {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(maxDb, Math.max(minDb, value));
};

export const normalizeGains = (gains: number[], bandCount: number): number[] => {
  const normalized: number[] = [];
  for (let index = 0; index < bandCount; index += 1) {
    normalized.push(clampGain(gains[index] ?? 0));
  }
  return normalized;
};

export const resampleGains = (
  gains: number[],
  sourceFrequencies: number[],
  targetFrequencies: number[]
): number[] => {
  const source = normalizeGains(gains, sourceFrequencies.length);
  return targetFrequencies.map((frequency) => {
    if (source.length === 0) return 0;
    if (frequency <= sourceFrequencies[0]) return source[0];
    const upper = sourceFrequencies.findIndex((centre) => centre >= frequency);
    if (upper === -1) return source[source.length - 1];
    if (frequency === sourceFrequencies[upper]) return source[upper];
    const lower = upper - 1;
    const fraction =
      Math.log(frequency / sourceFrequencies[lower]) /
      Math.log(sourceFrequencies[upper] / sourceFrequencies[lower]);
    return clampGain(source[lower] + fraction * (source[upper] - source[lower]));
  });
};

const presetGainsForBands = (gains: number[], bandCount: number): number[] =>
  bandCount === 30
    ? resampleGains(gains, DEFAULT_EQ_FREQUENCIES, getEqFrequencies(30))
    : normalizeGains(gains, bandCount);

export const createPresetMap = (
  presets: EqPresetDefinition[],
  bandCount: number
): Record<string, number[]> => {
  return presets.reduce<Record<string, number[]>>((accumulator, preset) => {
    accumulator[preset.name] = presetGainsForBands(preset.gains, bandCount);
    return accumulator;
  }, {});
};

export const resolvePresetGains = (
  name: string,
  customPresets: Record<string, number[]>,
  defaultPresets: Record<string, number[]>,
  bandCount: number
): number[] | null => {
  const custom = customPresets[name];
  if (custom) {
    return presetGainsForBands(custom, bandCount);
  }
  const builtin = defaultPresets[name];
  if (builtin) {
    return builtin.length === bandCount
      ? normalizeGains(builtin, bandCount)
      : presetGainsForBands(builtin, bandCount);
  }
  return null;
};
