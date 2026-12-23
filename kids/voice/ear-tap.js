// Hands microphone sound to the page in small pieces. Nothing is kept.
registerProcessor('ear-tap', class extends AudioWorkletProcessor {
  piece = new Float32Array(4096);
  full = 0;
  process([[sound]]) {
    if (!sound) return true;
    this.piece.set(sound, this.full);
    this.full += sound.length;
    if (this.full >= this.piece.length) {
      const out = this.piece.map(v => v * 32768);
      this.port.postMessage(out, [out.buffer]);
      this.full = 0;
    }
    return true;
  }
});
