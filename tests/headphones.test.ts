import {
  parseHeadphoneIndex,
  parseParametricEq,
  searchHeadphones
} from "../src/renderer/audio/headphones";

describe("headphone corrections", () => {
  const index = [
    "# Index",
    "- [Bose QuietComfort 35](./Rtings/HMS%20II.3%20over-ear/Bose%20QuietComfort%2035) by Rtings on HMS II.3",
    "- [Bose QuietComfort 35 (wired, active)](./Innerfidelity/over-ear/Bose%20QuietComfort%2035%20(wired,%20active)) by Innerfidelity"
  ].join("\n");

  it("reads the index, also when names contain brackets", () => {
    const profiles = parseHeadphoneIndex(index);
    expect(profiles).toHaveLength(2);
    expect(profiles[1]).toEqual({
      name: "Bose QuietComfort 35 (wired, active)",
      path: "Innerfidelity/over-ear/Bose%20QuietComfort%2035%20(wired,%20active)",
      source: "Innerfidelity"
    });
  });

  it("finds a model by its words in any order", () => {
    const profiles = parseHeadphoneIndex(index);
    expect(searchHeadphones(profiles, "35 bose")).toHaveLength(2);
    expect(searchHeadphones(profiles, "bose wired")).toHaveLength(1);
    expect(searchHeadphones(profiles, " ")).toHaveLength(0);
  });

  it("reads filters and skips disabled ones", () => {
    const bands = parseParametricEq(
      "Preamp: -6.1 dB\r\nFilter 1: ON LSC Fc 105 Hz Gain -4.2 dB Q 0.70\r\nFilter 2: OFF PK Fc 1 Hz Gain 1 dB Q 1\r\nFilter 3: ON PK Fc 2289 Hz Gain 6.1 dB Q 1.57\r\nFilter 4: ON HP Fc 30 Hz"
    );
    expect(bands).toEqual([
      { type: "lowshelf", frequency: 105, gain: -4.2, q: 0.7 },
      { type: "peaking", frequency: 2289, gain: 6.1, q: 1.57 },
      { type: "highpass", frequency: 30, gain: 0, q: Math.SQRT1_2 }
    ]);
  });

  it("refuses files it cannot apply in full", () => {
    expect(() => parseParametricEq("hello")).toThrow("No filters");
    expect(() => parseParametricEq("Filter 1: ON AP Fc 100 Hz Q 1")).toThrow("not supported");
    expect(() => parseParametricEq("Filter: ON PK Fc 100 Hz Gain 1 dB Q 1\n".repeat(21))).toThrow(
      "more than 20"
    );
  });
});
