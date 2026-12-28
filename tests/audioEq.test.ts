import {
  getResponseDb,
  solveBandGains,
  createEqualizer,
  setBandGain,
  setHighCut,
  setLowCut
} from "../src/renderer/audio/eq";

class MockAudioParam {
  value = 0;
}

class MockNode {
  connections: MockNode[] = [];

  connect(destination: MockNode): void {
    this.connections.push(destination);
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

describe("createEqualizer", () => {
  it("creates a connected chain of EQ bands", () => {
    const context = new MockAudioContext();
    const graph = createEqualizer(context, {
      frequencies: [100, 200, 400],
      q: 0.8,
      initialGain: 0,
      lowCutEnabled: true,
      lowCutFrequency: 60,
      highCutEnabled: true,
      highCutFrequency: 12000
    });

    expect(graph.bands).toHaveLength(3);
    const input = graph.input as MockGainNode;
    const bands = graph.bands as MockBiquadFilterNode[];
    const output = graph.output as MockGainNode;
    const lowCut = graph.lowCut as MockBiquadFilterNode;
    const highCut = graph.highCut as MockBiquadFilterNode;

    expect(input.connections[0]).toBe(lowCut);
    expect(lowCut.connections[0]).toBe(bands[0]);
    expect(bands[0].connections[0]).toBe(bands[1]);
    expect(bands[1].connections[0]).toBe(bands[2]);
    expect(bands[2].connections[0]).toBe(highCut);
    expect(highCut.connections[0]).toBe(output);

    expect(graph.bands[0].frequency.value).toBe(100);
    expect(graph.bands[1].frequency.value).toBe(200);
    expect(graph.bands[2].frequency.value).toBe(400);
    expect(graph.bands[0].Q.value).toBe(0.8);
    expect(lowCut.type).toBe("highpass");
    expect(lowCut.frequency.value).toBe(60);
    expect(highCut.type).toBe("lowpass");
    expect(highCut.frequency.value).toBe(12000);
  });
});

describe("setBandGain", () => {
  it("updates the gain for the selected band", () => {
    const context = new MockAudioContext();
    const graph = createEqualizer(context, { frequencies: [500] });

    setBandGain(graph, 0, 6);
    expect(graph.bands[0].gain.value).toBe(6);
  });

  it("throws for an invalid band index", () => {
    const context = new MockAudioContext();
    const graph = createEqualizer(context, { frequencies: [500] });

    expect(() => setBandGain(graph, 2, 4)).toThrow(RangeError);
  });
});

describe("advanced EQ controls", () => {
  it("toggles low-cut and high-cut filters", () => {
    const context = new MockAudioContext();
    const graph = createEqualizer(context, { frequencies: [250] });

    setLowCut(graph, 90, true);
    setHighCut(graph, 14000, true);

    const lowCut = graph.lowCut as MockBiquadFilterNode;
    const highCut = graph.highCut as MockBiquadFilterNode;
    expect(lowCut.type).toBe("highpass");
    expect(lowCut.frequency.value).toBe(90);
    expect(highCut.type).toBe("lowpass");
    expect(highCut.frequency.value).toBe(14000);

    setLowCut(graph, 90, false);
    setHighCut(graph, 14000, false);
    expect(lowCut.type).toBe("allpass");
    expect(highCut.type).toBe("allpass");
  });

  it("solves gains so that overlapping bands add up to the faders", () => {
    // Each band leaks half its gain, in dB, into the bands next to it.
    const context = new MockAudioContext();
    const graph = createEqualizer(context, { frequencies: [250, 500, 1000] });
    graph.bands.forEach((band, index) => {
      Object.assign(band, {
        getFrequencyResponse: (_hz: Float32Array, magnitude: Float32Array) => {
          magnitude.forEach((_, at) => {
            const share = [1, 0.5, 0][Math.abs(at - index)];
            magnitude[at] = Math.pow(10, (band.gain.value * share) / 20);
          });
        }
      });
    });

    solveBandGains(graph, [6, 6, 6]);
    getResponseDb(graph.bands, graph.frequencies).forEach((db) => expect(db).toBeCloseTo(6, 0));
  });
});
