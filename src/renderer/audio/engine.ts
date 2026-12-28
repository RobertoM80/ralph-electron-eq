import { createEqualizer, createFilterBank, GRAPHIC_Q } from "./eq";
import { MAX_CORRECTION_BANDS } from "./headphones";
import {
  createAnalyser,
  createLimiter,
  createStereoAnalysers,
  createStereoField,
  requestAudioInputStream,
  requestSystemAudioStream,
  routeToOutput
} from "./io";
import { MAX_BANDS } from "../../shared/eqSettings";

export type EngineSource =
  | { kind: "device"; deviceId: string }
  | { kind: "system" }
  | { kind: "file"; url: string; position: number };

/** The three filter stages, in order. Also built offline, to compute the response curve. */
export function createFilterStages(context: BaseAudioContext) {
  return {
    correction: createFilterBank(context, MAX_CORRECTION_BANDS),
    parametric: createFilterBank(context, MAX_BANDS),
    graphic: createEqualizer(context, { q: GRAPHIC_Q })
  };
}

export type FilterStages = ReturnType<typeof createFilterStages>;

// Chromium has this; TypeScript's DOM types do not yet.
type SinkContext = AudioContext & { setSinkId(id: string): Promise<void> };

export async function startEngine(source: EngineSource, outputId: string, onEnded: () => void) {
  let stream: MediaStream | null = null;
  let context: AudioContext | null = null;
  let player: HTMLAudioElement | null = null;

  const stop = () => {
    player?.pause();
    stream?.getTracks().forEach((track) => track.stop());
    if (context && context.state !== "closed") {
      void context.close();
    }
  };

  try {
    if (source.kind === "device") {
      stream = await requestAudioInputStream(navigator.mediaDevices, source.deviceId);
    } else if (source.kind === "system") {
      stream = await requestSystemAudioStream(navigator.mediaDevices);
    }

    context = new AudioContext();
    const setOutput = (id: string) =>
      (context as SinkContext).setSinkId(id === "default" ? "" : id);
    if (outputId && outputId !== "default") {
      await setOutput(outputId);
    }

    // Force two channels, so a mono microphone reaches both sides and both meters.
    const input = context.createGain();
    input.channelCount = 2;
    input.channelCountMode = "explicit";
    if (source.kind === "file") {
      player = new Audio(source.url);
      player.loop = true;
      player.currentTime = source.position;
      context.createMediaElementSource(player).connect(input);
    } else if (stream) {
      context.createMediaStreamSource(stream).connect(input);
      stream.getAudioTracks()[0]?.addEventListener("ended", onEnded);
    }

    const stages = createFilterStages(context);
    const { correction, parametric, graphic } = stages;
    const level = context.createGain();
    const field = createStereoField(context);
    const limiter = createLimiter(context);
    const spectrum = createAnalyser(context, 8192);
    spectrum.minDecibels = -90;
    spectrum.maxDecibels = -15;

    const wire = (from: unknown, to: unknown) => (from as AudioNode).connect(to as AudioNode);
    wire(input, correction[0]);
    wire(correction[correction.length - 1], parametric[0]);
    wire(parametric[parametric.length - 1], graphic.input);
    wire(graphic.output, level);
    wire(level, field.input);
    wire(field.output, limiter.input);
    wire(limiter.output, spectrum);
    routeToOutput(limiter.output, context);

    if (player) {
      await player.play();
    }

    return {
      stages,
      level,
      field,
      limiter,
      spectrum,
      player,
      sampleRate: context.sampleRate,
      inputMeters: createStereoAnalysers(input, context),
      outputMeters: createStereoAnalysers(limiter.output, context),
      setOutput,
      stop
    };
  } catch (error) {
    stop();
    throw error;
  }
}

export type AudioEngine = Awaited<ReturnType<typeof startEngine>>;
