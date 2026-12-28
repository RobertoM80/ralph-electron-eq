export interface EqPresetDefinition {
  name: string;
  gains: number[];
}

/** Spread 10 octave gains (31.5 Hz to 16 kHz) over the 30 third-octave bands (25 Hz to 20 kHz). */
export const expandOctaveGains = (octaves: number[]): number[] =>
  Array.from({ length: 30 }, (_, band) => {
    const position = Math.min(9, Math.max(0, (band - 1) / 3));
    const low = Math.floor(position);
    const high = Math.min(9, low + 1);
    const gain = octaves[low] + (octaves[high] - octaves[low]) * (position - low);
    return Math.round(gain * 10) / 10;
  });

/** Keep the 10 octave bands of a 30-band curve and join them up again. */
export const smoothToOctaves = (gains: number[]): number[] =>
  expandOctaveGains(gains.filter((_, band) => band % 3 === 1));

const OCTAVE_PRESETS: EqPresetDefinition[] = [
  { name: "Flat", gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { name: "Rock", gains: [4, 3, 2, 1, 0, 1, 2, 3, 4, 5] },
  { name: "Pop", gains: [-1, 1, 3, 4, 3, 1, 0, 1, 2, 3] },
  { name: "Jazz", gains: [2, 2, 1, 0, -1, 1, 2, 2, 3, 4] },
  { name: "Vocal", gains: [-2, -1, 0, 2, 4, 4, 2, 1, 0, -1] },
  { name: "Bass", gains: [6, 5, 4, 2, 0, -1, -2, -2, -2, -3] },
  { name: "Treble", gains: [0, 0, 0, 0, 0, 1, 2, 4, 5, 6] },
  { name: "Acoustic", gains: [3, 3, 2, 1, 1, 1, 2, 3, 3, 2] },
  { name: "Classical", gains: [2, 2, 1, 0, 0, 0, -1, 0, 2, 3] },
  { name: "Electronic", gains: [5, 4, 1, 0, -1, 1, 1, 2, 4, 5] },
  { name: "Hip-hop", gains: [6, 5, 2, 1, -1, -1, 1, 0, 2, 3] },
  { name: "Podcast", gains: [-8, -6, -2, 1, 2, 3, 4, 3, 0, -3] },
  { name: "Late night", gains: [-4, -3, 0, 2, 2, 3, 3, 2, 0, -2] }
];

export const DEFAULT_PRESETS: EqPresetDefinition[] = OCTAVE_PRESETS.map(({ name, gains }) => ({
  name,
  gains: expandOctaveGains(gains)
}));

export const clampGain = (value: number, minDb = -12, maxDb = 12): number => {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(maxDb, Math.max(minDb, value));
};

export const normalizeGains = (gains: number[], bandCount: number): number[] => {
  if (gains.length === 10 && bandCount === 30) {
    // Saved by an older version that had 10 bands.
    return expandOctaveGains(gains.map((gain) => clampGain(gain)));
  }
  const normalized: number[] = [];
  for (let index = 0; index < bandCount; index += 1) {
    normalized.push(clampGain(gains[index] ?? 0));
  }
  return normalized;
};

export const createPresetMap = (
  presets: EqPresetDefinition[],
  bandCount: number
): Record<string, number[]> => {
  return presets.reduce<Record<string, number[]>>((accumulator, preset) => {
    accumulator[preset.name] = normalizeGains(preset.gains, bandCount);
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
    return normalizeGains(custom, bandCount);
  }
  const builtin = defaultPresets[name];
  if (builtin) {
    return normalizeGains(builtin, bandCount);
  }
  return null;
};
