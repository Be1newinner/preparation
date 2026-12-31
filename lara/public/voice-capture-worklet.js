// Voice chat: hands the microphone's samples to the page in 64 ms slices (1024 samples at 16 kHz)
class VoiceCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.slice = new Float32Array(1024);
    this.filled = 0;
  }
  process(inputs) {
    const input = inputs[0][0];
    if (!input) return true;
    for (let i = 0; i < input.length; i++) {
      this.slice[this.filled++] = input[i];
      if (this.filled === this.slice.length) {
        this.port.postMessage(this.slice, [this.slice.buffer]);
        this.slice = new Float32Array(1024);
        this.filled = 0;
      }
    }
    return true;
  }
}
registerProcessor("voice-capture", VoiceCapture);
