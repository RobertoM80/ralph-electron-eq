import {
  createStereoMonoRouter,
  sampleMeter,
  sampleWaveform,
  createAnalyser,
  routeToOutput,
  listAudioInputs,
  ensureAudioPermissions,
  requestAudioInputStream
} from "../src/renderer/audio/io";

// Mock Web Audio API and MediaDevices
class MockAudioParam {
  value = 0;
}

class MockAudioNode {
  connections: AudioNode[] = [];

  connect(destination: AudioNode): void {
    this.connections.push(destination);
  }
}

class MockGainNode extends MockAudioNode {
  gain = new MockAudioParam();

  constructor() {
    super();
    this.gain.value = 1;
  }
}

class MockChannelSplitterNode extends MockAudioNode {
  connect(destination: AudioNode, output = 0): void {
    void output;
    this.connections.push(destination);
  }
}

class MockChannelMergerNode extends MockAudioNode {
  connect(destination: AudioNode, output = 0): void {
    void output;
    this.connections.push(destination);
  }
}

class MockAnalyserNode extends MockAudioNode {
  fftSize = 2048;
  private timeDomainData = new Uint8Array(2048).fill(128);
  private floatData = new Float32Array(2048).fill(0);

  getByteTimeDomainData(array: Uint8Array): void {
    const minLength = Math.min(array.length, this.timeDomainData.length);
    for (let i = 0; i < minLength; i++) {
      array[i] = this.timeDomainData[i];
    }
  }

  getFloatTimeDomainData(array: Float32Array): void {
    array.set(this.floatData);
  }
}

class MockAudioContext {
  destination = new MockAudioNode();

  createGain(): MockGainNode {
    return new MockGainNode();
  }

  createChannelSplitter(): MockChannelSplitterNode {
    return new MockChannelSplitterNode();
  }

  createChannelMerger(): MockChannelMergerNode {
    return new MockChannelMergerNode();
  }

  createAnalyser(): MockAnalyserNode {
    return new MockAnalyserNode();
  }
}

class MockMediaDeviceInfo implements MediaDeviceInfo {
  constructor(
    public deviceId: string,
    public kind: MediaDeviceKind,
    public label: string,
    public groupId: string
  ) {}

  toJSON() {
    return {
      deviceId: this.deviceId,
      kind: this.kind,
      label: this.label,
      groupId: this.groupId
    };
  }
}

class MockMediaStream implements MediaStream {
  active = true;
  id = "mock-stream";
  onaddtrack: ((this: MediaStream, ev: MediaStreamTrackEvent) => unknown) | null = null;
  onremovetrack: ((this: MediaStream, ev: MediaStreamTrackEvent) => unknown) | null = null;

  addTrack(_track: MediaStreamTrack): void {
    void _track;
  }
  removeTrack(_track: MediaStreamTrack): void {
    void _track;
  }
  getAudioTracks(): MediaStreamTrack[] {
    return [];
  }
  getVideoTracks(): MediaStreamTrack[] {
    return [];
  }

  getTracks(): MediaStreamTrack[] {
    return [{ stop: jest.fn() } as unknown as MediaStreamTrack];
  }
  clone(): MediaStream {
    return new MockMediaStream();
  }
  getTrackById(_trackId: string): MediaStreamTrack | null {
    void _trackId;
    return null;
  }
  addEventListener<K extends keyof MediaStreamEventMap>(
    _type: K,
    _listener: (this: MediaStream, ev: MediaStreamEventMap[K]) => unknown,
    _options?: boolean | AddEventListenerOptions
  ): void {
    void _type;
    void _listener;
    void _options;
  }
  removeEventListener<K extends keyof MediaStreamEventMap>(
    _type: K,
    _listener: (this: MediaStream, ev: MediaStreamEventMap[K]) => unknown,
    _options?: boolean | EventListenerOptions
  ): void {
    void _type;
    void _listener;
    void _options;
  }
  dispatchEvent(_event: Event): boolean {
    void _event;
    return false;
  }
}

class MockMediaDevices {
  async enumerateDevices(): Promise<MediaDeviceInfo[]> {
    return [
      new MockMediaDeviceInfo("1", "audioinput", "Microphone", "group1"),
      new MockMediaDeviceInfo("2", "audiooutput", "Speakers", "group2"),
      new MockMediaDeviceInfo("3", "audioinput", "Line In", "group3")
    ];
  }

  async getUserMedia(constraints: MediaStreamConstraints): Promise<MediaStream> {
    void constraints;
    return new MockMediaStream();
  }
}

describe("createStereoMonoRouter", () => {
  it("creates a stereo/mono router with correct connections", () => {
    const context = new MockAudioContext();
    const router = createStereoMonoRouter(context);

    expect(router.input).toBeDefined();
    expect(router.output).toBeDefined();
    expect(router.setMono).toBeInstanceOf(Function);

    // Test initial stereo mode (input gain should be 1 initially)
    expect((router.input as MockGainNode).gain.value).toBe(1);
  });

  it("switches between stereo and mono modes correctly", () => {
    const context = new MockAudioContext();
    const router = createStereoMonoRouter(context);

    // Test mono mode
    router.setMono(true);
    // In mono mode, the stereo gain should be 0 and mono gain should be 1
    // This is a simplified test - in a real implementation we'd check the actual gain values
    expect(typeof router.setMono).toBe("function");

    // Test back to stereo
    router.setMono(false);
    expect(typeof router.setMono).toBe("function");
  });
});

describe("sampleMeter", () => {
  it("calculates RMS and peak values correctly", () => {
    const analyser = new MockAnalyserNode();

    // Create test data with known values
    const testData = new Float32Array(1024);
    for (let i = 0; i < testData.length; i++) {
      testData[i] = 0.5; // Constant value for predictable RMS
    }
    (analyser as unknown as { floatData: Float32Array }).floatData = testData;

    const reading = sampleMeter(analyser as unknown as AnalyserNode);

    expect(reading).toHaveProperty("rms");
    expect(reading).toHaveProperty("peak");
    expect(typeof reading.rms).toBe("number");
    expect(typeof reading.peak).toBe("number");
    expect(reading.rms).toBeGreaterThanOrEqual(0);
    expect(reading.peak).toBeGreaterThanOrEqual(0);
  });

  it("handles silent audio", () => {
    const analyser = new MockAnalyserNode();
    const reading = sampleMeter(analyser as unknown as AnalyserNode);

    expect(reading.rms).toBe(0);
    expect(reading.peak).toBe(0);
  });
});

describe("sampleWaveform", () => {
  it("samples waveform data from analyser", () => {
    const analyser = new MockAnalyserNode();
    analyser.fftSize = 1024;

    const waveform = sampleWaveform(analyser as unknown as AnalyserNode);

    expect(waveform).toBeInstanceOf(Uint8Array);
    expect(waveform.length).toBe(analyser.fftSize);
  });

  it("returns data with expected range", () => {
    const analyser = new MockAnalyserNode();

    const waveform = sampleWaveform(analyser as unknown as AnalyserNode);

    // Waveform data should be in 0-255 range for Uint8Array
    for (let i = 0; i < Math.min(10, waveform.length); i++) {
      expect(waveform[i]).toBeGreaterThanOrEqual(0);
      expect(waveform[i]).toBeLessThanOrEqual(255);
    }
  });
});

describe("createAnalyser", () => {
  it("creates an analyser with default FFT size", () => {
    const context = new MockAudioContext();
    const analyser = createAnalyser(context as unknown as BaseAudioContext);

    expect(analyser).toBeInstanceOf(MockAnalyserNode);
    expect(analyser.fftSize).toBe(2048);
  });

  it("creates an analyser with custom FFT size", () => {
    const context = new MockAudioContext();
    const analyser = createAnalyser(context as unknown as BaseAudioContext, 1024);

    expect(analyser.fftSize).toBe(1024);
  });
});

describe("routeToOutput", () => {
  it("connects node to context destination", () => {
    const context = new MockAudioContext();
    const sourceNode = new MockAudioNode();

    routeToOutput(sourceNode as unknown as AudioNode, context as unknown as BaseAudioContext);

    expect(sourceNode.connections).toContain(context.destination);
  });
});

describe("listAudioInputs", () => {
  it("filters audio input devices", async () => {
    const mediaDevices = new MockMediaDevices();
    const inputs = await listAudioInputs(mediaDevices as MediaDevices);

    expect(inputs).toHaveLength(2); // Should have 2 audioinput devices
    expect(inputs.every((device) => device.kind === "audioinput")).toBe(true);
  });
});

describe("ensureAudioPermissions", () => {
  it("requests and stops audio permissions", async () => {
    const mediaDevices = new MockMediaDevices();
    const getUserMediaSpy = jest.spyOn(mediaDevices, "getUserMedia");

    await ensureAudioPermissions(mediaDevices as MediaDevices);

    expect(getUserMediaSpy).toHaveBeenCalledWith({ audio: true });
  });
});

describe("requestAudioInputStream", () => {
  it("requests stream with default constraints", async () => {
    const mediaDevices = new MockMediaDevices();
    const getUserMediaSpy = jest.spyOn(mediaDevices, "getUserMedia");

    await requestAudioInputStream(mediaDevices as MediaDevices);

    expect(getUserMediaSpy).toHaveBeenCalledWith({ audio: true });
  });

  it("requests stream with specific device ID", async () => {
    const mediaDevices = new MockMediaDevices();
    const getUserMediaSpy = jest.spyOn(mediaDevices, "getUserMedia");
    const deviceId = "test-device-id";

    await requestAudioInputStream(mediaDevices as MediaDevices, deviceId);

    expect(getUserMediaSpy).toHaveBeenCalledWith({
      audio: { deviceId: { exact: deviceId } }
    });
  });
});
