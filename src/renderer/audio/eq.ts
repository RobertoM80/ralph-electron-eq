import type { ParametricBand } from "../../shared/eqSettings";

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

export const DEFAULT_EQ_FREQUENCIES = [
  25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600,
  2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000
];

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
  lowCut.Q.value = filterQ("highpass", Math.SQRT1_2);
  const highCut = context.createBiquadFilter();
  highCut.type = highCutEnabled ? "lowpass" : "allpass";
  highCut.frequency.value = highCutFrequency;
  highCut.Q.value = filterQ("lowpass", Math.SQRT1_2);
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

export const graphFilters = (graph: EqGraph): BiquadFilterNodeLike[] =>
  [graph.lowCut, ...graph.bands, graph.highCut].filter((filter) => filter !== undefined);

/** A chain of filters that do nothing until setFilterBank gives them bands. */
export function createFilterBank(context: AudioContextLike, size: number): BiquadFilterNodeLike[] {
  const bank = Array.from({ length: size }, () => context.createBiquadFilter());
  bank.slice(1).forEach((filter, index) => bank[index].connect(filter));
  setFilterBank(bank, []);
  return bank;
}

// Web Audio reads Q in dB for these two types and as a plain ratio for the others.
const filterQ = (type: BiquadFilterType, q: number) =>
  type === "lowpass" || type === "highpass" ? 20 * Math.log10(q) : q;

export function setFilterBank(bank: BiquadFilterNodeLike[], bands: ParametricBand[]): void {
  bank.forEach((filter, index) => {
    const band = bands[index] ?? { type: "peaking", frequency: 1000, gain: 0, q: 1 };
    filter.type = band.type;
    filter.frequency.value = band.frequency;
    filter.gain.value = band.gain;
    filter.Q.value = filterQ(band.type, band.q);
  });
}

/** Combined gain in dB of a chain of filters at each frequency. */
export function getResponseDb(filters: BiquadFilterNodeLike[], frequencies: number[]): number[] {
  const hz = new Float32Array(frequencies);
  const magnitude = new Float32Array(hz.length);
  const phase = new Float32Array(hz.length);
  const total = new Array<number>(hz.length).fill(0);
  filters.forEach((filter) => {
    (filter as unknown as BiquadFilterNode).getFrequencyResponse(hz, magnitude, phase);
    magnitude.forEach((value, index) => {
      total[index] += 20 * Math.log10(Math.max(value, 1e-6));
    });
  });
  return total;
}

/** Wide enough for a smooth curve between faders, narrow enough for solveBandGains to work. */
export const GRAPHIC_Q = 2;

/**
 * Neighbouring bands overlap and add up, so faders at +6 would give about +18 dB. This finds the
 * filter gains whose sum passes through the faders, and leaves them set on the graph.
 */
export function solveBandGains(graph: EqGraph, faders: number[]): number[] {
  let gains = faders;
  // ponytail: fixed step and count, tuned for GRAPHIC_Q; retune both if that changes.
  for (let round = 0; round < 20; round += 1) {
    gains.forEach((gain, index) => setBandGain(graph, index, gain));
    const response = getResponseDb(graph.bands, graph.frequencies);
    gains = gains.map((gain, index) =>
      Math.min(24, Math.max(-24, gain + 0.35 * (faders[index] - response[index])))
    );
  }
  return gains;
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
