export type EqPresetMap = Record<string, number[]>;

export interface EqSettings {
  gains: number[];
  masterDb: number;
  bypassed: boolean;
  selectedPreset: string | null;
  customPresets: EqPresetMap;
}

export const DEFAULT_EQ_SETTINGS: EqSettings = {
  gains: [],
  masterDb: 0,
  bypassed: false,
  selectedPreset: null,
  customPresets: {}
};

export const EQ_SETTINGS_STORE_KEY = "eqSettings";
