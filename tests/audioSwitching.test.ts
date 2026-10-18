import { createEqualizer, getEqFrequencies, replaceEqualizer } from "../src/renderer/audio/eq";
import { TestAudioContext, TestAudioNode } from "./helpers/audioContext";

describe("live EQ replacement", () => {
  it("retires every old node and keeps exactly one chain through repeated switches", () => {
    const context = new TestAudioContext();
    const source = new TestAudioNode();
    const master = new TestAudioNode();
    master.gain.value = 0.5;
    let graph = createEqualizer(context);
    source.connect(graph.input as TestAudioNode);
    graph.output.connect(master);
    for (const count of [30, 10, 30, 10, 30] as const) {
      const retired = context.nodes.slice();
      const previous = graph;
      graph = replaceEqualizer(
        graph,
        source,
        master,
        {
          frequencies: getEqFrequencies(count),
          q: 2.3,
          lowCutEnabled: true,
          lowCutFrequency: 95,
          highCutEnabled: true,
          highCutFrequency: 12500
        },
        new Array(count).fill(3)
      );
      expect(source.connections).toEqual(new Set([graph.input]));
      expect((graph.output as TestAudioNode).connections).toEqual(new Set([master]));
      expect(retired.every((node) => node.connections.size === 0)).toBe(true);
      expect(previous.bands.every((node) => (node as TestAudioNode).connections.size === 0)).toBe(
        true
      );
      expect(graph.bands).toHaveLength(count);
      expect(graph.bands.every((node) => node.gain.value === 3 && node.Q.value === 2.3)).toBe(true);
      expect(graph.lowCut?.type).toBe("highpass");
      expect(graph.lowCut?.frequency.value).toBe(95);
      expect(graph.highCut?.type).toBe("lowpass");
      expect(graph.highCut?.frequency.value).toBe(12500);
      expect(master.gain.value).toBe(0.5);
    }
  });

  it.each([
    "allocation",
    "internal connection",
    "output connection",
    "source connection",
    "retirement"
  ])("cleans up a failed %s and preserves the previous working path", (failure) => {
    const context = new TestAudioContext();
    const source = new TestAudioNode();
    const master = new TestAudioNode();
    const previous = createEqualizer(context);
    source.connect(previous.input as TestAudioNode);
    previous.output.connect(master);
    const firstCandidateNode = context.nodes.length;
    if (failure === "allocation") context.failFilterAt = context.filters.length + 4;
    if (failure === "source connection")
      jest.spyOn(source, "connect").mockImplementationOnce(() => {
        throw new Error("connect");
      });
    if (failure === "retirement")
      jest.spyOn(source, "disconnect").mockImplementationOnce(() => {
        throw new Error("disconnect");
      });
    const connect = TestAudioNode.prototype.connect;
    const spy = jest.spyOn(TestAudioNode.prototype, "connect").mockImplementation(function (
      this: TestAudioNode,
      destination
    ) {
      if (
        failure === "internal connection" ||
        (failure === "output connection" && destination === master)
      )
        throw new Error("connect");
      connect.call(this, destination);
    });
    expect(() =>
      replaceEqualizer(
        previous,
        source,
        master,
        { frequencies: getEqFrequencies(30) },
        new Array(30).fill(0)
      )
    ).toThrow();
    spy.mockRestore();
    expect(source.connections).toEqual(new Set([previous.input]));
    expect((previous.output as TestAudioNode).connections).toEqual(new Set([master]));
    expect((previous.input as TestAudioNode).connections.size).toBe(1);
    expect(
      context.nodes.slice(firstCandidateNode).every((node) => node.connections.size === 0)
    ).toBe(true);
  });
});
