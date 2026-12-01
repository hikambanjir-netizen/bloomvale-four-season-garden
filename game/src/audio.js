// Bloomvale — all sound is synthesized with WebAudio: no audio files, no
// network. Short effects answer every action at once; a soft pentatonic
// melody loops underneath and changes its root note with the season.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  // Browsers only allow audio after a user gesture; call from the first
  // click or keypress and everything after it just works.
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.startMusic();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  // A burst of filtered noise: water splashes and weed pulls.
  noise(dur, vol, freq) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  plant() { this.tone(320, 0.12, 'sine', 0.25, 0, 180); this.tone(520, 0.1, 'triangle', 0.15, 0.05); }
  till() { this.noise(0.12, 0.2, 500); }
  water() { this.noise(0.28, 0.3, 1400); this.tone(600, 0.2, 'sine', 0.08, 0.05, 300); }
  harvest() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.2, i * 0.06));
  }
  coin() { this.tone(988, 0.09, 'sine', 0.18); this.tone(1319, 0.14, 'sine', 0.18, 0.07); }
  error() { this.tone(160, 0.18, 'square', 0.12, 0, 110); }
  pull() { this.noise(0.1, 0.25, 900); this.tone(220, 0.08, 'sine', 0.15, 0, 330); }
  buy() { this.tone(660, 0.1, 'triangle', 0.2); this.tone(880, 0.12, 'triangle', 0.2, 0.08); }
  dayBell() { this.tone(784, 0.5, 'sine', 0.18); this.tone(1175, 0.6, 'sine', 0.12, 0.15); }
  rain() { this.noise(0.5, 0.08, 900); }
  win() {
    [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.2, i * 0.11));
  }
  lose() {
    [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.35, 'sine', 0.18, i * 0.16));
  }

  // One gentle pentatonic line, root note per season, quiet under the game.
  startMusic() {
    if (this.musicTimer) return;
    const scales = [
      [262, 294, 330, 392, 440, 523], // Spring: C major pentatonic
      [294, 330, 370, 440, 494, 587], // Summer: D
      [220, 262, 294, 330, 392, 440], // Autumn: A minor-ish
      [247, 277, 311, 370, 415, 494], // Winter: B
    ];
    const melody = [0, 2, 4, 3, 5, 4, 2, 1, 0, 2, 3, 4, 2, 0, -1, -1];
    this.musicTimer = setInterval(() => {
      if (this.muted || !this.ctx) return;
      const season = this.seasonIndex || 0;
      const scale = scales[season % scales.length];
      const note = melody[this.musicStep % melody.length];
      const idx = Math.max(0, Math.min(scale.length - 1, note + 1));
      this.tone(scale[idx], 0.5, 'sine', 0.045);
      if (this.musicStep % 4 === 0) this.tone(scale[0] / 2, 1.2, 'sine', 0.03);
      this.musicStep++;
    }, 420);
  }
}
