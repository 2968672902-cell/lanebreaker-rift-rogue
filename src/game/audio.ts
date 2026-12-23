/** Procedural Web Audio SFX — zero audio files, no-ops in Node/test environments. */
class Sfx {
  private ctx: AudioContext | null = null;
  private muted = false;
  private gates = new Map<string, number>();
  private noiseBuffer: AudioBuffer | null = null;

  private ensure(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  private gate(key: string, gap: number): boolean {
    const ctx = this.ensure();
    if (!ctx) return false;
    const last = this.gates.get(key) ?? -1;
    if (ctx.currentTime - last < gap) return false;
    this.gates.set(key, ctx.currentTime);
    return true;
  }

  private tone(f0: number, f1: number, dur: number, type: OscillatorType, vol: number, delay = 0): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, f0), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, freq: number, delay = 0): void {
    const ctx = this.ensure();
    if (!ctx) return;
    if (!this.noiseBuffer) {
      const len = Math.floor(ctx.sampleRate * 1.0);
      this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    }
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.9;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  slash(): void {
    if (!this.gate('slash', 0.06)) return;
    this.noise(0.1, 0.13, 2600);
    this.tone(520, 170, 0.08, 'triangle', 0.05);
  }
  arrow(): void {
    if (!this.gate('arrow', 0.05)) return;
    this.tone(1150, 480, 0.07, 'triangle', 0.045);
    this.noise(0.05, 0.04, 4200);
  }
  lash(): void {
    if (!this.gate('lash', 0.06)) return;
    this.tone(260, 880, 0.08, 'sawtooth', 0.035);
    this.noise(0.07, 0.07, 1800);
  }
  hit(crit: boolean): void {
    if (!this.gate('hit', 0.035)) return;
    this.tone(crit ? 920 : 420, crit ? 300 : 170, crit ? 0.1 : 0.05, 'square', crit ? 0.05 : 0.022);
  }
  kill(): void {
    if (!this.gate('kill', 0.045)) return;
    this.tone(380, 720, 0.08, 'triangle', 0.05);
  }
  coin(): void {
    if (!this.gate('coin', 0.05)) return;
    this.tone(1320, 1800, 0.06, 'sine', 0.035);
  }
  levelUp(): void {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f * 1.01, 0.18, 'triangle', 0.08, i * 0.07));
  }
  door(): void {
    this.noise(0.3, 0.09, 500);
    this.tone(110, 65, 0.32, 'sawtooth', 0.06);
  }
  doorOpen(): void {
    this.tone(220, 440, 0.2, 'triangle', 0.07);
    this.tone(330, 660, 0.24, 'triangle', 0.06, 0.08);
  }
  announce(): void {
    this.tone(660, 660, 0.12, 'triangle', 0.07);
    this.tone(990, 990, 0.2, 'triangle', 0.07, 0.1);
  }
  flash(): void {
    this.tone(1400, 2600, 0.1, 'sine', 0.08);
    this.noise(0.08, 0.06, 5200);
  }
  dash(): void {
    this.noise(0.14, 0.09, 1200);
    this.tone(300, 720, 0.1, 'sine', 0.05);
  }
  skill(): void {
    this.tone(200, 620, 0.18, 'sawtooth', 0.07);
    this.noise(0.16, 0.08, 900);
  }
  ult(): void {
    this.tone(120, 55, 0.55, 'sawtooth', 0.12);
    this.tone(240, 960, 0.35, 'triangle', 0.09, 0.05);
    this.noise(0.45, 0.13, 700);
  }
  explosion(): void {
    if (!this.gate('boom', 0.06)) return;
    this.noise(0.28, 0.13, 480);
    this.tone(140, 45, 0.26, 'sine', 0.1);
  }
  turret(): void {
    if (!this.gate('turret', 0.1)) return;
    this.tone(720, 190, 0.2, 'sawtooth', 0.07);
  }
  roar(): void {
    this.tone(95, 42, 0.95, 'sawtooth', 0.15);
    this.noise(0.85, 0.11, 300);
  }
  hurt(): void {
    if (!this.gate('hurt', 0.08)) return;
    this.tone(210, 70, 0.22, 'sawtooth', 0.12);
  }
  buy(): void {
    this.tone(880, 1320, 0.1, 'triangle', 0.08);
    this.tone(1320, 1760, 0.12, 'triangle', 0.07, 0.07);
  }
  denied(): void {
    this.tone(220, 160, 0.14, 'square', 0.05);
  }
  recall(): void {
    this.tone(440, 880, 0.7, 'sine', 0.06);
    this.tone(660, 1320, 0.7, 'sine', 0.04, 0.15);
  }
  augment(tier: string): void {
    const base = tier === 'prismatic' ? 523 : tier === 'gold' ? 440 : 392;
    [1, 1.25, 1.5, 2].forEach((m, i) => this.tone(base * m, base * m * 1.01, 0.18, 'triangle', 0.09, i * 0.07));
  }
  victory(): void {
    [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, f, 0.32, 'triangle', 0.1, i * 0.11));
  }
  defeat(): void {
    [392, 349, 294, 220].forEach((f, i) => this.tone(f, f * 0.95, 0.34, 'sawtooth', 0.07, i * 0.14));
  }
}

export const sfx = new Sfx();
