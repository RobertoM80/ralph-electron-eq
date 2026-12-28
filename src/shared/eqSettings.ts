export type EqPresetMap = Record<string, number[]>;

export interface EqSettings {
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
  gains: [],
  masterDb: 0,
  bypassed: false,
  qValue: 4.3, // one third-octave wide; lower values make the 30 bands overlap and stack up
  lowCutEnabled: false,
  lowCutHz: 80,
  highCutEnabled: false,
  highCutHz: 16000,
  stereoMode: "stereo",
  selectedPreset: null,
  customPresets: {}
};

export const EQ_SETTINGS_STORE_KEY = "eqSettings";
