/** Bands a person can add in parametric mode. */
export const MAX_BANDS = 10;

export interface ParametricBand {
  type: BiquadFilterType;
  frequency: number;
  gain: number;
  q: number;
}

/** A graphic preset is a list of fader gains; a parametric one is a list of bands. */
export type SavedPreset = number[] | { bands: ParametricBand[] };
export type EqPresetMap = Record<string, SavedPreset>;

export interface HeadphoneCorrection {
  name: string;
  bands: ParametricBand[];
}

export interface EqSettings {
  mode: "graphic" | "parametric";
  /** Faders shown in graphic mode. There are always 30 gains: with 10, the rest follow. */
  bandCount: 10 | 30;
  gains: number[];
  bands: ParametricBand[];
  headphone: HeadphoneCorrection | null;
  masterDb: number;
  /** Turn the level down by as much as the curve boosts, so boosts cannot distort. */
  autoLevel: boolean;
  bypassed: boolean;
  lowCutEnabled: boolean;
  lowCutHz: number;
  highCutEnabled: boolean;
  highCutHz: number;
  stereoMode: "stereo" | "mono";
  /** 0 is mono, 1 is unchanged, 2 is twice as wide. */
  width: number;
  /** -1 is left only, 1 is right only. */
  balance: number;
  selectedPreset: string | null;
  customPresets: EqPresetMap;
}

export const DEFAULT_EQ_SETTINGS: EqSettings = {
  mode: "graphic",
  bandCount: 30,
  gains: [],
  bands: [
    { type: "lowshelf", frequency: 100, gain: 0, q: 0.7 },
    { type: "peaking", frequency: 400, gain: 0, q: 1 },
    { type: "peaking", frequency: 2000, gain: 0, q: 1 },
    { type: "highshelf", frequency: 8000, gain: 0, q: 0.7 }
  ],
  headphone: null,
  masterDb: 0,
  autoLevel: true,
  bypassed: false,
  lowCutEnabled: false,
  lowCutHz: 80,
  highCutEnabled: false,
  highCutHz: 16000,
  stereoMode: "stereo",
  width: 1,
  balance: 0,
  selectedPreset: null,
  customPresets: {}
};

export const EQ_SETTINGS_STORE_KEY = "eqSettings";
