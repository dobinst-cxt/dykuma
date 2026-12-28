// All sound is generated, so there are no audio files.
const Sound = (() => {
  let ctx, master, windGain, sandGain, muted = false;

  function noiseLoop(type, freq) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(master);
    source.start();
    return gain;
  }

  function tone(freq, length, volume = 0.12, delay = 0) {
    if (!ctx) return;
    const at = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    osc.connect(gain).connect(master);
    osc.start(at);
    osc.stop(at + length);
  }

  return {
    start() {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!ctx) {
        ctx = new Ctx();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 1;
        master.connect(ctx.destination);
        windGain = noiseLoop('lowpass', 420);
        sandGain = noiseLoop('bandpass', 1800);
      }
      ctx.resume();
    },
    ambience(speed, grounded, storm) {
      if (!ctx) return;
      windGain.gain.setTargetAtTime(0.04 + speed * 0.00005 + storm * 0.2, ctx.currentTime, 0.2);
      sandGain.gain.setTargetAtTime(grounded ? speed * 0.00006 : 0, ctx.currentTime, 0.05);
    },
    jump() { tone(220, 0.18); },
    land(tricks) { [392, 494, 587, 784].slice(0, tricks + 1).forEach((f, i) => tone(f, 0.5, 0.1, i * 0.07)); },
    goal() { [523, 659, 784].forEach((f, i) => tone(f, 0.7, 0.12, i * 0.12)); },
    crash() { tone(90, 0.6, 0.3); tone(61, 0.8, 0.25, 0.05); },
    toggle() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 1;
      return muted;
    },
  };
})();
