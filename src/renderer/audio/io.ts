export async function listAudioInputs(mediaDevices: MediaDevices): Promise<MediaDeviceInfo[]> {
  const devices = await mediaDevices.enumerateDevices();
  return devices.filter((device) => device.kind === "audioinput");
}

export async function ensureAudioPermissions(mediaDevices: MediaDevices): Promise<void> {
  const stream = await mediaDevices.getUserMedia({ audio: true });
  stream.getTracks().forEach((track) => track.stop());
}

export async function requestAudioInputStream(
  mediaDevices: MediaDevices,
  deviceId?: string
): Promise<MediaStream> {
  return mediaDevices.getUserMedia({
    audio: {
      ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
      // Browser voice processing is on by default: it gates music and folds it to mono.
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      channelCount: { ideal: 2 }
    }
  });
}

export function routeToOutput(node: AudioNode, context: BaseAudioContext): void {
  node.connect(context.destination);
}

export function createAnalyser(context: BaseAudioContext, fftSize = 2048): AnalyserNode {
  const analyser = context.createAnalyser();
  analyser.fftSize = fftSize;
  return analyser;
}

/** One analyser per channel, for a left/right level meter. */
export function createStereoAnalysers(
  node: AudioNode,
  context: BaseAudioContext
): [AnalyserNode, AnalyserNode] {
  const splitter = context.createChannelSplitter(2);
  const left = createAnalyser(context);
  const right = createAnalyser(context);
  node.connect(splitter);
  splitter.connect(left, 0);
  splitter.connect(right, 1);
  return [left, right];
}

export function sampleSpectrum(analyser: AnalyserNode): Uint8Array {
  const buffer = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteFrequencyData(buffer);
  return buffer;
}

export type MeterReading = {
  rms: number;
  peak: number;
};

export function sampleMeter(analyser: AnalyserNode): MeterReading {
  const buffer = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(buffer);
  let sum = 0;
  let peak = 0;
  buffer.forEach((value) => {
    const abs = Math.abs(value);
    sum += value * value;
    if (abs > peak) {
      peak = abs;
    }
  });
  const rms = Math.sqrt(sum / buffer.length);
  return { rms, peak };
}

export interface AudioNodeLike {
  connect(destination: AudioNodeLike, output?: number, input?: number): void;
}

export interface GainNodeLike extends AudioNodeLike {
  gain: { value: number };
}

export interface ChannelSplitterNodeLike extends AudioNodeLike {
  connect(destination: AudioNodeLike, output?: number, input?: number): void;
}

export type ChannelMergerNodeLike = AudioNodeLike;

export interface StereoContextLike {
  createGain(): GainNodeLike;
  createChannelSplitter(numberOfOutputs: number): ChannelSplitterNodeLike;
  createChannelMerger(numberOfInputs: number): ChannelMergerNodeLike;
}

export type StereoRouter = {
  input: GainNodeLike;
  output: GainNodeLike;
  setMono: (mono: boolean) => void;
};

export function createStereoMonoRouter(context: StereoContextLike): StereoRouter {
  const input = context.createGain();
  const output = context.createGain();
  const splitter = context.createChannelSplitter(2);
  const merger = context.createChannelMerger(2);
  const stereoGain = context.createGain();
  const monoGain = context.createGain();
  const leftGain = context.createGain();
  const rightGain = context.createGain();
  const monoSum = context.createGain();

  leftGain.gain.value = 0.5;
  rightGain.gain.value = 0.5;

  input.connect(stereoGain);
  stereoGain.connect(output);

  input.connect(splitter);
  splitter.connect(leftGain, 0, 0);
  splitter.connect(rightGain, 1, 0);
  leftGain.connect(monoSum);
  rightGain.connect(monoSum);
  monoSum.connect(merger, 0, 0);
  monoSum.connect(merger, 0, 1);
  merger.connect(monoGain);
  monoGain.connect(output);

  const setMono = (mono: boolean) => {
    stereoGain.gain.value = mono ? 0 : 1;
    monoGain.gain.value = mono ? 1 : 0;
  };

  setMono(false);

  return { input, output, setMono };
}
