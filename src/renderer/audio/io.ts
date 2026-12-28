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

/** What the computer is playing. Windows silences the default output while this runs. */
export async function requestSystemAudioStream(mediaDevices: MediaDevices): Promise<MediaStream> {
  const stream = await mediaDevices.getDisplayMedia({
    video: true, // required by the API, dropped right away
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
  });
  stream.getVideoTracks().forEach((track) => {
    track.stop();
    stream.removeTrack(track);
  });
  return stream;
}

export async function listAudioOutputs(mediaDevices: MediaDevices): Promise<MediaDeviceInfo[]> {
  const devices = await mediaDevices.enumerateDevices();
  // "communications" is a Windows alias of a device that is already in the list.
  return devices.filter(
    (device) => device.kind === "audiooutput" && device.deviceId !== "communications"
  );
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

export type StereoField = {
  input: ChannelSplitterNodeLike;
  output: ChannelMergerNodeLike;
  set: (width: number, balance: number) => void;
};

/** Stereo width (0 mono, 1 unchanged, 2 wide) and balance (-1 left, 1 right). */
export function createStereoField(context: StereoContextLike): StereoField {
  const input = context.createChannelSplitter(2);
  const output = context.createChannelMerger(2);
  const route = (from: number, to: number) => {
    const node = context.createGain();
    input.connect(node, from, 0);
    node.connect(output, 0, to);
    return node.gain;
  };
  const leftToLeft = route(0, 0);
  const rightToLeft = route(1, 0);
  const leftToRight = route(0, 1);
  const rightToRight = route(1, 1);

  const set = (width: number, balance: number) => {
    const same = (1 + width) / 2;
    const cross = (1 - width) / 2;
    const left = Math.min(1, 1 - balance);
    const right = Math.min(1, 1 + balance);
    leftToLeft.value = same * left;
    rightToLeft.value = cross * left;
    leftToRight.value = cross * right;
    rightToRight.value = same * right;
  };

  set(1, 0);
  return { input, output, set };
}

export type Limiter = {
  input: AudioNode;
  output: AudioNode;
  setActive: (active: boolean) => void;
};

/** Safety net at the end of the chain: peaks stay below full scale instead of clipping. */
export function createLimiter(context: BaseAudioContext): Limiter {
  const compressor = context.createDynamicsCompressor();
  const trim = context.createGain();
  compressor.knee.value = 0;
  compressor.attack.value = 0.001;
  compressor.release.value = 0.1;
  compressor.connect(trim);

  const setActive = (active: boolean) => {
    compressor.threshold.value = active ? -2 : 0;
    compressor.ratio.value = active ? 20 : 1;
    // The Web Audio compressor adds make-up gain: 0.6 of the reduction at full scale. Undo it.
    trim.gain.value = active ? Math.pow(10, (-1.9 * 0.6) / 20) : 1;
  };

  setActive(true);
  return { input: compressor, output: trim, setActive };
}
