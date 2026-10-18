export type EqPresetMap = Record<string, number[]>;

export interface EqSettings {
  bandCount?: 10 | 30;
  gains: number[];
  masterDb: number;
  bypassed: boolean;
  qValue: number;
  lowCutEnabled: boolean;
  lowCutHz: number;
  highCutEnabled: boolean;
  highCutHz: number;
  stereoMode: "stereo" | "mono";
  selectedPreset: string | null;
  customPresets: EqPresetMap;
}

export const DEFAULT_EQ_SETTINGS: EqSettings = {
  bandCount: 10,
  gains: [],
  masterDb: 0,
  bypassed: false,
  qValue: 1,
  lowCutEnabled: false,
  lowCutHz: 80,
  highCutEnabled: false,
  highCutHz: 16000,
  stereoMode: "stereo",
  selectedPreset: null,
  customPresets: {}
};

export const EQ_SETTINGS_STORE_KEY = "eqSettings";

export const normalizeBandCount = (value: unknown): 10 | 30 => (value === 30 ? 30 : 10);
