import React from "react";
import {
  AbsoluteFill,
  Audio,
  Composition,
  Mix,
  Sequence,
  registerRoot,
  useCurrentFrame,
  type FrameInput,
} from "raea";

import bgmWav from "../assets/audio/bgm_arcade.wav";
import hitLightWav from "../assets/audio/hit_light.wav";
import hitHeavyWav from "../assets/audio/hit_heavy.wav";
import parryWav from "../assets/audio/parry.wav";
import specialWav from "../assets/audio/special.wav";
import crushWav from "../assets/audio/crush.wav";
import break429Wav from "../assets/audio/break_429.wav";
import superFlashWav from "../assets/audio/super_flash.wav";
import koWav from "../assets/audio/ko.wav";

import {
  INITIAL_STATE,
  flowMachine,
  makeFighter,
  step,
  type GameState,
} from "../components/engine";
import { BattleView } from "../components/battle-view";
import type { FighterId } from "../components/roster-data";

const EMPTY_INPUT: FrameInput = { keys: [], pointer: null } as unknown as FrameInput;
const FONT_HEAD = "'DIN Condensed', 'Impact', 'Avenir Next Condensed', 'PingFang SC', sans-serif";
const FONT_BODY = "'PingFang SC', 'STHeiti', 'Hiragino Sans GB', sans-serif";

function mkInput(keys: string[]): FrameInput {
  return { keys, pointer: null } as unknown as FrameInput;
}

export type ScriptAction =
  | { type: "keys"; keys: string[] }
  | { type: "p1ForwardSpec" };

export interface ScriptedClipOpts {
  p1: FighterId;
  p2: FighterId;
  stageIdx: number;
  p1X: number;
  p2X: number;
  p1Meter: number;
  p2Meter: number;
  p1Trait: number;
  p2Hp: number;
  wins?: [number, number];
  clipLen: number;
  seedOffset: number;
  actions: Record<number, ScriptAction>;
}

export function simulateScriptedExecution(opts: ScriptedClipOpts): GameState[] {
  const flowStarted = flowMachine.step(INITIAL_STATE.flow, {
    startMatch: true,
    introDone: false,
    roundOver: false,
    nextRound: false,
    matchOver: false,
    rematch: false,
    toSelect: false,
  });
  const flowFighting = flowMachine.step(flowStarted, {
    startMatch: false,
    introDone: true,
    roundOver: false,
    nextRound: false,
    matchOver: false,
    rematch: false,
    toSelect: false,
  });

  const f1 = makeFighter(0, opts.p1, opts.p1Meter);
  f1.x = opts.p1X;
  f1.traitValue = opts.p1Trait;
  const f2 = makeFighter(1, opts.p2, opts.p2Meter);
  f2.x = opts.p2X;
  f2.hp = opts.p2Hp;

  let cur: GameState = {
    ...INITIAL_STATE,
    flow: flowFighting,
    phaseTimer: 120,
    lang: "zh",
    vsMode: "2p",
    humanActive: true,
    stageIdx: opts.stageIdx,
    roundNumber: opts.wins && opts.wins[0] > 0 ? 2 : 1,
    roundFramesLeft: 99 * 60,
    wins: opts.wins ?? [0, 0],
    winnerSlot: -1,
    fighters: [f1, f2],
    projectiles: [],
    sparks: [],
    dustEvents: [],
    hitstop: 0,
    screenShake: 0,
    wallResetFlash: 0,
    superFreeze: null,
  };

  const out: GameState[] = [];
  for (let i = 0; i < opts.clipLen; i++) {
    const act = opts.actions[i];
    let keys: string[] = [];
    if (act) {
      if (act.type === "keys") {
        keys = act.keys;
      } else if (act.type === "p1ForwardSpec") {
        keys = cur.fighters[0].facing === 1 ? ["d", "u"] : ["a", "u"];
      }
    }
    cur = step(cur, mkInput(keys), opts.seedOffset + i);
    out.push(cur);
  }
  return out;
}

export interface ShowcaseData {
  clip1: GameState[];
  clip2: GameState[];
  clip3: GameState[];
  sfxEvents: { key: string; frame: number; src: string; gainDb: number; dur: number }[];
}

function collectClipSfx(
  frames: GameState[],
  offsetFrame: number,
  out: { key: string; frame: number; src: string; gainDb: number; dur: number }[],
  tag: string
) {
  let prev = frames[0];
  let lastHit = -99;
  let lastSpec = -99;
  for (let i = 1; i < frames.length; i++) {
    const cur = frames[i];
    const absF = offsetFrame + i;
    if (cur.sfx.superFlash > prev.sfx.superFlash) {
      out.push({ key: `${tag}-sf-${absF}`, frame: absF, src: superFlashWav, gainDb: -1.5, dur: 36 });
    } else if (cur.sfx.ko > prev.sfx.ko) {
      out.push({ key: `${tag}-ko-${absF}`, frame: absF, src: koWav, gainDb: -1.0, dur: 52 });
    } else if (cur.sfx.break429 > prev.sfx.break429) {
      out.push({ key: `${tag}-429-${absF}`, frame: absF, src: break429Wav, gainDb: -2.0, dur: 30 });
    } else if (cur.sfx.crush > prev.sfx.crush) {
      out.push({ key: `${tag}-cr-${absF}`, frame: absF, src: crushWav, gainDb: -2.0, dur: 20 });
    } else if (cur.sfx.parry > prev.sfx.parry) {
      out.push({ key: `${tag}-pa-${absF}`, frame: absF, src: parryWav, gainDb: -2.0, dur: 18 });
    } else if (cur.sfx.hitHeavy > prev.sfx.hitHeavy && absF - lastHit >= 5) {
      lastHit = absF;
      out.push({ key: `${tag}-hh-${absF}`, frame: absF, src: hitHeavyWav, gainDb: -2.0, dur: 14 });
    } else if (cur.sfx.hitLight > prev.sfx.hitLight && absF - lastHit >= 5) {
      lastHit = absF;
      out.push({ key: `${tag}-hl-${absF}`, frame: absF, src: hitLightWav, gainDb: -4.0, dur: 8 });
    } else if (cur.sfx.special > prev.sfx.special && absF - lastSpec >= 10) {
      lastSpec = absF;
      out.push({ key: `${tag}-sp-${absF}`, frame: absF, src: specialWav, gainDb: -4.0, dur: 15 });
    }
    prev = cur;
  }
}

let cachedData: ShowcaseData | null = null;

export function getH04dShowcaseData(): ShowcaseData {
  if (cachedData) return cachedData;

  // Clip 1 (0..300): Mirror Execution — Dark Dario (H04D) vs Dario (H04) on Stage 01
  const clip1 = simulateScriptedExecution({
    p1: "H04D",
    p2: "H04",
    stageIdx: 0,
    p1X: 270,
    p2X: 318,
    p1Meter: 220,
    p2Meter: 120,
    p1Trait: 2,
    p2Hp: 290,
    wins: [1, 0],
    clipLen: 300,
    seedOffset: 100,
    actions: {
      6: { type: "keys", keys: ["s", "u"] }, // Shadow-Step Counter stance
      10: { type: "keys", keys: ["1"] }, // H04 attacks -> triggers Shadow-Step teleport behind back! (STRIKE -> 3/3)
      68: { type: "p1ForwardSpec" }, // 403 Geo-Block twin pillars + ACCOUNT SUSPENDED!
      108: { type: "keys", keys: ["i"] }, // REGION BLOCKED LV.1 Super -> K.O. -> matchOver!
    },
  });

  // Clip 2 (300..600): Total Revocation — Dark Dario (H04D) vs Sam (H03) on Stage 02
  const clip2 = simulateScriptedExecution({
    p1: "H04D",
    p2: "H03",
    stageIdx: 1,
    p1X: 255,
    p2X: 348,
    p1Meter: 300,
    p2Meter: 200,
    p1Trait: 3,
    p2Hp: 310,
    wins: [1, 0],
    clipLen: 300,
    seedOffset: 1000,
    actions: {
      8: { type: "keys", keys: ["u"] }, // Crimson Spark -> ACCOUNT SUSPENDED! + meter drain
      44: { type: "keys", keys: ["s", "i"] }, // ASL-∞ · PULL THE PLUG LV.3 Cut-in + Eclipse Annihilation -> K.O.!!
    },
  });

  // Clip 3 (600..960): Final One-Shot Match Over — Dark Dario (H04D) vs DeepSeek (M05) on Stage 04
  const clip3 = simulateScriptedExecution({
    p1: "H04D",
    p2: "M05",
    stageIdx: 3,
    p1X: 268,
    p2X: 345,
    p1Meter: 300,
    p2Meter: 160,
    p1Trait: 3,
    p2Hp: 320,
    wins: [1, 0],
    clipLen: 360,
    seedOffset: 2000,
    actions: {
      8: { type: "p1ForwardSpec" }, // 403 Geo-Block -> ACCOUNT SUSPENDED!
      84: { type: "keys", keys: ["s", "i"] }, // ASL-∞ · PULL THE PLUG (after knockdown wakeup!) -> K.O. -> MATCH OVER!
    },
  });

  const sfxEvents: { key: string; frame: number; src: string; gainDb: number; dur: number }[] = [];
  collectClipSfx(clip1, 0, sfxEvents, "c1");
  collectClipSfx(clip2, 300, sfxEvents, "c2");
  collectClipSfx(clip3, 600, sfxEvents, "c3");

  cachedData = { clip1, clip2, clip3, sfxEvents };
  return cachedData;
}

function FlashCut({ at, color = "#FF2A55" }: { at: number; color?: string }) {
  const f = useCurrentFrame();
  const d = f - at;
  if (d < 0 || d > 7) return null;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        backgroundColor: color,
        opacity: (1 - d / 7) * 0.72,
        pointerEvents: "none",
      }}
    />
  );
}

function ShowcaseClip({
  frames,
  badge,
  sub,
}: {
  frames: GameState[];
  badge: string;
  sub: string;
}) {
  const f = useCurrentFrame();
  const st = frames[Math.min(f, frames.length - 1)];
  const op = f < 10 ? f / 10 : 1;

  return (
    <AbsoluteFill>
      <BattleView state={st} liveInput={EMPTY_INPUT} />
      <div
        style={{
          position: "absolute",
          right: 38,
          top: 168,
          opacity: op,
          padding: "7px 15px",
          borderRadius: 8,
          background: "rgba(18, 6, 14, 0.90)",
          border: "2px solid #FF2A55",
          boxShadow: "0 4px 18px rgba(255,42,85,0.45)",
          textAlign: "right",
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            fontFamily: FONT_HEAD,
            fontWeight: 900,
            fontSize: 16,
            letterSpacing: "0.08em",
            color: "#FF6B8A",
          }}
        >
          {badge}
        </div>
        <div
          style={{
            fontFamily: FONT_BODY,
            fontWeight: 800,
            fontSize: 20,
            color: "#FFFFFF",
          }}
        >
          {sub}
        </div>
      </div>
    </AbsoluteFill>
  );
}

export function H04dOneshotShowcase() {
  const data = getH04dShowcaseData();

  return (
    <AbsoluteFill style={{ backgroundColor: "#09060E" }}>
      <Mix lufs={-14} ceiling={-1.0} />

      <Sequence from={0} durationInFrames={960} layout="none">
        <Audio src={bgmWav} gainDb={-3.5} />
      </Sequence>

      {data.sfxEvents.map((ev) => (
        <Sequence key={ev.key} from={ev.frame} durationInFrames={ev.dur} layout="none">
          <Audio src={ev.src} gainDb={ev.gainDb} />
        </Sequence>
      ))}

      <Sequence from={0} durationInFrames={300}>
        <ShowcaseClip
          frames={data.clip1}
          badge="EXECUTION 01 // 镜面处决"
          sub="零道歉鬼步反杀 → 403 封锁狱 → 全区永久封禁 K.O.!"
        />
      </Sequence>

      <Sequence from={300} durationInFrames={300}>
        <ShowcaseClip
          frames={data.clip2}
          badge="EXECUTION 02 // 算力清零"
          sub="绯红星芒 3/3 永封触发 → ASL-∞ 拔网线一击必杀!"
        />
      </Sequence>

      <Sequence from={600} durationInFrames={360}>
        <ShowcaseClip
          frames={data.clip3}
          badge="FINAL EXECUTION // 拔网线绝杀胜出"
          sub="403 跨区封锁狱 → ASL-∞ 暗影星蚀 · 完胜终结!"
        />
      </Sequence>

      <FlashCut at={300} />
      <FlashCut at={600} />
    </AbsoluteFill>
  );
}

registerRoot(() => (
  <Composition
    id="h04d-oneshot-showcase"
    component={H04dOneshotShowcase}
    width={1920}
    height={1080}
    fps={60}
    durationInFrames={960}
  />
));
