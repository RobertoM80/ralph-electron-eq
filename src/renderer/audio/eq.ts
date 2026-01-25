export interface AudioParamLike {
  value: number;
}

export interface AudioNodeLike {
  connect(destination: AudioNodeLike): void;
}

export type GainNodeLike = AudioNodeLike;

export interface BiquadFilterNodeLike extends AudioNodeLike {
  type: BiquadFilterType;
  frequency: AudioParamLike;
  gain: AudioParamLike;
  Q: AudioParamLike;
}

export interface AudioContextLike {
  createGain(): GainNodeLike;
  createBiquadFilter(): BiquadFilterNodeLike;
}

export interface EqGraph {
  context: AudioContextLike;
  input: GainNodeLike;
  output: GainNodeLike;
  lowCut?: BiquadFilterNodeLike;
  highCut?: BiquadFilterNodeLike;
  bands: BiquadFilterNodeLike[];
  frequencies: number[];
}

export const DEFAULT_EQ_FREQUENCIES = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

export function createEqualizer(
  context: AudioContextLike,
  options?: {
    frequencies?: number[];
    q?: number;
    initialGain?: number;
    lowCutEnabled?: boolean;
    lowCutFrequency?: number;
    highCutEnabled?: boolean;
    highCutFrequency?: number;
  }
): EqGraph {
  const frequencies = options?.frequencies ?? DEFAULT_EQ_FREQUENCIES;
  const q = options?.q ?? 1;
  const initialGain = options?.initialGain ?? 0;
  const lowCutEnabled = options?.lowCutEnabled ?? false;
  const highCutEnabled = options?.highCutEnabled ?? false;
  const lowCutFrequency = options?.lowCutFrequency ?? 80;
  const highCutFrequency = options?.highCutFrequency ?? 16000;
  const input = context.createGain();
  const output = context.createGain();
  const lowCut = context.createBiquadFilter();
  lowCut.type = lowCutEnabled ? "highpass" : "allpass";
  lowCut.frequency.value = lowCutFrequency;
  lowCut.Q.value = 0.7;
  const highCut = context.createBiquadFilter();
  highCut.type = highCutEnabled ? "lowpass" : "allpass";
  highCut.frequency.value = highCutFrequency;
  highCut.Q.value = 0.7;
  const bands = frequencies.map((frequency) => {
    const filter = context.createBiquadFilter();
    filter.type = "peaking";
    filter.frequency.value = frequency;
    filter.Q.value = q;
    filter.gain.value = initialGain;
    return filter;
  });

  if (bands.length === 0) {
    input.connect(lowCut);
    lowCut.connect(highCut);
    highCut.connect(output);
    return { context, input, output, lowCut, highCut, bands, frequencies };
  }

  input.connect(lowCut);
  lowCut.connect(bands[0]);
  for (let index = 0; index < bands.length - 1; index += 1) {
    bands[index].connect(bands[index + 1]);
  }
  bands[bands.length - 1].connect(highCut);
  highCut.connect(output);

  return { context, input, output, lowCut, highCut, bands, frequencies };
}

export function setBandGain(graph: EqGraph, bandIndex: number, gain: number): void {
  if (bandIndex < 0 || bandIndex >= graph.bands.length) {
    throw new RangeError("Band index is out of range");
  }

  graph.bands[bandIndex].gain.value = gain;
}

export function setBandQ(graph: EqGraph, bandIndex: number, q: number): void {
  if (bandIndex < 0 || bandIndex >= graph.bands.length) {
    throw new RangeError("Band index is out of range");
  }

  graph.bands[bandIndex].Q.value = q;
}

export function setAllBandQ(graph: EqGraph, q: number): void {
  graph.bands.forEach((band) => {
    band.Q.value = q;
  });
}

export function setLowCut(graph: EqGraph, frequency: number, enabled: boolean): void {
  if (!graph.lowCut) {
    return;
  }
  graph.lowCut.frequency.value = frequency;
  graph.lowCut.type = enabled ? "highpass" : "allpass";
}

export function setHighCut(graph: EqGraph, frequency: number, enabled: boolean): void {
  if (!graph.highCut) {
    return;
  }
  graph.highCut.frequency.value = frequency;
  graph.highCut.type = enabled ? "lowpass" : "allpass";
}
