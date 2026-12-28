import { formatFrequencyLabel } from "./layout";

const MIN_HZ = 20;
const DECADES = 3; // 20 Hz to 20 kHz
const RANGE_DB = 18;
const TOP = 12;
const AXIS_HEIGHT = 24;
const BAR_PITCH = 7;

/** Colour means pitch everywhere in the app: red for lows through to violet for highs. */
export const pitchColor = (hz: number, alpha = 1) => {
  const position = Math.min(1, Math.max(0, Math.log10(hz / MIN_HZ) / DECADES));
  return `oklch(0.78 0.16 ${20 + 290 * position} / ${alpha})`;
};

export interface GraphData {
  /** Combined response in dB, evenly spaced on the log frequency axis. */
  curve: number[];
  /** Headphone correction alone, drawn as a dashed line. */
  correction: number[] | null;
  spectrum: { levels: Uint8Array; sampleRate: number } | null;
}

export const curveFrequencies = Array.from(
  { length: 400 },
  (_, i) => MIN_HZ * Math.pow(10, (DECADES * i) / 399)
);

export function createGraph(canvas: HTMLCanvasElement) {
  let width = 0;
  let height = 0;
  let peaks: number[] = [];

  const xOf = (hz: number) => (Math.log10(hz / MIN_HZ) / DECADES) * width;
  const yOf = (db: number) =>
    TOP + ((RANGE_DB - db) / (2 * RANGE_DB)) * (height - AXIS_HEIGHT - TOP);
  const hzAt = (x: number) => MIN_HZ * Math.pow(10, (DECADES * x) / width);
  const dbAt = (y: number) =>
    RANGE_DB - ((y - TOP) / (height - AXIS_HEIGHT - TOP)) * (2 * RANGE_DB);

  const resize = () => {
    const scale = window.devicePixelRatio || 1;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    canvas.getContext("2d")?.setTransform(scale, 0, 0, scale, 0, 0);
  };

  const drawGrid = (context: CanvasRenderingContext2D) => {
    context.font = '500 11px "Archivo Variable", sans-serif';
    context.lineWidth = 1;
    context.fillStyle = "#9db5b8";
    [12, 6, 0, -6, -12].forEach((db) => {
      const y = Math.round(yOf(db)) + 0.5;
      context.strokeStyle = `rgba(234, 243, 241, ${db === 0 ? 0.3 : 0.08})`;
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(width, y);
      context.stroke();
      context.fillText(db > 0 ? `+${db}` : db === 0 ? "0 dB" : `${db}`, 8, y - 4);
    });
    context.textAlign = "center";
    [50, 100, 200, 500, 1000, 2000, 5000, 10000].forEach((hz) => {
      context.fillText(formatFrequencyLabel(hz), xOf(hz), height - 8);
    });
    context.textAlign = "left";
  };

  const drawSpectrum = (
    context: CanvasRenderingContext2D,
    { levels, sampleRate }: NonNullable<GraphData["spectrum"]>
  ) => {
    const floor = height - AXIS_HEIGHT;
    const count = Math.floor(width / BAR_PITCH);
    const binOf = (hz: number) => (hz / (sampleRate / 2)) * levels.length;
    if (peaks.length !== count) {
      peaks = new Array(count).fill(0);
    }
    for (let bar = 0; bar < count; bar += 1) {
      const from = binOf(hzAt(bar * BAR_PITCH));
      const to = binOf(hzAt((bar + 1) * BAR_PITCH));
      const first = Math.min(levels.length - 1, Math.floor(from));
      let level = 0;
      if (to - from < 1) {
        // Several bars share one bin at the low end: blend neighbours so it does not look stepped.
        const next = Math.min(levels.length - 1, first + 1);
        level = levels[first] + (levels[next] - levels[first]) * (from - first);
      } else {
        for (let bin = first; bin < Math.min(levels.length, to); bin += 1) {
          level = Math.max(level, levels[bin]);
        }
      }
      peaks[bar] = Math.max(level, peaks[bar] - 1.2);
      const color = pitchColor(hzAt((bar + 0.5) * BAR_PITCH));
      const barHeight = (level / 255) * (floor - TOP);
      context.fillStyle = color;
      context.globalAlpha = 0.25 + 0.5 * (level / 255);
      context.fillRect(bar * BAR_PITCH + 1, floor - barHeight, BAR_PITCH - 2, barHeight);
      if (peaks[bar] > 2) {
        context.globalAlpha = 0.9;
        const peakY = floor - (peaks[bar] / 255) * (floor - TOP);
        context.fillRect(bar * BAR_PITCH + 1, peakY - 2, BAR_PITCH - 2, 2);
      }
    }
    context.globalAlpha = 1;
  };

  const tracePath = (context: CanvasRenderingContext2D, values: number[]) => {
    context.beginPath();
    values.forEach((db, index) => context.lineTo(xOf(curveFrequencies[index]), yOf(db)));
  };

  const draw = ({ curve, correction, spectrum }: GraphData) => {
    const context = canvas.getContext("2d");
    if (!context || width === 0) {
      return;
    }
    context.clearRect(0, 0, width, height);
    if (spectrum) {
      drawSpectrum(context, spectrum);
    } else {
      peaks = [];
    }
    drawGrid(context);

    context.save();
    context.beginPath();
    context.rect(0, 0, width, height - AXIS_HEIGHT);
    context.clip();

    const pitch = context.createLinearGradient(0, 0, width, 0);
    for (let stop = 0; stop <= 12; stop += 1) {
      pitch.addColorStop(stop / 12, pitchColor(MIN_HZ * Math.pow(10, (DECADES * stop) / 12), 0.38));
    }
    tracePath(context, curve);
    context.lineTo(width, yOf(0));
    context.lineTo(0, yOf(0));
    context.fillStyle = pitch;
    context.fill();

    if (correction) {
      context.setLineDash([5, 5]);
      context.lineWidth = 1.5;
      context.strokeStyle = "rgba(234, 243, 241, 0.55)";
      tracePath(context, correction);
      context.stroke();
      context.setLineDash([]);
    }

    context.lineWidth = 2.5;
    context.lineJoin = "round";
    context.strokeStyle = "#eaf3f1";
    tracePath(context, curve);
    context.stroke();
    context.restore();
  };

  return { xOf, yOf, hzAt, dbAt, resize, draw };
}
