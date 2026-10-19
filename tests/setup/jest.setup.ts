import "@testing-library/jest-dom";

class MockAudioParam {
  value = 0;
}

class MockAudioNode {
  connections: Array<{ destination: MockAudioNode; output?: number; input?: number }> = [];

  connect(destination: MockAudioNode, output?: number, input?: number): void {
    this.connections.push({ destination, output, input });
  }

  disconnect(destination?: MockAudioNode): void {
    this.connections = destination
      ? this.connections.filter((connection) => connection.destination !== destination)
      : [];
  }
}

class MockGainNode extends MockAudioNode {
  gain = new MockAudioParam();
}

class MockBiquadFilterNode extends MockAudioNode {
  type: BiquadFilterType = "peaking";
  frequency = new MockAudioParam();
  gain = new MockAudioParam();
  Q = new MockAudioParam();
}

class MockAnalyserNode extends MockAudioNode {
  fftSize = 2048;

  getByteTimeDomainData(array: Uint8Array): void {
    array.fill(128);
  }

  getFloatTimeDomainData(array: Float32Array): void {
    array.fill(0);
  }
}

class MockAudioContext {
  createGain(): MockGainNode {
    return new MockGainNode();
  }

  createBiquadFilter(): MockBiquadFilterNode {
    return new MockBiquadFilterNode();
  }

  createAnalyser(): MockAnalyserNode {
    return new MockAnalyserNode();
  }

  createChannelSplitter(_outputs: number): MockAudioNode {
    void _outputs;
    return new MockAudioNode();
  }

  createChannelMerger(_inputs: number): MockAudioNode {
    void _inputs;
    return new MockAudioNode();
  }
}

const globalScope = globalThis as unknown as {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
};

globalScope.AudioContext = MockAudioContext as unknown as typeof AudioContext;
globalScope.webkitAudioContext = MockAudioContext as unknown as typeof AudioContext;

// Mock window.requestAnimationFrame for tests that need it
Object.defineProperty(globalThis, "requestAnimationFrame", {
  value: (callback: FrameRequestCallback) => {
    return setTimeout(callback, 16);
  },
  writable: true
});

Object.defineProperty(globalThis, "cancelAnimationFrame", {
  value: (id: number) => {
    clearTimeout(id);
  },
  writable: true
});

// Mock window object for tests that reference window directly
// Only add if it doesn't already exist (jsdom provides it)
if (!globalThis.window) {
  Object.defineProperty(globalThis, "window", {
    value: globalThis,
    writable: true
  });
}
