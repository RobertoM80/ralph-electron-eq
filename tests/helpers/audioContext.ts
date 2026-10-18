// Track real routing relationships rather than only counting connect calls.
export class TestAudioNode {
  connections = new Set<TestAudioNode>();
  gain = { value: 1 };
  frequency = { value: 0 };
  Q = { value: 1 };
  type: BiquadFilterType = "peaking";
  fftSize = 2048;

  connect(destination: TestAudioNode): void {
    this.connections.add(destination);
  }

  disconnect(destination?: TestAudioNode): void {
    if (destination) this.connections.delete(destination);
    else this.connections.clear();
  }

  getByteTimeDomainData(array: Uint8Array): void {
    array.fill(128);
  }
  getFloatTimeDomainData(array: Float32Array): void {
    array.fill(0);
  }
}

export class TestAudioContext {
  static instances: TestAudioContext[] = [];
  nodes: TestAudioNode[] = [];
  filters: TestAudioNode[] = [];
  analysers: TestAudioNode[] = [];
  destination = new TestAudioNode();
  source = new TestAudioNode();
  failFilterAt = -1;

  constructor() {
    TestAudioContext.instances.push(this);
  }

  createGain(): TestAudioNode {
    const node = new TestAudioNode();
    this.nodes.push(node);
    return node;
  }

  createBiquadFilter(): TestAudioNode {
    if (this.filters.length === this.failFilterAt) throw new Error("Filter allocation failed");
    const node = this.createGain();
    this.filters.push(node);
    return node;
  }

  createAnalyser(): TestAudioNode {
    const node = this.createGain();
    this.analysers.push(node);
    return node;
  }

  createMediaStreamSource(): TestAudioNode {
    return this.source;
  }
  createChannelSplitter(): TestAudioNode {
    return this.createGain();
  }
  createChannelMerger(): TestAudioNode {
    return this.createGain();
  }
}
