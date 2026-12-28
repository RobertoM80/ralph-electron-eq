import {
  createAnalyser,
  createStereoMonoRouter,
  ensureAudioPermissions,
  listAudioInputs,
  requestAudioInputStream,
  sampleMeter,
  sampleSpectrum
} from "../src/renderer/audio/io";

describe("audio io helpers", () => {
  it("filters audio input devices", async () => {
    const mediaDevices = {
      enumerateDevices: async () => [
        { deviceId: "mic-1", kind: "audioinput", label: "Mic" },
        { deviceId: "spk-1", kind: "audiooutput", label: "Speakers" },
        { deviceId: "cam-1", kind: "videoinput", label: "Camera" }
      ]
    } as unknown as MediaDevices;

    const inputs = await listAudioInputs(mediaDevices);
    expect(inputs).toHaveLength(1);
    expect(inputs[0].deviceId).toBe("mic-1");
  });

  it("requests permissions and stops tracks", async () => {
    const stopTrack = jest.fn();
    const mediaDevices = {
      getUserMedia: async () => ({
        getTracks: () => [{ stop: stopTrack }]
      })
    } as unknown as MediaDevices;

    await ensureAudioPermissions(mediaDevices);
    expect(stopTrack).toHaveBeenCalledTimes(1);
  });

  it("requests input stream with device id", async () => {
    const getUserMedia = jest.fn(async () => ({
      getTracks: () => []
    }));
    const mediaDevices = { getUserMedia } as unknown as MediaDevices;

    await requestAudioInputStream(mediaDevices, "device-123");
    expect(getUserMedia).toHaveBeenCalledWith({
      audio: expect.objectContaining({ deviceId: { exact: "device-123" } })
    });
  });

  it("creates analyser with fft size", () => {
    const analyserNode = { fftSize: 0 } as AnalyserNode;
    const context = {
      createAnalyser: () => analyserNode
    } as unknown as BaseAudioContext;

    const analyser = createAnalyser(context, 1024);
    expect(analyser).toBe(analyserNode);
    expect(analyserNode.fftSize).toBe(1024);
  });

  it("samples spectrum data", () => {
    const analyserNode = {
      frequencyBinCount: 8,
      getByteFrequencyData: (array: Uint8Array) => {
        array.set([128, 129, 130, 131, 132, 133, 134, 135]);
      }
    } as AnalyserNode;

    const buffer = sampleSpectrum(analyserNode);
    expect(buffer).toHaveLength(8);
    expect(buffer[0]).toBe(128);
    expect(buffer[7]).toBe(135);
  });

  it("samples RMS and peak meter data", () => {
    const analyserNode = {
      fftSize: 4,
      getFloatTimeDomainData: (array: Float32Array) => {
        array.set([0.5, -0.5, 0.25, -0.25]);
      }
    } as AnalyserNode;

    const reading = sampleMeter(analyserNode);
    expect(reading.peak).toBeCloseTo(0.5, 5);
    expect(reading.rms).toBeCloseTo(0.395, 3);
  });

  it("toggles stereo and mono routing", () => {
    class MockNode {
      connections: Array<{ destination: MockNode; output?: number; input?: number }> = [];

      connect(destination: MockNode, output?: number, input?: number): void {
        this.connections.push({ destination, output, input });
      }
    }

    class MockGainNode extends MockNode {
      gain = { value: 0 };
    }

    class MockContext {
      gains: MockGainNode[] = [];

      createGain(): MockGainNode {
        const node = new MockGainNode();
        this.gains.push(node);
        return node;
      }

      createChannelSplitter(_outputs: number): MockNode {
        void _outputs;
        return new MockNode();
      }

      createChannelMerger(_inputs: number): MockNode {
        void _inputs;
        return new MockNode();
      }
    }

    const context = new MockContext();
    const router = createStereoMonoRouter(context);

    expect(context.gains[2]?.gain.value).toBe(1);
    expect(context.gains[3]?.gain.value).toBe(0);

    router.setMono(true);
    expect(context.gains[2]?.gain.value).toBe(0);
    expect(context.gains[3]?.gain.value).toBe(1);
  });
});
