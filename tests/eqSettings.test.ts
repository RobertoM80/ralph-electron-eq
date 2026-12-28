import {
  DEFAULT_EQ_SETTINGS,
  EQ_SETTINGS_STORE_KEY,
  type EqPresetMap,
  type EqSettings
} from "../src/shared/eqSettings";

describe("eqSettings constants and types", () => {
  describe("DEFAULT_EQ_SETTINGS", () => {
    it("has the expected default values", () => {
      expect(DEFAULT_EQ_SETTINGS.gains).toEqual([]);
      expect(DEFAULT_EQ_SETTINGS.masterDb).toBe(0);
      expect(DEFAULT_EQ_SETTINGS.bypassed).toBe(false);
      expect(DEFAULT_EQ_SETTINGS.qValue).toBe(4.3);
      expect(DEFAULT_EQ_SETTINGS.lowCutEnabled).toBe(false);
      expect(DEFAULT_EQ_SETTINGS.lowCutHz).toBe(80);
      expect(DEFAULT_EQ_SETTINGS.highCutEnabled).toBe(false);
      expect(DEFAULT_EQ_SETTINGS.highCutHz).toBe(16000);
      expect(DEFAULT_EQ_SETTINGS.stereoMode).toBe("stereo");
      expect(DEFAULT_EQ_SETTINGS.selectedPreset).toBe(null);
      expect(DEFAULT_EQ_SETTINGS.customPresets).toEqual({});
    });

    it("matches the EqSettings interface", () => {
      const settings: EqSettings = DEFAULT_EQ_SETTINGS;
      expect(settings).toBeDefined();
      expect(Array.isArray(settings.gains)).toBe(true);
      expect(typeof settings.masterDb).toBe("number");
      expect(typeof settings.bypassed).toBe("boolean");
      expect(typeof settings.qValue).toBe("number");
      expect(typeof settings.lowCutEnabled).toBe("boolean");
      expect(typeof settings.lowCutHz).toBe("number");
      expect(typeof settings.highCutEnabled).toBe("boolean");
      expect(typeof settings.highCutHz).toBe("number");
      expect(["stereo", "mono"]).toContain(settings.stereoMode);
      expect(settings.selectedPreset === null || typeof settings.selectedPreset === "string").toBe(
        true
      );
      expect(typeof settings.customPresets).toBe("object");
    });
  });

  describe("EQ_SETTINGS_STORE_KEY", () => {
    it("has the expected store key value", () => {
      expect(EQ_SETTINGS_STORE_KEY).toBe("eqSettings");
      expect(typeof EQ_SETTINGS_STORE_KEY).toBe("string");
    });
  });

  describe("EqPresetMap type", () => {
    it("allows string keys and number array values", () => {
      const presetMap: EqPresetMap = {
        Rock: [2, 4, 6, 8, 10, 8, 6, 4, 2, 0],
        Jazz: [1, 2, 3, 4, 5, 4, 3, 2, 1, 0],
        Custom: [-3, -2, -1, 0, 1, 2, 3, 4, 5, 6]
      };

      expect(Object.keys(presetMap)).toHaveLength(3);
      expect(presetMap.Rock).toEqual([2, 4, 6, 8, 10, 8, 6, 4, 2, 0]);
      expect(presetMap.Jazz).toEqual([1, 2, 3, 4, 5, 4, 3, 2, 1, 0]);
      expect(presetMap.Custom).toEqual([-3, -2, -1, 0, 1, 2, 3, 4, 5, 6]);
    });

    it("allows empty preset maps", () => {
      const emptyPresetMap: EqPresetMap = {};
      expect(Object.keys(emptyPresetMap)).toHaveLength(0);
    });
  });

  describe("EqSettings interface", () => {
    it("accepts valid settings objects", () => {
      const validSettings: EqSettings = {
        gains: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
        masterDb: -3,
        bypassed: true,
        qValue: 1.5,
        lowCutEnabled: true,
        lowCutHz: 100,
        highCutEnabled: true,
        highCutHz: 12000,
        stereoMode: "mono",
        selectedPreset: "Custom",
        customPresets: {
          Custom: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
        }
      };

      expect(validSettings.gains).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
      expect(validSettings.masterDb).toBe(-3);
      expect(validSettings.bypassed).toBe(true);
      expect(validSettings.qValue).toBe(1.5);
      expect(validSettings.lowCutEnabled).toBe(true);
      expect(validSettings.lowCutHz).toBe(100);
      expect(validSettings.highCutEnabled).toBe(true);
      expect(validSettings.highCutHz).toBe(12000);
      expect(validSettings.stereoMode).toBe("mono");
      expect(validSettings.selectedPreset).toBe("Custom");
      expect(validSettings.customPresets.Custom).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    });

    it("accepts minimal settings", () => {
      const minimalSettings: EqSettings = {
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

      expect(minimalSettings.gains).toEqual([]);
      expect(minimalSettings.selectedPreset).toBe(null);
      expect(Object.keys(minimalSettings.customPresets)).toHaveLength(0);
    });

    it("validates stereo mode values", () => {
      const stereoSettings: EqSettings = {
        ...DEFAULT_EQ_SETTINGS,
        stereoMode: "stereo"
      };
      expect(stereoSettings.stereoMode).toBe("stereo");

      const monoSettings: EqSettings = {
        ...DEFAULT_EQ_SETTINGS,
        stereoMode: "mono"
      };
      expect(monoSettings.stereoMode).toBe("mono");
    });
  });
});
