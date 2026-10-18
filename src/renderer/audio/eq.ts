export interface AudioParamLike {
  value: number;
}

export interface AudioNodeLike {
  connect(destination: AudioNodeLike): void;
  disconnect(destination?: AudioNodeLike): void;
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
  disconnect(): void;
}

export const DEFAULT_EQ_FREQUENCIES = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

export const THIRTY_BAND_FREQUENCIES = [
  25, 31, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000,
  2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000
];

export const getEqFrequencies = (bandCount: 10 | 30): number[] =>
  bandCount === 30 ? THIRTY_BAND_FREQUENCIES : DEFAULT_EQ_FREQUENCIES;

export interface EqualizerOptions {
  frequencies?: number[];
  q?: number;
  initialGain?: number;
  lowCutEnabled?: boolean;
  lowCutFrequency?: number;
  highCutEnabled?: boolean;
  highCutFrequency?: number;
}

const disconnectNodes = (nodes: AudioNodeLike[]) => {
  nodes.forEach((node) => {
    try {
      node.disconnect();
    } catch {
      // Continue cleanup even if a node was already disconnected.
    }
  });
};

export function createEqualizer(context: AudioContextLike, options?: EqualizerOptions): EqGraph {
  const frequencies = options?.frequencies ?? DEFAULT_EQ_FREQUENCIES;
  const q = options?.q ?? 1;
  const initialGain = options?.initialGain ?? 0;
  const lowCutEnabled = options?.lowCutEnabled ?? false;
  const highCutEnabled = options?.highCutEnabled ?? false;
  const lowCutFrequency = options?.lowCutFrequency ?? 80;
  const highCutFrequency = options?.highCutFrequency ?? 16000;
  const nodes: AudioNodeLike[] = [];
  const track = <T extends AudioNodeLike>(node: T): T => {
    nodes.push(node);
    return node;
  };
  try {
    const input = track(context.createGain());
    const output = track(context.createGain());
    const lowCut = track(context.createBiquadFilter());
    lowCut.type = lowCutEnabled ? "highpass" : "allpass";
    lowCut.frequency.value = lowCutFrequency;
    lowCut.Q.value = 0.7;
    const highCut = track(context.createBiquadFilter());
    highCut.type = highCutEnabled ? "lowpass" : "allpass";
    highCut.frequency.value = highCutFrequency;
    highCut.Q.value = 0.7;
    const bands = frequencies.map((frequency) => {
      const filter = track(context.createBiquadFilter());
      filter.type = "peaking";
      filter.frequency.value = frequency;
      filter.Q.value = q;
      filter.gain.value = initialGain;
      return filter;
    });

    const chain = [input, lowCut, ...bands, highCut, output];
    for (let index = 0; index < chain.length - 1; index += 1) {
      chain[index].connect(chain[index + 1]);
    }

    return {
      context,
      input,
      output,
      lowCut,
      highCut,
      bands,
      frequencies,
      disconnect: () => disconnectNodes(nodes)
    };
  } catch (error) {
    disconnectNodes(nodes);
    throw error;
  }
}

export function replaceEqualizer(
  previous: EqGraph,
  source: AudioNodeLike,
  destination: AudioNodeLike,
  options: EqualizerOptions,
  gains: number[]
): EqGraph {
  const candidate = createEqualizer(previous.context, options);
  try {
    gains.forEach((gain, index) => setBandGain(candidate, index, gain));
    candidate.output.connect(destination);
    source.connect(candidate.input);
    source.disconnect(previous.input);
  } catch (error) {
    try {
      source.disconnect(candidate.input);
    } catch {
      // The candidate may have failed before it was connected.
    }
    candidate.disconnect();
    throw error;
  }
  previous.disconnect();
  return candidate;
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
