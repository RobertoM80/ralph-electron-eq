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
  const constraints: MediaStreamConstraints = {
    audio: deviceId ? { deviceId: { exact: deviceId } } : true
  };
  return mediaDevices.getUserMedia(constraints);
}

export function routeToOutput(node: AudioNode, context: BaseAudioContext): void {
  node.connect(context.destination);
}

export function createAnalyser(context: BaseAudioContext, fftSize = 2048): AnalyserNode {
  const analyser = context.createAnalyser();
  analyser.fftSize = fftSize;
  return analyser;
}

export function sampleWaveform(analyser: AnalyserNode): Uint8Array {
  const buffer = new Uint8Array(analyser.fftSize);
  analyser.getByteTimeDomainData(buffer);
  return buffer;
}
