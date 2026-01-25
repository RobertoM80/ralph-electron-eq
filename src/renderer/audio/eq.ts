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
  }
): EqGraph {
  const frequencies = options?.frequencies ?? DEFAULT_EQ_FREQUENCIES;
  const q = options?.q ?? 1;
  const initialGain = options?.initialGain ?? 0;
  const input = context.createGain();
  const output = context.createGain();
  const bands = frequencies.map((frequency) => {
    const filter = context.createBiquadFilter();
    filter.type = "peaking";
    filter.frequency.value = frequency;
    filter.Q.value = q;
    filter.gain.value = initialGain;
    return filter;
  });

  if (bands.length === 0) {
    input.connect(output);
    return { context, input, output, bands, frequencies };
  }

  input.connect(bands[0]);
  for (let index = 0; index < bands.length - 1; index += 1) {
    bands[index].connect(bands[index + 1]);
  }
  bands[bands.length - 1].connect(output);

  return { context, input, output, bands, frequencies };
}

export function setBandGain(graph: EqGraph, bandIndex: number, gain: number): void {
  if (bandIndex < 0 || bandIndex >= graph.bands.length) {
    throw new RangeError("Band index is out of range");
  }

  graph.bands[bandIndex].gain.value = gain;
}
