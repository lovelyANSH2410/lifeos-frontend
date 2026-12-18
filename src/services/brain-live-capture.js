class BrainLiveCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.frame = new DataView(new ArrayBuffer(1920));
    this.offset = 0;
  }

  process(inputs) {
    for (const sample of inputs[0]?.[0] ?? []) {
      const clamped = Math.max(-1, Math.min(1, sample));
      this.frame.setInt16(this.offset, clamped * (clamped < 0 ? 32768 : 32767), true);
      this.offset += 2;
      if (this.offset === this.frame.byteLength) {
        this.port.postMessage(this.frame.buffer, [this.frame.buffer]);
        this.frame = new DataView(new ArrayBuffer(1920));
        this.offset = 0;
      }
    }
    return true;
  }
}

registerProcessor('brain-live-capture', BrainLiveCapture);
