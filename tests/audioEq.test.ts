import { createEqualizer, setBandGain } from "../src/renderer/audio/eq";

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
  createGain(): MockGainNode {
    return new MockGainNode();
  }

  createBiquadFilter(): MockBiquadFilterNode {
    return new MockBiquadFilterNode();
  }
}

describe("createEqualizer", () => {
  it("creates a connected chain of EQ bands", () => {
    const context = new MockAudioContext();
    const graph = createEqualizer(context, {
      frequencies: [100, 200, 400],
      q: 0.8,
      initialGain: 0
    });

    expect(graph.bands).toHaveLength(3);
    const input = graph.input as MockGainNode;
    const bands = graph.bands as MockBiquadFilterNode[];
    const output = graph.output as MockGainNode;

    expect(input.connections[0]).toBe(bands[0]);
    expect(bands[0].connections[0]).toBe(bands[1]);
    expect(bands[1].connections[0]).toBe(bands[2]);
    expect(bands[2].connections[0]).toBe(output);

    expect(graph.bands[0].frequency.value).toBe(100);
    expect(graph.bands[1].frequency.value).toBe(200);
    expect(graph.bands[2].frequency.value).toBe(400);
    expect(graph.bands[0].Q.value).toBe(0.8);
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
