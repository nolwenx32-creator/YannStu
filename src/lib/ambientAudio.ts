// Procedural offline ambient focus sound engine using Web Audio API
export type AmbientSoundId = 'rain' | 'brown' | 'pink';

interface AmbientNode {
  gain: GainNode;
  source: AudioBufferSourceNode;
  filter: BiquadFilterNode;
}

class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private nodes: Partial<Record<AmbientSoundId, AmbientNode>> = {};

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, id: AmbientSoundId): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 4;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    if (id === 'brown') {
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 2.8;
      }
    } else if (id === 'pink' || id === 'rain') {
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
        b6 = white * 0.115926;
      }
    }

    return buffer;
  }

  setVolume(id: AmbientSoundId, volume: number): void {
    const safeVol = Math.max(0, Math.min(1, volume));
    if (safeVol <= 0.001) {
      this.stop(id);
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    let node = this.nodes[id];
    if (!node) {
      const source = ctx.createBufferSource();
      source.buffer = this.createNoiseBuffer(ctx, id);
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      if (id === 'rain') {
        filter.type = 'bandpass';
        filter.frequency.value = 1150;
        filter.Q.value = 0.5;
      } else if (id === 'brown') {
        filter.type = 'lowpass';
        filter.frequency.value = 280;
      } else {
        filter.type = 'lowpass';
        filter.frequency.value = 950;
      }

      const gain = ctx.createGain();
      gain.gain.value = 0;

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start();

      node = { source, filter, gain };
      this.nodes[id] = node;
    }

    node.gain.gain.setTargetAtTime(safeVol * 0.38, ctx.currentTime, 0.08);
  }

  stop(id: AmbientSoundId): void {
    const node = this.nodes[id];
    if (!node || !this.ctx) return;
    try {
      node.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      const src = node.source;
      window.setTimeout(() => {
        try {
          src.stop();
          src.disconnect();
        } catch {
          // already stopped
        }
      }, 180);
    } catch {
      // ignore
    }
    delete this.nodes[id];
  }

  stopAll(): void {
    (['rain', 'brown', 'pink'] as AmbientSoundId[]).forEach((id) => this.stop(id));
  }
}

export const ambientEngine = new AmbientAudioEngine();
