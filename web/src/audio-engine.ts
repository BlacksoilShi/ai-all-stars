import type { GameState } from "../../components/engine";

import bgmUrl from "./audio/bgm_arcade.mp3";
import uiMoveUrl from "./audio/ui_move.mp3";
import uiConfirmUrl from "./audio/ui_confirm.mp3";
import whiffUrl from "./audio/whiff.mp3";
import hitLightUrl from "./audio/hit_light.mp3";
import hitHeavyUrl from "./audio/hit_heavy.mp3";
import blockUrl from "./audio/block.mp3";
import parryUrl from "./audio/parry.mp3";
import dashUrl from "./audio/dash.mp3";
import specialUrl from "./audio/special.mp3";
import crushUrl from "./audio/crush.mp3";
import break429Url from "./audio/break_429.mp3";
import superFlashUrl from "./audio/super_flash.mp3";
import koUrl from "./audio/ko.mp3";

type SfxKey = keyof GameState["sfx"];

const SFX_SPEC: Record<SfxKey, { url: string; gain: number }> = {
  uiMove: { url: uiMoveUrl, gain: 0.42 },
  uiConfirm: { url: uiConfirmUrl, gain: 0.56 },
  whiff: { url: whiffUrl, gain: 0.36 },
  hitLight: { url: hitLightUrl, gain: 0.62 },
  hitHeavy: { url: hitHeavyUrl, gain: 0.78 },
  block: { url: blockUrl, gain: 0.56 },
  parry: { url: parryUrl, gain: 0.72 },
  dash: { url: dashUrl, gain: 0.5 },
  special: { url: specialUrl, gain: 0.64 },
  crush: { url: crushUrl, gain: 0.75 },
  break429: { url: break429Url, gain: 0.72 },
  superFlash: { url: superFlashUrl, gain: 0.74 },
  ko: { url: koUrl, gain: 0.82 },
};

class WebAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private loading = new Map<string, Promise<AudioBuffer | null>>();
  private bgmStarted = false;
  private bgmSource: AudioBufferSourceNode | null = null;
  private muted = false;
  private lastPlayedAt = new Map<SfxKey, number>();

  isMuted(): boolean {
    return this.muted;
  }

  isUnlocked(): boolean {
    return this.ctx !== null && this.ctx.state === "running";
  }

  setMuted(next: boolean): void {
    this.muted = next;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(next ? 0 : 0.9, this.ctx.currentTime, 0.02);
    }
  }

  async unlock(): Promise<boolean> {
    if (typeof window === "undefined") return false;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.9;
      this.masterGain.connect(this.ctx.destination);
      void this.preloadAll();
    }

    if (this.ctx.state === "suspended") {
      try {
        await this.ctx.resume();
      } catch {
        return false;
      }
    }

    if (!this.bgmStarted) {
      this.bgmStarted = true;
      void this.startBgmLoop();
    }
    return this.ctx.state === "running";
  }

  private async loadBuffer(url: string): Promise<AudioBuffer | null> {
    const cached = this.buffers.get(url);
    if (cached) return cached;
    const inflight = this.loading.get(url);
    if (inflight) return inflight;

    const p = (async () => {
      if (!this.ctx) return null;
      try {
        const res = await fetch(url);
        const arr = await res.arrayBuffer();
        const decoded = await this.ctx.decodeAudioData(arr);
        this.buffers.set(url, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.loading.delete(url);
      }
    })();

    this.loading.set(url, p);
    return p;
  }

  private async preloadAll(): Promise<void> {
    const urls = [bgmUrl, ...Object.values(SFX_SPEC).map((s) => s.url)];
    await Promise.all(urls.map((u) => this.loadBuffer(u)));
  }

  private async startBgmLoop(): Promise<void> {
    const buf = await this.loadBuffer(bgmUrl);
    if (!buf || !this.ctx || !this.masterGain || this.bgmSource) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.45;
    src.connect(gain);
    gain.connect(this.masterGain);
    src.start(0);
    this.bgmSource = src;
  }

  private playSfx(key: SfxKey): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== "running" || this.muted) return;
    const now = performance.now();
    const last = this.lastPlayedAt.get(key) ?? 0;
    if (now - last < 28) return;
    this.lastPlayedAt.set(key, now);

    const spec = SFX_SPEC[key];
    const buf = this.buffers.get(spec.url);
    if (!buf) {
      void this.loadBuffer(spec.url);
      return;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const gain = this.ctx.createGain();
    gain.gain.value = spec.gain;
    src.connect(gain);
    gain.connect(this.masterGain);
    src.onended = () => {
      try {
        src.disconnect();
        gain.disconnect();
      } catch {
        // Ignore already-disconnected nodes
      }
    };
    src.start(0);
  }

  syncSfx(prev: GameState["sfx"], next: GameState["sfx"]): void {
    const keys = Object.keys(SFX_SPEC) as SfxKey[];
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (next[k] > prev[k]) {
        this.playSfx(k);
      }
    }
  }
}

export const audioEngine = new WebAudioEngine();
