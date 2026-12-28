import {
  createAnalyser,
  createStereoField,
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

  it("mixes width and balance", () => {
    const gains: Array<{ gain: { value: number }; connect: jest.Mock }> = [];
    const node = () => ({ connect: jest.fn() });
    const field = createStereoField({
      createGain: () => {
        const gain = { gain: { value: 0 }, connect: jest.fn() };
        gains.push(gain);
        return gain;
      },
      createChannelSplitter: node,
      createChannelMerger: node
    });
    // Order: left to left, right to left, left to right, right to right.
    const levels = () => gains.map(({ gain }) => gain.value);

    expect(levels()).toEqual([1, 0, 0, 1]);
    field.set(0, 0);
    expect(levels()).toEqual([0.5, 0.5, 0.5, 0.5]);
    field.set(2, 0);
    expect(levels()).toEqual([1.5, -0.5, -0.5, 1.5]);
    field.set(1, 0.5);
    expect(levels()).toEqual([0.5, 0, 0, 1]);
    expect(gains[1].connect).toHaveBeenCalledWith(field.output, 0, 0);
    expect(gains[2].connect).toHaveBeenCalledWith(field.output, 0, 1);
  });
});
