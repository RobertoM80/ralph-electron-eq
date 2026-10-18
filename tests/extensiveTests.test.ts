import {
  createEqualizer,
  setAllBandQ,
  setBandGain,
  setBandQ,
  setHighCut,
  setLowCut,
  DEFAULT_EQ_FREQUENCIES
} from "../src/renderer/audio/eq";
import {
  createPresetMap,
  DEFAULT_PRESETS,
  normalizeGains,
  resolvePresetGains
} from "../src/renderer/audio/presets";
import { renderAppLayout } from "../src/renderer/ui/layout";

class MockAudioParam {
  value = 0;
}

class MockNode {
  connections: MockNode[] = [];

  connect(destination: MockNode): void {
    this.connections.push(destination);
  }

  disconnect(destination?: MockNode): void {
    this.connections = destination ? this.connections.filter((node) => node !== destination) : [];
  }
}

class MockGainNode extends MockNode {}

class MockBiquadFilterNode extends MockNode {
  type: BiquadFilterType = "peaking";
  frequency = new MockAudioParam();
  gain = new MockAudioParam();
  Q = new MockAudioParam();
}

class MockAudioContext {
  filters: MockBiquadFilterNode[] = [];

  createGain(): MockGainNode {
    return new MockGainNode();
  }

  createBiquadFilter(): MockBiquadFilterNode {
    const filter = new MockBiquadFilterNode();
    this.filters.push(filter);
    return filter;
  }
}

describe("createEqualizer edge cases", () => {
  it("handles empty frequencies array", () => {
    const context = new MockAudioContext();
    const graph = createEqualizer(context, {
      frequencies: [],
      q: 1,
      initialGain: 0,
      lowCutEnabled: true,
      lowCutFrequency: 80,
      highCutEnabled: true,
      highCutFrequency: 16000
    });

    expect(graph.bands).toHaveLength(0);
    const input = graph.input as MockGainNode;
    const output = graph.output as MockGainNode;
    const lowCut = graph.lowCut as MockBiquadFilterNode;
    const highCut = graph.highCut as MockBiquadFilterNode;

    // Should connect input -> lowCut -> highCut -> output when no bands
    expect(input.connections[0]).toBe(lowCut);
    expect(lowCut.connections[0]).toBe(highCut);
    expect(highCut.connections[0]).toBe(output);
  });

  it("creates EQ with single frequency", () => {
    const context = new MockAudioContext();
    const graph = createEqualizer(context, {
      frequencies: [1000],
      q: 1.5,
      initialGain: -3,
      lowCutEnabled: false,
      lowCutFrequency: 60,
      highCutEnabled: false,
      highCutFrequency: 12000
    });

    expect(graph.bands).toHaveLength(1);
    expect(graph.frequencies).toEqual([1000]);
    expect(graph.bands[0].frequency.value).toBe(1000);
    expect(graph.bands[0].Q.value).toBe(1.5);
    expect(graph.bands[0].gain.value).toBe(-3);
  });
});

describe("setBandQ", () => {
  it("updates Q for specific band", () => {
    const context = new MockAudioContext();
    const graph = createEqualizer(context, { frequencies: [250, 500, 1000] });

    setBandQ(graph, 1, 2.8);
    expect(graph.bands[0].Q.value).toBe(1); // unchanged
    expect(graph.bands[1].Q.value).toBe(2.8); // changed
    expect(graph.bands[2].Q.value).toBe(1); // unchanged
  });

  it("throws for invalid band index", () => {
    const context = new MockAudioContext();
    const graph = createEqualizer(context, { frequencies: [500] });

    expect(() => setBandQ(graph, -1, 1.5)).toThrow(RangeError);
    expect(() => setBandQ(graph, 5, 1.5)).toThrow(RangeError);
  });
});

describe("setHighCut edge cases", () => {
  it("handles null highCut gracefully", () => {
    const context = new MockAudioContext();
    const graph = createEqualizer(context, { frequencies: [1000] });

    // Manually set highCut to null to test edge case
    (graph as unknown as { highCut: BiquadFilterNode | null }).highCut = null;

    expect(() => setHighCut(graph, 15000, true)).not.toThrow();
    expect(() => setHighCut(graph, 15000, false)).not.toThrow();
  });
});

describe("resolvePresetGains edge cases", () => {
  it("returns null for non-existent preset", () => {
    const gains = resolvePresetGains("NonExistent", {}, {}, 5);
    expect(gains).toBeNull();
  });

  it("handles custom presets with different band counts", () => {
    const customPresets = {
      Custom: [3, -2, 1, 4, -1, 2, -3, 0, 1, -2]
    };

    const gains = resolvePresetGains("Custom", customPresets, {}, 5);
    expect(gains).toEqual([3, -2, 1, 4, -1]);
  });

  it("handles empty preset names", () => {
    const gains = resolvePresetGains("", {}, {}, 5);
    expect(gains).toBeNull();
  });

  it("prioritizes custom presets over built-in", () => {
    const customPresets = {
      Rock: [10, 8, 6, 4, 2, 0, -2, -4, -6, -8] // Custom version
    };

    const defaultPresetMap = createPresetMap(DEFAULT_PRESETS, 5);
    const gains = resolvePresetGains("Rock", customPresets, defaultPresetMap, 5);
    expect(gains).toEqual([10, 8, 6, 4, 2]);
  });
});

describe("normalizeGains edge cases", () => {
  it("handles empty input array", () => {
    const normalized = normalizeGains([], 5);
    expect(normalized).toEqual([0, 0, 0, 0, 0]);
  });

  it("truncates input if longer than bandCount", () => {
    const normalized = normalizeGains([1, 2, 3, 4, 5, 6, 7], 5);
    expect(normalized).toEqual([1, 2, 3, 4, 5]);
  });

  it("extends input if shorter than bandCount", () => {
    const normalized = normalizeGains([1, 2], 5);
    expect(normalized).toEqual([1, 2, 0, 0, 0]);
  });
});

describe("EQ Controls Integration Tests", () => {
  it("simulates complete EQ workflow", () => {
    const context = new MockAudioContext();
    const graph = createEqualizer(context, {
      frequencies: DEFAULT_EQ_FREQUENCIES,
      q: 1,
      initialGain: 0,
      lowCutEnabled: false,
      lowCutFrequency: 80,
      highCutEnabled: false,
      highCutFrequency: 16000
    });

    // Set individual band gains
    setBandGain(graph, 0, 3); // 32Hz
    setBandGain(graph, 5, -2); // 1kHz
    setBandGain(graph, 9, 1); // 16kHz

    expect(graph.bands[0].gain.value).toBe(3);
    expect(graph.bands[5].gain.value).toBe(-2);
    expect(graph.bands[9].gain.value).toBe(1);

    // Change Q factor
    setAllBandQ(graph, 2.5);
    graph.bands.forEach((band) => {
      expect(band.Q.value).toBe(2.5);
    });

    // Enable filters
    setLowCut(graph, 100, true);
    setHighCut(graph, 12000, true);

    const lowCut = graph.lowCut as MockBiquadFilterNode;
    const highCut = graph.highCut as MockBiquadFilterNode;
    expect(lowCut.type).toBe("highpass");
    expect(lowCut.frequency.value).toBe(100);
    expect(highCut.type).toBe("lowpass");
    expect(highCut.frequency.value).toBe(12000);

    // Disable filters
    setLowCut(graph, 100, false);
    setHighCut(graph, 12000, false);
    expect(lowCut.type).toBe("allpass");
    expect(highCut.type).toBe("allpass");
  });
});

describe("UI Layout Integration Tests", () => {
  it("renders layout with all required elements", () => {
    const html = renderAppLayout({
      frequencies: [100, 1000, 10000],
      presets: ["Flat", "Rock", "Jazz"]
    });

    // Check for essential elements
    expect(html).toContain('id="start-audio"');
    expect(html).toContain('id="audio-visualizer"');
    expect(html).toContain('id="freq-response"');
    expect(html).toContain('class="eq-band__slider"');
    expect(html).toContain('class="preset-button"');
    expect(html).toContain('id="master-volume"');
    expect(html).toContain('id="bypass-toggle"');
    expect(html).toContain('id="q-factor"');
    expect(html).toContain('id="low-cut-toggle"');
    expect(html).toContain('id="high-cut-toggle"');
    expect(html).toContain('id="mono-toggle"');
  });

  it("includes frequency labels for each band", () => {
    const html = renderAppLayout({
      frequencies: [100, 1000, 10000],
      presets: ["Flat"]
    });

    expect(html).toContain("100Hz");
    expect(html).toContain("1kHz");
    expect(html).toContain("10kHz");
  });

  it("includes preset buttons with correct data attributes", () => {
    const html = renderAppLayout({
      frequencies: [1000],
      presets: ["Flat", "Rock", "Jazz", "Custom"]
    });

    expect(html).toContain('data-preset="Flat"');
    expect(html).toContain('data-preset="Rock"');
    expect(html).toContain('data-preset="Jazz"');
    expect(html).toContain('data-preset="Custom"');
  });

  it("includes preset management controls", () => {
    const html = renderAppLayout({
      frequencies: [1000],
      presets: ["Flat"]
    });

    expect(html).toContain('id="preset-name"');
    expect(html).toContain('id="save-preset"');
    expect(html).toContain('id="preset-select"');
    expect(html).toContain('id="load-preset"');
    expect(html).toContain('id="reset-flat"');
  });
});
