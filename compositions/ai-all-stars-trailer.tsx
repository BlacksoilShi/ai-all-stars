import React from "react";
import {
  AbsoluteFill,
  Audio,
  Composition,
  Img,
  Mix,
  Sequence,
  registerRoot,
  useCurrentFrame,
  type FrameInput,
} from "raea";

import gameIcon512 from "../assets/brand/icon-512.png";
import bgmWav from "../assets/audio/bgm_arcade.wav";
import uiMoveWav from "../assets/audio/ui_move.wav";
import uiConfirmWav from "../assets/audio/ui_confirm.wav";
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
import { SelectView } from "../components/select-view";
import { BattleView } from "../components/battle-view";
import { FIGHTER_TEXT } from "../components/i18n";
import {
  ALL_FIGHTER_IDS,
  FIGHTERS,
  LEADER_ORDER,
  MODEL_ORDER,
  type FighterId,
} from "../components/roster-data";

const EMPTY_INPUT: FrameInput = { keys: [], pointer: null } as unknown as FrameInput;
const BGM_LOOP_FRAMES = 1669;

const FONT_HEAD = "'DIN Condensed', 'Impact', 'Avenir Next Condensed', 'PingFang SC', sans-serif";
const FONT_BODY = "'PingFang SC', 'STHeiti', 'Hiragino Sans GB', sans-serif";

function mkInput(keys: string[]): FrameInput {
  return { keys, pointer: null } as unknown as FrameInput;
}

export interface BattleClipOpts {
  p1: FighterId;
  p2: FighterId;
  stageIdx: number;
  p1Meter: number;
  p2Meter: number;
  p1Hp?: number;
  p2Hp?: number;
  totalSimFrames: number;
  clipLen: number;
  preferKoEnd?: boolean;
  seedOffset: number;
}

export function simulateSelectClip(len = 225): GameState[] {
  let cur: GameState = {
    ...INITIAL_STATE,
    lang: "zh",
    vsMode: "ai",
    humanActive: true,
    stageIdx: 1,
    p1Cursor: 13, // DeepSeek
    p2Cursor: 14, // Doubao
    p1Locked: false,
    p2Locked: false,
  };

  const scriptKeys: Record<number, string[]> = {
    12: ["ArrowRight"],
    28: ["ArrowDown"],
    44: ["d"],
    58: ["s"],
    74: ["m"], // switch to 2p briefly to show tabs
    92: ["m"],
    96: ["m"],
    100: ["m"], // back to ai
    112: ["g"], // toggle -> en (visible live hot-switch!)
    136: ["ArrowLeft"],
    154: ["a"],
    176: ["g"], // toggle -> zh
    196: ["j"], // lock P1
    210: ["j"], // lock P2 showcase
  };

  const out: GameState[] = [];
  for (let i = 0; i < len; i++) {
    const keys = scriptKeys[i] ?? [];
    cur = step(cur, mkInput(keys), i + 1);
    out.push(cur);
  }
  return out;
}

export function simulateBattleClip(opts: BattleClipOpts): GameState[] {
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
  const f2 = makeFighter(1, opts.p2, opts.p2Meter);
  if (opts.p1Hp !== undefined) f1.hp = Math.min(f1.maxHp, opts.p1Hp);
  if (opts.p2Hp !== undefined) f2.hp = Math.min(f2.maxHp, opts.p2Hp);

  let cur: GameState = {
    ...INITIAL_STATE,
    flow: flowFighting,
    phaseTimer: 120,
    lang: "zh",
    vsMode: "cpu",
    humanActive: false,
    stageIdx: opts.stageIdx,
    roundNumber: 1,
    roundFramesLeft: 99 * 60,
    wins: [0, 0],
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

  const all: GameState[] = [];
  let koFrameIdx = -1;

  for (let i = 0; i < opts.totalSimFrames; i++) {
    cur = step(cur, EMPTY_INPUT, opts.seedOffset + i);
    all.push(cur);
    if (koFrameIdx < 0 && flowMachine.state(cur.flow) === "roundOver") {
      koFrameIdx = i;
    }
    if (koFrameIdx >= 0 && i >= koFrameIdx + 105) {
      break;
    }
  }

  if (all.length <= opts.clipLen) {
    return all;
  }

  if (opts.preferKoEnd && koFrameIdx >= 0) {
    const end = Math.min(all.length, koFrameIdx + 85);
    const start = Math.max(0, end - opts.clipLen);
    return all.slice(start, start + opts.clipLen);
  }

  // Slide window for highest spectacle density (cut-ins, projectiles, sparks, awakened forms)
  let bestStart = 0;
  let bestScore = -1;
  const stepStride = 6;
  for (let start = 0; start <= all.length - opts.clipLen; start += stepStride) {
    let score = 0;
    let hasSuper = false;
    for (let j = start; j < start + opts.clipLen; j++) {
      const st = all[j];
      const ph = flowMachine.state(st.flow);
      if (ph !== "fight") score -= 3;
      if (st.superFreeze) {
        score += 42;
        hasSuper = true;
      }
      score += st.projectiles.length * 4;
      score += st.sparks.length * 6;
      if (st.screenShake > 0) score += 5;
      for (const ft of st.fighters) {
        if (ft.wufengTimer > 0 || ft.doubaoDroolTimer > 0 || ft.dafeiyuThinkTimer > 0 || ft.jensenArmorTimer > 0) {
          score += 3;
        }
        if (ft.comboHits >= 3) score += ft.comboHits * 2;
      }
    }
    if (hasSuper) score += 800;
    if (score > bestScore) {
      bestScore = score;
      bestStart = start;
    }
  }

  return all.slice(bestStart, bestStart + opts.clipLen);
}

export interface TrailerClips {
  selectFrames: GameState[];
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
      out.push({ key: `${tag}-sf-${absF}`, frame: absF, src: superFlashWav, gainDb: -2.0, dur: 36 });
    } else if (cur.sfx.ko > prev.sfx.ko) {
      out.push({ key: `${tag}-ko-${absF}`, frame: absF, src: koWav, gainDb: -1.5, dur: 52 });
    } else if (cur.sfx.break429 > prev.sfx.break429) {
      out.push({ key: `${tag}-429-${absF}`, frame: absF, src: break429Wav, gainDb: -2.5, dur: 30 });
    } else if (cur.sfx.crush > prev.sfx.crush) {
      out.push({ key: `${tag}-cr-${absF}`, frame: absF, src: crushWav, gainDb: -2.0, dur: 20 });
    } else if (cur.sfx.parry > prev.sfx.parry) {
      out.push({ key: `${tag}-pa-${absF}`, frame: absF, src: parryWav, gainDb: -2.5, dur: 18 });
    } else if (cur.sfx.hitHeavy > prev.sfx.hitHeavy && absF - lastHit >= 6) {
      lastHit = absF;
      out.push({ key: `${tag}-hh-${absF}`, frame: absF, src: hitHeavyWav, gainDb: -2.0, dur: 14 });
    } else if (cur.sfx.hitLight > prev.sfx.hitLight && absF - lastHit >= 6) {
      lastHit = absF;
      out.push({ key: `${tag}-hl-${absF}`, frame: absF, src: hitLightWav, gainDb: -4.0, dur: 8 });
    } else if (cur.sfx.special > prev.sfx.special && absF - lastSpec >= 12) {
      lastSpec = absF;
      out.push({ key: `${tag}-sp-${absF}`, frame: absF, src: specialWav, gainDb: -4.5, dur: 15 });
    } else if (cur.sfx.uiConfirm > prev.sfx.uiConfirm) {
      out.push({ key: `${tag}-uc-${absF}`, frame: absF, src: uiConfirmWav, gainDb: -4.0, dur: 14 });
    } else if (cur.sfx.uiMove > prev.sfx.uiMove) {
      out.push({ key: `${tag}-um-${absF}`, frame: absF, src: uiMoveWav, gainDb: -7.5, dur: 5 });
    }
    prev = cur;
  }
}

let cachedTrailerData: TrailerClips | null = null;

export function getTrailerData(): TrailerClips {
  if (cachedTrailerData) return cachedTrailerData;

  const selectFrames = simulateSelectClip(225);
  // Clip 1: DeepSeek (M05) vs Doubao (M06) on Stage 02 (1)
  const clip1 = simulateBattleClip({
    p1: "M06",
    p2: "M05",
    stageIdx: 1,
    p1Meter: 240,
    p2Meter: 250,
    totalSimFrames: 960,
    clipLen: 360,
    seedOffset: 700,
  });
  // Clip 2: Liang Wenfeng (H05) vs Jensen Huang (H06) on Stage 03 (2)
  const clip2 = simulateBattleClip({
    p1: "H05",
    p2: "H06",
    stageIdx: 2,
    p1Meter: 295,
    p2Meter: 260,
    totalSimFrames: 960,
    clipLen: 360,
    seedOffset: 1700,
  });
  // Clip 3: GPT-chan (M01) vs Lady Claude (M02) on Stage 01 (0) ending in real K.O.!
  const clip3 = simulateBattleClip({
    p1: "M01",
    p2: "M02",
    stageIdx: 0,
    p1Meter: 270,
    p2Meter: 270,
    p1Hp: 390,
    p2Hp: 390,
    totalSimFrames: 1100,
    clipLen: 330,
    preferKoEnd: true,
    seedOffset: 2900,
  });

  const sfxEvents: { key: string; frame: number; src: string; gainDb: number; dur: number }[] = [
    { key: "title-slam", frame: 12, src: superFlashWav, gainDb: -2.0, dur: 36 },
    { key: "outro-slam", frame: 1444, src: superFlashWav, gainDb: -2.5, dur: 36 },
  ];
  collectClipSfx(selectFrames, 165, sfxEvents, "sel");
  collectClipSfx(clip1, 390, sfxEvents, "c1");
  collectClipSfx(clip2, 750, sfxEvents, "c2");
  collectClipSfx(clip3, 1110, sfxEvents, "c3");

  cachedTrailerData = { selectFrames, clip1, clip2, clip3, sfxEvents };
  return cachedTrailerData;
}

function FlashCut({ at, color = "#38E0FF" }: { at: number; color?: string }) {
  const f = useCurrentFrame();
  const d = f - at;
  if (d < -2 || d > 7) return null;
  const opacity = d < 0 ? 0.35 : Math.max(0, 1 - d / 7) * 0.85;
  return (
    <AbsoluteFill
      style={{
        backgroundColor: d >= 0 && d <= 2 ? "#FFFFFF" : color,
        opacity,
        pointerEvents: "none",
      }}
    />
  );
}

function BroadcastLowerThird({
  tag,
  title,
  accent,
}: {
  tag: string;
  title: string;
  accent: string;
}) {
  const f = useCurrentFrame();
  if (f > 118) return null;
  const enter = Math.min(1, f / 10);
  const exit = f > 98 ? Math.max(0, 1 - (f - 98) / 20) : 1;
  const opacity = enter * exit;
  const tx = Math.round((1 - enter) * -36);

  return (
    <div
      style={{
        position: "absolute",
        left: 44,
        bottom: 124,
        opacity,
        transform: `translateX(${tx}px)`,
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "10px 20px",
        borderRadius: 10,
        background: "rgba(9, 13, 28, 0.88)",
        border: `2px solid ${accent}`,
        boxShadow: `0 6px 24px rgba(0,0,0,0.6), 0 0 18px ${accent}44`,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          padding: "4px 10px",
          borderRadius: 5,
          background: accent,
          color: "#08101E",
          fontFamily: FONT_HEAD,
          fontWeight: 900,
          fontSize: 16,
          letterSpacing: "0.06em",
        }}
      >
        {tag}
      </div>
      <div
        style={{
          fontFamily: FONT_BODY,
          fontWeight: 800,
          fontSize: 22,
          color: "#F5F8FF",
          letterSpacing: "0.03em",
        }}
      >
        {title}
      </div>
    </div>
  );
}

function Act1TitleDrop() {
  const f = useCurrentFrame();
  const slam = Math.min(1, f / 14);
  const iconScale = f < 14 ? 1.45 - 0.45 * slam : 1 + Math.sin((f - 14) * 0.08) * 0.015;
  const ringExpand = Math.max(0, (f - 10) / 36);
  const titleOpacity = Math.min(1, Math.max(0, (f - 14) / 14));
  const titleY = Math.round((1 - titleOpacity) * 24);
  const subOpacity = Math.min(1, Math.max(0, (f - 28) / 16));
  const stripX = -((f * 3.2) % (ALL_FIGHTER_IDS.length * 108));

  return (
    <AbsoluteFill
      style={{
        background: "radial-gradient(circle at 50% 42%, #1E2B58 0%, #090C18 72%)",
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* Animated Neon Grid Floor Accent */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "linear-gradient(rgba(56,224,255,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255,94,126,0.08) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
          backgroundPosition: `${-f * 2}px ${f}px`,
        }}
      />

      {/* Center Slam Shockwave Ring */}
      {ringExpand > 0 && ringExpand < 1.2 && (
        <div
          style={{
            position: "absolute",
            width: 240 + ringExpand * 680,
            height: 240 + ringExpand * 680,
            borderRadius: "50%",
            border: "5px solid #38E0FF",
            boxShadow: "0 0 40px #FF5E7E",
            opacity: Math.max(0, 1 - ringExpand),
          }}
        />
      )}

      {/* Main Title Stack */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          marginTop: -70,
          zIndex: 2,
        }}
      >
        <Img
          src={gameIcon512}
          style={{
            width: 196,
            height: 196,
            borderRadius: 42,
            border: "4px solid #38E0FF",
            boxShadow: "0 0 48px rgba(56,224,255,0.55), 0 0 88px rgba(255,94,126,0.35)",
            transform: `scale(${iconScale})`,
          }}
        />

        <div
          style={{
            marginTop: 28,
            opacity: titleOpacity,
            transform: `translateY(${titleY}px)`,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 14,
          }}
        >
          <div
            style={{
              padding: "6px 22px",
              borderRadius: 8,
              background: "linear-gradient(90deg, #38E0FF 0%, #58F2B8 50%, #FF5E7E 100%)",
              color: "#08101E",
              fontFamily: FONT_HEAD,
              fontWeight: 900,
              fontSize: 28,
              letterSpacing: "0.14em",
            }}
          >
            AI ALL-STARS · OFFICIAL TRAILER
          </div>
          <div
            style={{
              fontFamily: FONT_BODY,
              fontWeight: 900,
              fontSize: 92,
              lineHeight: 1.05,
              color: "#FFFFFF",
              textShadow: "0 6px 0 #101A38, 0 0 36px rgba(56,224,255,0.55)",
              letterSpacing: "0.06em",
            }}
          >
            AI 全明星大乱斗
          </div>
        </div>

        <div
          style={{
            marginTop: 18,
            opacity: subOpacity,
            padding: "10px 28px",
            borderRadius: 999,
            background: "rgba(13, 20, 42, 0.88)",
            border: "2px solid rgba(56,224,255,0.55)",
            fontFamily: FONT_BODY,
            fontWeight: 700,
            fontSize: 28,
            color: "#D8E8FF",
            letterSpacing: "0.05em",
          }}
        >
          9 位科技掌门 × 8 位顶流模型娘 · 1V1 零搓招硬核街机格斗
        </div>
      </div>

      {/* Bottom Scrolling Pixel Roster Ribbon */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 34,
          height: 98,
          display: "flex",
          alignItems: "center",
          overflow: "hidden",
          borderTop: "2px solid rgba(56,224,255,0.28)",
          borderBottom: "2px solid rgba(255,94,126,0.28)",
          background: "rgba(8, 11, 22, 0.82)",
        }}
      >
        <div style={{ display: "flex", gap: 18, transform: `translateX(${stripX}px)`, paddingLeft: 20 }}>
          {[...ALL_FIGHTER_IDS, ...ALL_FIGHTER_IDS, ...ALL_FIGHTER_IDS].map((id, idx) => (
            <Img
              key={`${id}-${idx}`}
              src={FIGHTERS[id].portrait}
              style={{
                width: 76,
                height: 76,
                borderRadius: 10,
                imageRendering: "pixelated",
                border: `2px solid ${FIGHTERS[id].accent}`,
                flexShrink: 0,
              }}
            />
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
}

function Act2SelectShowcase({ frames }: { frames: GameState[] }) {
  const f = useCurrentFrame();
  const st = frames[Math.min(f, frames.length - 1)];
  const bannerOp = f > 12 ? Math.min(1, (f - 12) / 14) : 0;

  return (
    <AbsoluteFill>
      <SelectView state={st} />
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 92,
          display: "flex",
          justifyContent: "center",
          opacity: bannerOp,
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            padding: "9px 26px",
            borderRadius: 999,
            background: "rgba(9, 14, 30, 0.92)",
            border: "2px solid #FFE066",
            boxShadow: "0 6px 24px rgba(0,0,0,0.65)",
            fontFamily: FONT_BODY,
            fontWeight: 800,
            fontSize: 22,
            color: "#FFE58F",
            letterSpacing: "0.04em",
          }}
        >
          {st.lang === "en"
            ? "LIVE ZH / EN TOGGLE [G] · 17 FIGHTERS · 4 MODES · 4 ARENAS"
            : "17 位全明星自由参战 · 4 大模式一键切换 · 支持 [G] 中英实时热切换"}
        </div>
      </div>
    </AbsoluteFill>
  );
}

function ActBattleShowcase({
  frames,
  tag,
  title,
  accent,
}: {
  frames: GameState[];
  tag: string;
  title: string;
  accent: string;
}) {
  const f = useCurrentFrame();
  const st = frames[Math.min(f, frames.length - 1)];
  return (
    <AbsoluteFill>
      <BattleView state={st} liveInput={EMPTY_INPUT} />
      <BroadcastLowerThird tag={tag} title={title} accent={accent} />
    </AbsoluteFill>
  );
}

function Act6EndCard() {
  const f = useCurrentFrame();
  const pop = Math.min(1, f / 16);
  const pulse = 0.75 + Math.sin(f * 0.14) * 0.25;

  return (
    <AbsoluteFill
      style={{
        background: "radial-gradient(circle at 50% 35%, #1F2D5E 0%, #090C18 76%)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "46px 64px",
        boxSizing: "border-box",
      }}
    >
      {/* Top Header Lockup */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 24,
          opacity: pop,
          transform: `scale(${0.94 + 0.06 * pop})`,
        }}
      >
        <Img
          src={gameIcon512}
          style={{
            width: 112,
            height: 112,
            borderRadius: 24,
            border: "3px solid #38E0FF",
            boxShadow: `0 0 ${Math.round(32 * pulse)}px rgba(56,224,255,0.65)`,
          }}
        />
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <span
              style={{
                padding: "4px 14px",
                borderRadius: 6,
                background: "linear-gradient(90deg, #38E0FF 0%, #58F2B8 100%)",
                color: "#08101E",
                fontFamily: FONT_HEAD,
                fontWeight: 900,
                fontSize: 26,
                letterSpacing: "0.08em",
              }}
            >
              AI ALL-STARS
            </span>
            <span
              style={{
                fontFamily: FONT_BODY,
                fontWeight: 900,
                fontSize: 56,
                color: "#FFFFFF",
                letterSpacing: "0.05em",
              }}
            >
              AI 全明星大乱斗
            </span>
          </div>
          <div
            style={{
              marginTop: 6,
              fontFamily: FONT_BODY,
              fontWeight: 700,
              fontSize: 24,
              color: "#9FC0F5",
            }}
          >
            9 位硅谷 & 中国科技掌门 + 8 位顶流大模型少女 · 纯正 60FPS 零搓招格斗
          </div>
        </div>
      </div>

      {/* Center 17-Fighter Roster Wall (9 Leaders + 8 Model Girls) */}
      <div
        style={{
          width: "100%",
          maxWidth: 1680,
          display: "flex",
          flexDirection: "column",
          gap: 22,
          padding: "26px 32px",
          borderRadius: 20,
          background: "rgba(13, 19, 38, 0.88)",
          border: "2px solid rgba(56,224,255,0.45)",
          boxShadow: "0 16px 48px rgba(0,0,0,0.55)",
        }}
      >
        {/* Row 1: 9 Leaders */}
        <div style={{ display: "flex", justifyContent: "space-between", gap: 16 }}>
          {LEADER_ORDER.map((id, idx) => {
            const delayOp = Math.min(1, Math.max(0, (f - 6 - idx * 2) / 10));
            return (
              <div
                key={id}
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 8,
                  opacity: delayOp,
                }}
              >
                <Img
                  src={FIGHTERS[id].portrait}
                  style={{
                    width: 118,
                    height: 118,
                    borderRadius: 12,
                    imageRendering: "pixelated",
                    border: `3px solid ${FIGHTERS[id].accent}`,
                    boxShadow: `0 0 14px ${FIGHTERS[id].accent}55`,
                  }}
                />
                <span
                  style={{
                    fontFamily: FONT_BODY,
                    fontWeight: 800,
                    fontSize: 17,
                    color: FIGHTERS[id].accent,
                  }}
                >
                  {FIGHTER_TEXT[id].zh.shortName}
                </span>
              </div>
            );
          })}
        </div>

        {/* Row 2: 8 Model Girls */}
        <div style={{ display: "flex", justifyContent: "center", gap: 28 }}>
          {MODEL_ORDER.map((id, idx) => {
            const delayOp = Math.min(1, Math.max(0, (f - 18 - idx * 2) / 10));
            return (
              <div
                key={id}
                style={{
                  width: 132,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 8,
                  opacity: delayOp,
                }}
              >
                <Img
                  src={FIGHTERS[id].portrait}
                  style={{
                    width: 118,
                    height: 118,
                    borderRadius: 12,
                    imageRendering: "pixelated",
                    border: `3px solid ${FIGHTERS[id].accent}`,
                    boxShadow: `0 0 14px ${FIGHTERS[id].accent}55`,
                  }}
                />
                <span
                  style={{
                    fontFamily: FONT_BODY,
                    fontWeight: 800,
                    fontSize: 17,
                    color: FIGHTERS[id].accent,
                  }}
                >
                  {FIGHTER_TEXT[id].zh.shortName}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Modes & Call-To-Action */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
        <div style={{ display: "flex", gap: 18 }}>
          {[
            { label: "1P 闯关街机", c: "#38E0FF" },
            { label: "2P 同屏双打", c: "#FF5E7E" },
            { label: "练习沙盒（带判定框）", c: "#58F2B8" },
            { label: "CPU 全自动观战", c: "#FFD866" },
            { label: "中 / EN 实时双语", c: "#A78BFA" },
          ].map((pill) => (
            <div
              key={pill.label}
              style={{
                padding: "9px 22px",
                borderRadius: 10,
                background: "rgba(18, 26, 52, 0.92)",
                border: `2px solid ${pill.c}`,
                fontFamily: FONT_BODY,
                fontWeight: 800,
                fontSize: 20,
                color: pill.c,
              }}
            >
              {pill.label}
            </div>
          ))}
        </div>

        <div
          style={{
            marginTop: 4,
            fontFamily: FONT_BODY,
            fontWeight: 900,
            fontSize: 30,
            color: "#FFE58F",
            letterSpacing: "0.08em",
            textShadow: `0 0 ${Math.round(22 * pulse)}px rgba(255,216,102,0.75)`,
          }}
        >
          WASD + JKL UIO · 零搓招上手 · 即将开放网页试玩
        </div>
      </div>
    </AbsoluteFill>
  );
}

export function AiAllStarsTrailer() {
  const data = getTrailerData();

  return (
    <AbsoluteFill style={{ backgroundColor: "#090C18" }}>
      <Mix lufs={-14} ceiling={-1.0} />

      {/* 138 BPM 16-bit Arcade BGM across entire 1680-frame (28s) trailer */}
      <Sequence from={0} durationInFrames={BGM_LOOP_FRAMES} layout="none">
        <Audio src={bgmWav} gainDb={-3.0} />
      </Sequence>
      <Sequence from={BGM_LOOP_FRAMES} durationInFrames={1680 - BGM_LOOP_FRAMES} layout="none">
        <Audio src={bgmWav} gainDb={-3.0} />
      </Sequence>

      {/* Frame-synced real gameplay & impact SFX */}
      {data.sfxEvents.map((ev) => (
        <Sequence key={ev.key} from={ev.frame} durationInFrames={ev.dur} layout="none">
          <Audio src={ev.src} gainDb={ev.gainDb} />
        </Sequence>
      ))}

      {/* Act 1: Title Drop (0..165 = 2.75s) */}
      <Sequence from={0} durationInFrames={165}>
        <Act1TitleDrop />
      </Sequence>

      {/* Act 2: Real SelectView + Bilingual Toggle (165..390 = 3.75s) */}
      <Sequence from={165} durationInFrames={225}>
        <Act2SelectShowcase frames={data.selectFrames} />
      </Sequence>

      {/* Act 3: DeepSeek (M05) vs Doubao (M06) on Stage 02 (390..750 = 6.0s) */}
      <Sequence from={390} durationInFrames={360}>
        <ActBattleShowcase
          frames={data.clip1}
          tag="REAL GAMEPLAY 01"
          title="国民模型娘宿敌战 · DeepSeek 大肥鱼 VS 红围巾豆包"
          accent="#38E0FF"
        />
      </Sequence>

      {/* Act 4: Liang Wenfeng (H05) vs Jensen Huang (H06) on Stage 03 (750..1110 = 6.0s) */}
      <Sequence from={750} durationInFrames={360}>
        <ActBattleShowcase
          frames={data.clip2}
          tag="REAL GAMEPLAY 02"
          title="硅基掌门觉醒对轰 · 梁武峰 VS 皮衣老黄"
          accent="#58F2B8"
        />
      </Sequence>

      {/* Act 5: GPT-chan (M01) vs Lady Claude (M02) -> Real K.O. (1110..1440 = 5.5s) */}
      <Sequence from={1110} durationInFrames={330}>
        <ActBattleShowcase
          frames={data.clip3}
          tag="REAL GAMEPLAY 03"
          title="零搓招必杀连段 · GPT 白龙娘 VS Claude 大小姐 · K.O.!"
          accent="#FF5E7E"
        />
      </Sequence>

      {/* Act 6: 17-Fighter Roster Wall & CTA End Card (1440..1680 = 4.0s) */}
      <Sequence from={1440} durationInFrames={240}>
        <Act6EndCard />
      </Sequence>

      {/* Crisp Arcade Flash Transitions */}
      <FlashCut at={165} color="#38E0FF" />
      <FlashCut at={390} color="#38E0FF" />
      <FlashCut at={750} color="#58F2B8" />
      <FlashCut at={1110} color="#FF5E7E" />
      <FlashCut at={1440} color="#FFD866" />
    </AbsoluteFill>
  );
}

registerRoot(() => (
  <Composition
    id="ai-all-stars-trailer"
    component={AiAllStarsTrailer}
    width={1920}
    height={1080}
    fps={60}
    durationInFrames={1680}
  />
));
