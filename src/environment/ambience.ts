// Original synthesised breeze and short bird calls. Audio starts on explicit opt-in.
export function bindAmbience(toggle: HTMLInputElement, daylight: () => boolean) {
  let audio: AudioContext | undefined;
  const sync = () => {
    if (!audio) return;
    if (!toggle.checked || document.hidden) void audio.suspend();
    else void audio.resume();
  };
  toggle.onchange = () => {
    if (!audio) {
      const ctx = audio = new AudioContext();
      const wind = ctx.createBufferSource();
      wind.buffer = ctx.createBuffer(1, ctx.sampleRate*5, ctx.sampleRate);
      const samples = wind.buffer.getChannelData(0);
      for (let i=0;i<samples.length;i++) samples[i] = (Math.random()-.5)*.08;
      const filter=ctx.createBiquadFilter();
      filter.type='lowpass';
      filter.frequency.value=670;
      wind.loop=true;
      wind.connect(filter).connect(ctx.destination);
      wind.start();
      setInterval(() => {
        if (ctx.state!=='running' || !daylight() || Math.random()<.33) return;
        for (let i=0;i<3;i++) {
          const t=ctx.currentTime+i*.19, bird=ctx.createOscillator(), gain=ctx.createGain();
          bird.frequency.setValueAtTime(1750+Math.random()*320,t);
          bird.frequency.exponentialRampToValueAtTime(2950-i*270,t+.1);
          gain.gain.setValueAtTime(0,t);
          gain.gain.linearRampToValueAtTime(.012,t+.03);
          gain.gain.linearRampToValueAtTime(0,t+.13);
          bird.connect(gain).connect(ctx.destination);
          bird.start(t);
          bird.stop(t+.14);
        }
      },5700);
    }
    sync();
  };
  document.addEventListener('visibilitychange',sync);
}
