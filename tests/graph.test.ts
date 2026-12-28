import { createStereoAnalysers } from "../src/renderer/audio/io";
import { createGraph } from "../src/renderer/ui/graph";

describe("graph and meters", () => {
  it("draws each part of the spectrum at its place on a log frequency axis", () => {
    const bars: Array<{ x: number; height: number }> = [];
    const context = new Proxy({} as Record<string, unknown>, {
      get: (target, key: string) =>
        key === "fillRect"
          ? (x: number, _y: number, _width: number, height: number) => bars.push({ x, height })
          : (target[key] ?? (() => ({ addColorStop: () => undefined })))
    });
    const canvas = document.createElement("canvas");
    Object.defineProperties(canvas, { clientWidth: { value: 900 }, clientHeight: { value: 400 } });
    canvas.getContext = (() => context) as unknown as typeof canvas.getContext;
    const graph = createGraph(canvas);
    graph.resize();
    expect([20, 200, 2000, 20000].map(graph.xOf)).toEqual([0, 300, 600, 900]);

    const levels = new Uint8Array(4096);
    levels[Math.round((2000 / 24000) * levels.length)] = 255;
    graph.draw({ curve: [], correction: null, spectrum: { levels, sampleRate: 48000 } });
    const tallest = bars.reduce((best, bar) => (bar.height > best.height ? bar : best));
    expect(Math.abs(tallest.x - 600)).toBeLessThan(8);
  });

  it("measures left and right separately", () => {
    const splitter = { connect: jest.fn() };
    const context = {
      createChannelSplitter: () => splitter,
      createAnalyser: () => ({})
    } as unknown as BaseAudioContext;
    const [left, right] = createStereoAnalysers(
      { connect: jest.fn() } as unknown as AudioNode,
      context
    );
    expect(left).not.toBe(right);
    expect(splitter.connect.mock.calls).toEqual([
      [left, 0],
      [right, 1]
    ]);
  });
});
