/**
 * @jest-environment jsdom
 */
import { DEFAULT_EQ_FREQUENCIES } from "../src/renderer/audio/eq";

// Mock canvas and context for testing
class MockCanvasRenderingContext2D {
  fillStyle = "";
  strokeStyle = "";
  lineWidth = 1;
  clearRect = jest.fn();
  fillRect = jest.fn();
  beginPath = jest.fn();
  moveTo = jest.fn();
  lineTo = jest.fn();
  quadraticCurveTo = jest.fn();
  arc = jest.fn();
  stroke = jest.fn();
  fill = jest.fn();
}

class MockCanvas {
  width = 760;
  height = 160;
  getContext = jest.fn().mockReturnValue(new MockCanvasRenderingContext2D());
}

// Mock the sampleWaveform function
const mockSampleWaveform = jest.fn().mockReturnValue(new Uint8Array(2048).fill(128));

// Test helper functions extracted from renderer.ts
function formatDb(value: number): string {
  return `${value > 0 ? "+" : ""}${value} dB`;
}

function setSliderFill(slider: HTMLInputElement, value: number): void {
  const min = Number(slider.min);
  const max = Number(slider.max);
  if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) {
    return;
  }
  const percent = ((value - min) / (max - min)) * 100;
  slider.style.setProperty("--value", `${Math.min(100, Math.max(0, percent))}%`);
}

function dbToGain(db: number): number {
  return Math.pow(10, db / 20);
}

function dbFromLinear(value: number): string {
  if (value <= 0.000001) {
    return "-inf dB";
  }
  const db = 20 * Math.log10(value);
  const formatted = `${db.toFixed(1)} dB`;
  return db > 0 ? `+${formatted}` : formatted;
}

function drawResponse(gains: number[], canvas: HTMLCanvasElement): void {
  const context = canvas.getContext("2d");
  if (!context) {
    return;
  }

  const width = canvas.width;
  const height = canvas.height;
  const padding = 14;
  const minDb = -12;
  const maxDb = 12;
  const minLog = Math.log10(DEFAULT_EQ_FREQUENCIES[0]);
  const maxLog = Math.log10(DEFAULT_EQ_FREQUENCIES[DEFAULT_EQ_FREQUENCIES.length - 1]);

  context.clearRect(0, 0, width, height);
  context.fillStyle = "#0b121a";
  context.fillRect(0, 0, width, height);

  context.strokeStyle = "rgba(255, 255, 255, 0.08)";
  context.lineWidth = 1;
  const gridLines = 4;
  for (let i = 0; i <= gridLines; i += 1) {
    const y = padding + (i / gridLines) * (height - padding * 2);
    context.beginPath();
    context.moveTo(padding, y);
    context.lineTo(width - padding, y);
    context.stroke();
  }

  const zeroY = padding + ((maxDb - 0) / (maxDb - minDb)) * (height - padding * 2);
  context.strokeStyle = "rgba(255, 138, 61, 0.35)";
  context.beginPath();
  context.moveTo(padding, zeroY);
  context.lineTo(width - padding, zeroY);
  context.stroke();

  const points = DEFAULT_EQ_FREQUENCIES.map((frequency, index) => {
    const logPosition = (Math.log10(frequency) - minLog) / (maxLog - minLog);
    const x = padding + logPosition * (width - padding * 2);
    const gain = gains[index] ?? 0;
    const clampedGain = Math.min(maxDb, Math.max(minDb, gain));
    const y = padding + ((maxDb - clampedGain) / (maxDb - minDb)) * (height - padding * 2);
    return { x, y };
  });

  context.strokeStyle = "#2dd4bf";
  context.lineWidth = 2;
  context.beginPath();
  points.forEach((point, index) => {
    if (index === 0) {
      context.moveTo(point.x, point.y);
      return;
    }
    const previous = points[index - 1];
    const midpointX = (previous.x + point.x) / 2;
    const midpointY = (previous.y + point.y) / 2;
    context.quadraticCurveTo(previous.x, previous.y, midpointX, midpointY);
  });
  const lastPoint = points[points.length - 1];
  if (lastPoint) {
    context.lineTo(lastPoint.x, lastPoint.y);
  }
  context.stroke();

  context.fillStyle = "#ff8a3d";
  points.forEach((point) => {
    context.beginPath();
    context.arc(point.x, point.y, 3, 0, Math.PI * 2);
    context.fill();
  });
}

function drawWaveform(
  analyser: AnalyserNode,
  canvasElement: HTMLCanvasElement | MockCanvas
): () => void {
  const context = canvasElement.getContext("2d");
  if (!context) {
    return () => undefined;
  }

  let rafId = 0;
  const render = () => {
    const data = mockSampleWaveform(analyser);
    context.clearRect(0, 0, canvasElement.width, canvasElement.height);
    context.fillStyle = "#0f1729";
    context.fillRect(0, 0, canvasElement.width, canvasElement.height);
    context.strokeStyle = "#6ee7b7";
    context.lineWidth = 2;
    context.beginPath();
    const sliceWidth = canvasElement.width / data.length;
    let x = 0;
    data.forEach((value: number, index: number) => {
      const v = value / 128;
      const y = (v * canvasElement.height) / 2;
      if (index === 0) {
        context.moveTo(x, y);
      } else {
        context.lineTo(x, y);
      }
      x += sliceWidth;
    });
    context.stroke();
    rafId = window.requestAnimationFrame(render);
  };

  render();
  return () => window.cancelAnimationFrame(rafId);
}

describe("renderer visualization functions", () => {
  describe("formatDb", () => {
    it("formats positive values with + sign", () => {
      expect(formatDb(6)).toBe("+6 dB");
      expect(formatDb(12)).toBe("+12 dB");
    });

    it("formats zero and negative values", () => {
      expect(formatDb(0)).toBe("0 dB");
      expect(formatDb(-3)).toBe("-3 dB");
      expect(formatDb(-12)).toBe("-12 dB");
    });
  });

  describe("setSliderFill", () => {
    beforeEach(() => {
      document.body.innerHTML = '<input type="range" min="-12" max="12" value="0">';
    });

    it("sets CSS variable for slider fill percentage", () => {
      const slider = document.querySelector("input") as HTMLInputElement;
      setSliderFill(slider, 6);

      expect(slider.style.getPropertyValue("--value")).toBe("75%");
    });

    it("handles min and max values correctly", () => {
      const slider = document.querySelector("input") as HTMLInputElement;

      setSliderFill(slider, -12);
      expect(slider.style.getPropertyValue("--value")).toBe("0%");

      setSliderFill(slider, 12);
      expect(slider.style.getPropertyValue("--value")).toBe("100%");

      setSliderFill(slider, 0);
      expect(slider.style.getPropertyValue("--value")).toBe("50%");
    });

    it("handles invalid min/max gracefully", () => {
      const slider = document.querySelector("input") as HTMLInputElement;
      slider.min = "invalid";
      slider.max = "invalid";

      setSliderFill(slider, 6);
      expect(slider.style.getPropertyValue("--value")).toBe("");
    });
  });

  describe("dbToGain", () => {
    it("converts dB to linear gain", () => {
      expect(dbToGain(0)).toBeCloseTo(1, 5);
      expect(dbToGain(6)).toBeCloseTo(1.995, 2);
      expect(dbToGain(-6)).toBeCloseTo(0.501, 2);
      expect(dbToGain(-Infinity)).toBe(0);
    });
  });

  describe("dbFromLinear", () => {
    it("converts linear gain to dB", () => {
      expect(dbFromLinear(1)).toBe("0.0 dB");
      expect(dbFromLinear(0)).toBe("-inf dB");
      expect(dbFromLinear(0.5)).toBe("-6.0 dB");
      expect(dbFromLinear(2)).toBe("+6.0 dB");
    });

    it("handles very small values", () => {
      expect(dbFromLinear(0.000001)).toBe("-inf dB");
    });
  });

  describe("drawResponse", () => {
    let canvas: MockCanvas;
    let context: MockCanvasRenderingContext2D;

    beforeEach(() => {
      canvas = new MockCanvas();
      context = canvas.getContext() as MockCanvasRenderingContext2D;
      jest.clearAllMocks();
    });

    it("draws frequency response curve", () => {
      const gains = [0, 3, 6, 3, 0, -3, -6, -3, 0, 3];
      drawResponse(gains, canvas as unknown as HTMLCanvasElement);

      expect(context.clearRect).toHaveBeenCalledWith(0, 0, canvas.width, canvas.height);
      expect(context.fillRect).toHaveBeenCalledWith(0, 0, canvas.width, canvas.height);
      expect(context.beginPath).toHaveBeenCalled();
      expect(context.stroke).toHaveBeenCalled();
    });

    it("draws flat response for zero gains", () => {
      const gains = new Array(10).fill(0);
      drawResponse(gains, canvas as unknown as HTMLCanvasElement);

      expect(context.clearRect).toHaveBeenCalled();
      expect(context.stroke).toHaveBeenCalled();
    });

    it("handles extreme gain values", () => {
      const gains = [12, 12, -12, -12, 12, 12, -12, -12, 12, 12];
      drawResponse(gains, canvas as unknown as HTMLCanvasElement);

      expect(context.clearRect).toHaveBeenCalled();
      expect(context.stroke).toHaveBeenCalled();
    });

    it("returns early if no context", () => {
      canvas.getContext = jest.fn().mockReturnValue(null);

      expect(() => drawResponse([0, 1, 2], canvas as unknown as HTMLCanvasElement)).not.toThrow();
      expect(context.clearRect).not.toHaveBeenCalled();
    });
  });

  describe("drawWaveform", () => {
    let canvas: MockCanvas;
    let context: MockCanvasRenderingContext2D;
    let mockAnalyser: jest.Mocked<AnalyserNode>;

    beforeEach(() => {
      canvas = new MockCanvas();
      context = canvas.getContext() as MockCanvasRenderingContext2D;
      mockAnalyser = {
        getByteTimeDomainData: jest.fn(),
        getFloatTimeDomainData: jest.fn(),
        frequencyBinCount: 1024,
        fftSize: 2048
      } as unknown as jest.Mocked<AnalyserNode>;
      jest.clearAllMocks();
    });

    it("draws waveform visualization", () => {
      const cancelFn = drawWaveform(mockAnalyser, canvas as unknown as HTMLCanvasElement);

      expect(context.clearRect).toHaveBeenCalled();
      expect(context.fillRect).toHaveBeenCalled();
      expect(context.beginPath).toHaveBeenCalled();
      expect(context.stroke).toHaveBeenCalled();
      expect(typeof cancelFn).toBe("function");
    });

    it("returns cleanup function", () => {
      const cancelFn = drawWaveform(mockAnalyser, canvas as unknown as HTMLCanvasElement);
      const cancelSpy = jest.spyOn(window, "cancelAnimationFrame");

      cancelFn();

      expect(cancelSpy).toHaveBeenCalled();
    });

    it("returns early if no context", () => {
      canvas.getContext = jest.fn().mockReturnValue(null);
      const cancelFn = drawWaveform(mockAnalyser, canvas as unknown as HTMLCanvasElement);

      expect(typeof cancelFn).toBe("function");
      expect(context.clearRect).not.toHaveBeenCalled();
    });
  });
});
