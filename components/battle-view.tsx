import React from "react";
import { Img, useCurrentFrame, type FrameInput } from "raea";
import {
  FLOOR_Y,
  MAX_METER,
  MOVE_DATA,
  NATIVE_H,
  NATIVE_W,
  STAGE_LEFT,
  STAGE_RIGHT,
  fighterMachine,
  flowMachine,
  getActiveHitbox,
  getHurtbox,
  type AttackKind,
  type DustEvent,
  type FighterRuntime,
  type GameState,
  type ProjectileEntity,
} from "./engine";
import { FIGHTER_TEXT, STAGE_TEXT, UI_TEXT, translateCallout, type Locale } from "./i18n";
import {
  BASE_SPRITE_META,
  CUTIN_H05W,
  CUTIN_SPRITES,
  FIGHTERS,
  POSE_SPRITES,
  STAGES,
  VFX_SPRITES,
  pH05W,
  type FighterSpec,
  type ProjectileKind,
  type SpriteBoxMeta,
} from "./roster-data";

const S = 3; // 640x360 * 3 = 1920x1080 exact integer nearest-neighbor scale
const FONT_HEAD = "'DIN Condensed', 'Impact', 'Avenir Next Condensed', 'PingFang SC', sans-serif";
const FONT_BODY = "'PingFang SC', 'STHeiti', 'Hiragino Sans GB', sans-serif";
const FONT_MONO = "'Menlo', 'Monaco', monospace";

const GOLD = "#FFD466";
const CREAM = "#FFF2D6";
const DARK = "#0E1226";

const PROJ_SPRITE_KEY: Record<ProjectileKind, string> = {
  slash: "proj_slash",
  potato: "proj_potato",
  grokbot_ink: "prop_grokbot_ink",
  grokbot_cyan: "prop_grokbot_cyan",
  grokbot_purple: "prop_grokbot_purple",
  grokbot_pink: "prop_grokbot_pink",
  grokbot_mint: "prop_grokbot_mint",
  grokbot_egg: "prop_grokbot_egg",
  grokbot_app: "prop_grokbot_app",
  orb_beam: "proj_orb_beam",
  ultra_slash: "prop_ultra_slash",
  claude_spark: "prop_claude_spark",
  crimson_spark: "proj_crimson_spark",
  golden_gate: "prop_golden_gate",
  hex_pulse: "proj_hex_pulse",
  kline: "proj_kline",
  whale_wave: "proj_whale",
  mit_monolith: "prop_mit_monolith",
  gpu_chip: "proj_gpu_chip",
  dgx_pan: "proj_dgx_pan",
  blackwell_nuke: "proj_blackwell_nuke",
  amd_wafer: "proj_amd_wafer",
  mi300x_chip: "prop_mi300x_chip",
  cybertruck: "proj_cybertruck",
  starship: "proj_starship",
  sink: "proj_sink",
  llama_wave: "proj_llama_wave",
  llama_herd: "proj_llama_herd",
  dragon_crystal: "proj_dragon_crystal",
  dragon_pillar: "prop_dragon_pillar",
  tome_page: "proj_tome_page",
  giant_tome: "prop_giant_tome",
  mma_wave: "proj_mma_wave",
  blossom: "proj_blossom",
  book_page: "proj_book_page",
  star4: "proj_star4",
  gemini_meteor: "prop_gemini_meteor",
  bat: "proj_bat",
  blood_moon: "prop_blood_moon",
  spinner: "proj_spinner",
  giant_whale_jaw: "prop_giant_whale_jaw",
  chat_bubble: "proj_chat_bubble",
  drool_drop: "proj_drool_drop",
  fan: "proj_fan",
  qwen_hex: "prop_qwen_hex",
  prism: "proj_prism",
  kimi_moon: "prop_kimi_moon",
};

const GROKBOT_PROJS = new Set<ProjectileKind>([
  "grokbot_ink",
  "grokbot_cyan",
  "grokbot_purple",
  "grokbot_pink",
  "grokbot_mint",
  "grokbot_egg",
  "grokbot_app",
]);

const SPINNING_PROJS = new Set<ProjectileKind>([
  "potato",
  "ultra_slash",
  "claude_spark",
  "crimson_spark",
  "gpu_chip",
  "amd_wafer",
  "dragon_crystal",
  "blossom",
  "book_page",
  "star4",
  "gemini_meteor",
  "fan",
  "qwen_hex",
]);

/**
 * Exact frame-accurate arcade animation choreographer for all fighters,
 * with complete 20-pose sequences for H01 Tibo & H02 Poteto + True Ultraman form for H03 + Guardrail poses for H04.
 */
function pickFighterPose(
  f: FighterRuntime,
  frame: number,
  flowPhase: string,
  isWinner: boolean
): {
  meta: SpriteBoxMeta;
  offsetX: number;
  offsetY: number;
} {
  const st = fighterMachine.state(f);
  const pfx = f.id;
  const isSamUltra = f.id === "H03" && f.ultramanTimer > 0;
  const isWufeng = f.id === "H05" && f.wufengTimer > 0;
  const get = (suffix: string) =>
    isSamUltra
      ? POSE_SPRITES[`H03_ultra_${suffix}`] ?? POSE_SPRITES[`${pfx}_${suffix}`] ?? BASE_SPRITE_META[f.id]
      : isWufeng
      ? POSE_SPRITES[`H05_wufeng_${suffix}`] ?? POSE_SPRITES[`${pfx}_${suffix}`] ?? BASE_SPRITE_META[f.id]
      : POSE_SPRITES[`${pfx}_${suffix}`] ?? BASE_SPRITE_META[f.id];

  // H03 Transformation windup before swapping into True Sam Ultraman!
  if (f.id === "H03" && st === "attack" && f.attackKind === "super3" && f.attackFrame < 10) {
    return { meta: POSE_SPRITES.H03_transform ?? BASE_SPRITE_META.H03, offsetX: 0, offsetY: 0 };
  }
  // H05 Shirt-Ripping Transformation windup before awakening into Sigma Liang Wufeng!
  if (f.id === "H05" && st === "attack" && f.attackKind === "super3" && f.wufengTsunamiTimer === 0 && f.attackFrame < 10) {
    return { meta: POSE_SPRITES.H05_transform ?? BASE_SPRITES.H05, offsetX: 0, offsetY: 0 };
  }

  const isV5Suite =
    f.id === "H01" ||
    f.id === "H02" ||
    f.id === "H03" ||
    f.id === "H04" ||
    f.id === "H04D" ||
    f.id === "H05" ||
    f.id === "H06" ||
    f.id === "H07" ||
    f.id === "H08" ||
    f.id === "H09" ||
    f.id.startsWith("M0");

  // Victory Pose during Round/Match Over
  if ((flowPhase === "roundOver" || flowPhase === "matchOver") && isWinner && isV5Suite) {
    const winKey = Math.floor(frame / 18) % 2 === 0 ? "win1" : "win2";
    return { meta: get(winKey), offsetX: 0, offsetY: 0 };
  }

  if (st === "ko") {
    return { meta: get("ko"), offsetX: 0, offsetY: 0 };
  }

  if (st === "knockdown") {
    return { meta: get(f.stunTimer <= 5 ? "crouch" : "ko"), offsetX: 0, offsetY: 0 };
  }

  if (st === "hitstun") {
    if (isV5Suite && f.id !== "H02" && (f.knockedAir || f.y > 4)) {
      return { meta: get("knocked_launch"), offsetX: -2, offsetY: 0 };
    }
    return { meta: get("hit"), offsetX: -2, offsetY: 0 };
  }

  if (st === "dizzy429") {
    const alt = Math.floor(frame / 10) % 2 === 0 ? "hit" : "idle2";
    const sway = Math.round(Math.sin(frame * 0.28) * 2);
    return { meta: get(alt), offsetX: sway, offsetY: 0 };
  }

  // Active Shift/Hold-Back Guard stance OR active Blockstun (stands/crouches cleanly with shield!)
  if (st === "block" || ((st === "idle" || st === "walk" || st === "crouch") && f.guardVisual > 0)) {
    return f.guardVisual === 2
      ? { meta: get("crouch"), offsetX: -1, offsetY: 0 }
      : { meta: get("block"), offsetX: -1, offsetY: 0 };
  }

  if (st === "crouch") {
    return { meta: get("crouch"), offsetX: 0, offsetY: 0 };
  }

  if (st === "dash") {
    const movingBack = f.vx * f.facing < -0.5;
    if (isV5Suite && f.id !== "H02") {
      return { meta: movingBack ? get("backstep") : get("walk1"), offsetX: movingBack ? -4 : 5, offsetY: 0 };
    }
    return { meta: movingBack ? get("idle2") : get("walk1"), offsetX: movingBack ? -3 : 4, offsetY: 0 };
  }

  if (st === "jump") {
    if (f.id === "H01" || f.id === "H02" || (f.id.startsWith("M0") && f.id !== "M01" && f.id !== "M02")) {
      return { meta: f.vy > 1.5 ? get("jump_rise") : get("jump_fall"), offsetX: 0, offsetY: 0 };
    }
    return { meta: get("jump"), offsetX: 0, offsetY: 0 };
  }

  if (f.landingLag > 0 && (st === "idle" || st === "walk")) {
    return { meta: get("crouch"), offsetX: 0, offsetY: 0 };
  }

  if (st === "walk") {
    const stepCycle = ["walk1", "idle2", "walk2", "idle2"][Math.floor(f.stateFrames / 6) % 4];
    const floatY = f.id === "H04D" ? Math.round(Math.sin(frame * 0.18) * 2) - 2 : 0;
    return { meta: get(stepCycle), offsetX: 0, offsetY: floatY };
  }

  if (st === "attack" && f.attackKind) {
    const ak = f.attackKind;
    const af = f.attackFrame;
    const lunge = (afN: number, startup: number, active: number, total: number, peak: number): number => {
      if (afN < startup) return Math.round((afN / Math.max(1, startup)) * (peak * 0.5));
      const actEnd = startup + active;
      if (afN < actEnd) return peak;
      const recDenom = Math.max(1, total - actEnd);
      return Math.max(0, Math.round((1 - (afN - actEnd) / recDenom) * peak));
    };

    // ---- H01 TIBO GOLD-STANDARD CHOREOGRAPHY (3-Phase Startup -> Active -> Recovery) ----
    if (f.id === "H01") {
      if (ak === "jab1") return { meta: af < 3 ? get("walk1") : af < 10 ? get("jab") : get("idle2"), offsetX: lunge(af, 4, 4, 14, 3), offsetY: 0 };
      if (ak === "jab2") return { meta: af < 4 ? get("jab") : af < 12 ? get("heavy") : get("walk1"), offsetX: lunge(af, 5, 5, 17, 4), offsetY: 0 };
      if (ak === "jab3") {
        const k = af < 5 ? "crouch" : af < 15 ? "heavy" : af < 20 ? "jab" : "idle2";
        return { meta: get(k), offsetX: lunge(af, 7, 6, 24, 4), offsetY: 0 };
      }
      if (ak === "antiAir") return { meta: af < 4 ? get("crouch") : af < 17 ? get("uppercut") : get("jump_fall"), offsetX: lunge(af, 5, 7, 25, 2), offsetY: 0 };
      if (ak === "sweep") return { meta: af < 5 ? get("crouch") : af < 16 ? get("sweep") : get("crouch"), offsetX: lunge(af, 7, 6, 25, 3), offsetY: 0 };
      if (ak === "airKick") return { meta: get(af < 3 ? "jump_rise" : af < 14 ? "air_kick" : "jump_fall"), offsetX: 2, offsetY: 0 };
      if (ak === "airSpec") return { meta: get(af < 3 ? "jump_rise" : "air_kick"), offsetX: 3, offsetY: 0 };
      if (ak === "specN") return { meta: af < 6 ? get("crouch") : af < 17 ? get("cast_spec") : get("idle2"), offsetX: lunge(af, 9, 4, 25, 2), offsetY: 0 };
      if (ak === "specF" || ak === "crush") {
        const rushKey = af < 5 ? "crouch" : af < f.attackTotal - 6 ? (af % 6 < 3 ? "heavy" : "jab") : "walk1";
        return { meta: get(rushKey), offsetX: lunge(af, 7, 14, f.attackTotal, 4), offsetY: 0 };
      }
      if (ak === "specD") {
        const dKey = f.mergeStrike
          ? af < 5 ? "backstep" : af < 15 ? "heavy" : "idle2"
          : af < 10 ? "block" : af < 20 ? "jump_fall" : "idle2";
        return { meta: get(dKey), offsetX: f.mergeStrike ? 3 : 0, offsetY: 0 };
      }
      if (ak === "super3") {
        const rKey = af < 6 ? "cast_spec" : af < 14 ? "crouch" : af < 30 ? "heavy" : "idle2";
        return { meta: get(rKey), offsetX: af >= 6 && af < 16 ? 2 : 0, offsetY: 0 };
      }
      const sKey = af < 4 ? "crouch" : af < f.attackTotal - 6 ? ["heavy", "jab", "uppercut"][Math.floor(af / 4) % 3] : "walk1";
      return { meta: get(sKey), offsetX: 3, offsetY: 0 };
    }

    // ---- H02 POTETO GOLD-STANDARD CHOREOGRAPHY (3-Phase Startup -> Active -> Recovery) ----
    if (f.id === "H02") {
      if (ak === "jab1") return { meta: af < 4 ? get("windup1") : af < 10 ? get("jab") : get("idle2"), offsetX: lunge(af, 4, 4, 14, 3), offsetY: 0 };
      if (ak === "jab2") return { meta: get(af < 4 ? "windup2" : af < 11 ? "slam_mid" : "slam_rec"), offsetX: lunge(af, 5, 5, 17, 3), offsetY: 0 };
      if (ak === "jab3" || ak === "crush") {
        const k = af < 5 ? "windup1" : af < 10 ? "windup2" : af < 16 ? "slam_mid" : af < 21 ? "slam_rec" : "idle2";
        return { meta: get(k), offsetX: lunge(af, 7, 6, f.attackTotal, 4), offsetY: 0 };
      }
      if (ak === "antiAir") return { meta: af < 4 ? get("crouch") : af < 17 ? get("super_swing") : get("jump_fall"), offsetX: lunge(af, 5, 7, 25, 2), offsetY: 0 };
      if (ak === "sweep") return { meta: af < 5 ? get("crouch") : af < 16 ? get("sweep") : get("crouch"), offsetX: lunge(af, 7, 6, 25, 3), offsetY: 0 };
      if (ak === "airKick") return { meta: get(af < 4 ? "windup2" : af < 14 ? "slam_mid" : "jump_fall"), offsetX: 2, offsetY: 0 };
      if (ak === "airSpec") return { meta: get(af < 4 ? "windup2" : af < 12 ? "jab" : "jump_fall"), offsetX: 2, offsetY: 0 };
      if (ak === "specN") return { meta: af < 6 ? get("windup1") : af < 16 ? get("jab") : get("idle2"), offsetX: lunge(af, 9, 4, 25, 3), offsetY: 0 };
      if (ak === "specF") {
        const k = af < 5 ? "windup1" : af < 12 ? "slam_mid" : af < 20 ? "super_swing" : "slam_rec";
        return { meta: get(k), offsetX: lunge(af, 7, 14, 27, 4), offsetY: 0 };
      }
      if (ak === "specD") return { meta: get(af < 22 ? "fake_hold" : "idle2"), offsetX: 0, offsetY: 0 };
      const sk = af < 5 ? "windup1" : af < 11 ? "windup2" : af < 26 ? "super_swing" : af < f.attackTotal - 4 ? "slam_rec" : "idle2";
      return { meta: get(sk), offsetX: 3, offsetY: 0 };
    }

    // ---- H03 SAM ALTMAN / SD TRUE SAM ULTRAMAN GOLD CHOREOGRAPHY ----
    if (f.id === "H03") {
      if (ak === "jab1") return { meta: get(af < 3 ? "walk1" : af < 10 ? "jab" : "idle2"), offsetX: lunge(af, 4, 4, 14, 3), offsetY: 0 };
      if (ak === "jab2") return { meta: get(af < 4 ? "jab" : af < 12 ? "heavy" : "walk1"), offsetX: lunge(af, 5, 5, 17, 4), offsetY: 0 };
      if (ak === "jab3" || ak === "crush") return { meta: get(af < 5 ? "crouch" : af < 15 ? "heavy" : af < 20 ? "jab" : "idle2"), offsetX: lunge(af, 7, 6, f.attackTotal, 4), offsetY: 0 };
      if (ak === "antiAir") return { meta: get(af < 4 ? "crouch" : af < 17 ? "launch" : "jump"), offsetX: lunge(af, 5, 7, 25, 2), offsetY: 0 };
      if (ak === "sweep") return { meta: get(af < 5 ? "crouch" : af < 16 ? "sweep" : "crouch"), offsetX: lunge(af, 7, 6, 25, 3), offsetY: 0 };
      if (ak === "airKick" || ak === "airSpec") return { meta: get("jump"), offsetX: 2, offsetY: 0 };
      if (ak === "specN") return { meta: get(af < 6 ? "crouch" : af < 17 ? "heavy" : "idle2"), offsetX: lunge(af, 9, 4, 25, 3), offsetY: 0 };
      if (ak === "specF") {
        if (f.ultramanTimer > 0) return { meta: get(af < 4 ? "walk1" : af < f.attackTotal - 5 ? "jump" : "idle2"), offsetX: 4, offsetY: 0 };
        return { meta: get(af < 5 ? "walk1" : af < f.attackTotal - 5 ? "heavy" : "idle2"), offsetX: lunge(af, 6, 12, f.attackTotal, 4), offsetY: 0 };
      }
      if (ak === "specD") return { meta: get(af < 10 ? "block" : af < 20 ? "launch" : "idle2"), offsetX: 1, offsetY: 0 };
      if (ak === "super1") return { meta: get(af < 6 ? "crouch" : af < 22 ? "win1" : "idle2"), offsetX: 2, offsetY: 0 };
      if (ak === "super3") return { meta: POSE_SPRITES.H03_ultra_beam ?? get("heavy"), offsetX: 0, offsetY: 0 };
    }

    // ---- H04 DARIO AMODEI GOLD CHOREOGRAPHY ----
    if (f.id === "H04") {
      if (ak === "jab1") return { meta: get(af < 3 ? "walk1" : af < 10 ? "jab" : "idle2"), offsetX: lunge(af, 4, 4, 14, 3), offsetY: 0 };
      if (ak === "jab2") return { meta: get(af < 4 ? "jab" : af < 12 ? "heavy" : "walk1"), offsetX: lunge(af, 5, 5, 17, 4), offsetY: 0 };
      if (ak === "jab3" || ak === "crush") return { meta: get(af < 5 ? "crouch" : af < 15 ? "heavy" : af < 20 ? "jab" : "idle2"), offsetX: lunge(af, 7, 6, f.attackTotal, 4), offsetY: 0 };
      if (ak === "antiAir") return { meta: get(af < 4 ? "crouch" : af < 17 ? "launch" : "jump"), offsetX: lunge(af, 5, 7, 25, 2), offsetY: 0 };
      if (ak === "sweep") return { meta: get(af < 5 ? "crouch" : af < 16 ? "sweep" : "crouch"), offsetX: lunge(af, 7, 6, 25, 3), offsetY: 0 };
      if (ak === "airKick" || ak === "airSpec") return { meta: get("jump"), offsetX: 2, offsetY: 0 };
      if (ak === "specN" || ak === "super1") {
        return { meta: get(af < 6 ? "idle2" : af < f.attackTotal - 4 ? "cast" : "idle2"), offsetX: af < 6 ? -1 : 3, offsetY: 0 };
      }
      if (ak === "specF" || ak === "super3") {
        return { meta: get(af < 4 ? "walk1" : af < f.attackTotal - 4 ? "guardrail" : "idle2"), offsetX: 2, offsetY: 0 };
      }
      if (ak === "specD") {
        return { meta: get(af < 18 ? "refuse" : "idle2"), offsetX: 0, offsetY: 0 };
      }
    }

    // ---- H04D DARK DARIO SHADOW OVERLORD CHOREOGRAPHY ----
    if (f.id === "H04D") {
      if (ak === "jab1") return { meta: get(af < 3 ? "walk1" : af < 10 ? "jab" : "idle2"), offsetX: lunge(af, 4, 4, 14, 3), offsetY: 0 };
      if (ak === "jab2") return { meta: get(af < 4 ? "jab" : af < 12 ? "heavy" : "walk1"), offsetX: lunge(af, 5, 5, 17, 4), offsetY: 0 };
      if (ak === "jab3" || ak === "crush") return { meta: get(af < 5 ? "crouch" : af < 15 ? "heavy" : af < 20 ? "jab" : "idle2"), offsetX: lunge(af, 7, 6, f.attackTotal, 5), offsetY: 0 };
      if (ak === "antiAir") return { meta: get(af < 4 ? "crouch" : af < 17 ? "launch" : "jump"), offsetX: lunge(af, 5, 7, 25, 2), offsetY: 0 };
      if (ak === "sweep") return { meta: get(af < 5 ? "crouch" : af < 16 ? "sweep" : "crouch"), offsetX: lunge(af, 7, 6, 25, 3), offsetY: 0 };
      if (ak === "airKick" || ak === "airSpec") return { meta: get(ak === "airSpec" && af < 12 ? "cast" : "jump"), offsetX: 2, offsetY: 0 };
      if (ak === "specN" || ak === "super1") {
        return { meta: get(af < 6 ? "idle2" : af < f.attackTotal - 4 ? "cast" : "idle2"), offsetX: af < 6 ? -1 : 3, offsetY: 0 };
      }
      if (ak === "specF") {
        return { meta: get(af < 4 ? "walk1" : af < f.attackTotal - 4 ? "guardrail" : "idle2"), offsetX: 2, offsetY: 0 };
      }
      if (ak === "specD") {
        return { meta: get(af < 18 ? "refuse" : "idle2"), offsetX: f.shadowStepTimer > 30 ? 4 : 0, offsetY: 0 };
      }
      if (ak === "super3") {
        return { meta: get(af < 5 ? "guardrail" : af < f.attackTotal - 4 ? "ult" : "win1"), offsetX: 0, offsetY: af >= 5 && af < f.attackTotal - 4 ? -6 : 0 };
      }
    }

    // ---- H05 LIANG WENFENG & AWAKENED SIGMA H05W LIANG WUFENG CHOREOGRAPHY ----
    if (f.id === "H05") {
      if (ak === "jab1") return { meta: get(af < 3 ? "walk1" : af < 10 ? "jab" : "idle2"), offsetX: lunge(af, 4, 4, 14, 3), offsetY: 0 };
      if (ak === "jab2") return { meta: get(af < 4 ? "jab" : af < 12 ? "heavy" : "walk1"), offsetX: lunge(af, 5, 5, 17, 4), offsetY: 0 };
      if (ak === "jab3" || ak === "crush") return { meta: get(af < 5 ? "crouch" : af < 15 ? "heavy" : af < 20 ? "jab" : "idle2"), offsetX: lunge(af, 7, 6, f.attackTotal, 4), offsetY: 0 };
      if (ak === "antiAir") return { meta: get(af < 4 ? "crouch" : af < 17 ? "launch" : "jump"), offsetX: lunge(af, 5, 7, 25, 2), offsetY: 0 };
      if (ak === "sweep") return { meta: get(af < 5 ? "crouch" : af < 16 ? "sweep" : "crouch"), offsetX: lunge(af, 7, 6, 25, 3), offsetY: 0 };
      if (ak === "airKick" || ak === "airSpec") return { meta: get("jump"), offsetX: 2, offsetY: 0 };
      if (ak === "specN") {
        if (f.wufengTimer > 0) return { meta: af < 6 ? get("crouch") : af < 18 ? (POSE_SPRITES.H05_wufeng_cast ?? get("jab")) : get("idle2"), offsetX: 2, offsetY: 0 };
        return { meta: get(af < 6 ? "crouch" : af < 17 ? "jab" : "idle2"), offsetX: lunge(af, 9, 4, 25, 2), offsetY: 0 };
      }
      if (ak === "specF") return { meta: get(af < 5 ? "walk1" : af < 19 ? "heavy" : "idle2"), offsetX: lunge(af, 6, 12, f.attackTotal, 5), offsetY: 0 };
      if (ak === "specD") {
        if (f.wufengTimer > 0) return { meta: get(af < 6 ? "crouch" : af < 16 ? "heavy" : "idle2"), offsetX: 0, offsetY: 0 };
        return { meta: af < 18 ? (POSE_SPRITES.H05_counter ?? get("block")) : get("idle2"), offsetX: 0, offsetY: 0 };
      }
      if (ak === "super1") return { meta: get(af < 7 ? "crouch" : af < 17 ? "launch" : f.wufengTimer > 0 ? "heavy" : "idle2"), offsetX: af >= 16 && f.wufengTimer > 0 ? 4 : 1, offsetY: 0 };
      if (ak === "super3") return { meta: af < 10 && f.wufengTsunamiTimer === 0 ? (POSE_SPRITES.H05_transform ?? get("heavy")) : (POSE_SPRITES.H05_wufeng_cast ?? get("heavy")), offsetX: 2, offsetY: 0 };
    }

    // ---- H06 JENSEN HUANG GOLD CHOREOGRAPHY ----
    if (f.id === "H06") {
      if (ak === "jab1") return { meta: get(af < 3 ? "walk1" : af < 10 ? "jab" : "idle2"), offsetX: lunge(af, 4, 4, 14, 3), offsetY: 0 };
      if (ak === "jab2") return { meta: get(af < 4 ? "jab" : af < 12 ? "throw" : "walk1"), offsetX: lunge(af, 5, 5, 17, 4), offsetY: 0 };
      if (ak === "jab3" || ak === "crush") return { meta: get(af < 5 ? "crouch" : af < 15 ? "heavy" : af < 20 ? "jab" : "idle2"), offsetX: lunge(af, 7, 6, f.attackTotal, 4), offsetY: 0 };
      if (ak === "antiAir") return { meta: get(af < 4 ? "crouch" : af < 17 ? "launch" : "jump"), offsetX: lunge(af, 5, 7, 25, 2), offsetY: 0 };
      if (ak === "sweep") return { meta: get(af < 5 ? "crouch" : af < 16 ? "sweep" : "crouch"), offsetX: lunge(af, 7, 6, 25, 3), offsetY: 0 };
      if (ak === "airKick" || ak === "airSpec") return { meta: get(ak === "airSpec" && af < 12 ? "throw" : "jump"), offsetX: 2, offsetY: 0 };
      if (ak === "specN") return { meta: get(af < 6 ? "idle2" : af < 18 ? "throw" : "idle2"), offsetX: lunge(af, 9, 4, 25, 2), offsetY: 0 };
      if (ak === "specF") return { meta: get(af < 5 ? "walk1" : af < 20 ? "heavy" : "idle2"), offsetX: lunge(af, 6, 12, f.attackTotal, 5), offsetY: 0 };
      if (ak === "specD") return { meta: get(af < 22 ? "shield" : "idle2"), offsetX: 0, offsetY: 0 };
      if (ak === "super1") return { meta: get(af < 8 ? "crouch" : af < 24 ? "oven_win" : "throw"), offsetX: 2, offsetY: 0 };
      if (ak === "super3") return { meta: get(af < 7 ? "crouch" : af < 28 ? "throw" : "idle2"), offsetX: 2, offsetY: 0 };
    }

    // ---- H07 DR. LISA SU GOLD V6 CHOREOGRAPHY ----
    if (f.id === "H07") {
      if (ak === "jab1") return { meta: get(af < 3 ? "walk1" : af < 10 ? "jab" : "idle2"), offsetX: lunge(af, 4, 4, 14, 3), offsetY: 0 };
      if (ak === "jab2") return { meta: get(af < 4 ? "jab" : af < 12 ? "blitz2" : "walk2"), offsetX: lunge(af, 5, 5, 17, 4), offsetY: 0 };
      if (ak === "jab3" || ak === "crush") return { meta: get(af < 5 ? "crouch" : af < 11 ? "blitz1" : af < 17 ? "heavy" : af < 22 ? "blitz2" : "idle2"), offsetX: lunge(af, 7, 6, f.attackTotal, 4), offsetY: 0 };
      if (ak === "antiAir") return { meta: get(af < 4 ? "crouch" : af < 17 ? "launch" : "jump"), offsetX: lunge(af, 5, 7, 25, 2), offsetY: 0 };
      if (ak === "sweep") return { meta: get(af < 5 ? "crouch" : af < 16 ? "sweep" : "crouch"), offsetX: lunge(af, 7, 6, 25, 3), offsetY: 0 };
      if (ak === "airKick") return { meta: get("jump"), offsetX: 2, offsetY: 0 };
      if (ak === "airSpec") return { meta: get(af < 6 ? "throw1" : af < 15 ? "throw2" : "jump"), offsetX: 2, offsetY: 0 };
      if (ak === "specN") return { meta: get(af < 9 ? "throw1" : af < 19 ? "throw2" : "idle2"), offsetX: lunge(af, 9, 4, 25, 3), offsetY: 0 };
      if (ak === "specF") return { meta: get(af < 4 ? "crouch" : af < 12 ? "blitz1" : af < 21 ? "blitz2" : "walk1"), offsetX: lunge(af, 6, 12, f.attackTotal, 5), offsetY: 0 };
      if (ak === "specD") return { meta: get(f.diamondFlashTimer > 30 ? "blitz2" : af < 18 ? "counter" : "idle2"), offsetX: 0, offsetY: 0 };
      if (ak === "super1") return { meta: get(af < 8 ? "cast_prep" : af < 28 ? "chip_cast" : "win1"), offsetX: 1, offsetY: 0 };
      if (ak === "super3") return { meta: get(af < 8 ? "cast_prep" : af < 34 ? "chip_cast" : "win1"), offsetX: 2, offsetY: 0 };
    }

    // ---- H08 ELON MUSK GOLD V6 CHOREOGRAPHY ----
    if (f.id === "H08") {
      if (ak === "jab1") return { meta: get(af < 3 ? "walk1" : af < 10 ? "jab" : "idle2"), offsetX: lunge(af, 4, 4, 14, 3), offsetY: 0 };
      if (ak === "jab2") return { meta: get(af < 4 ? "jab" : af < 12 ? "heavy" : "walk2"), offsetX: lunge(af, 5, 5, 17, 4), offsetY: 0 };
      if (ak === "jab3" || ak === "crush") return { meta: get(af < 5 ? "crouch" : af < 11 ? "jab" : af < 18 ? "heavy" : af < 23 ? "launch" : "idle2"), offsetX: lunge(af, 7, 6, f.attackTotal, 4), offsetY: 0 };
      if (ak === "antiAir") return { meta: get(af < 4 ? "crouch" : af < 17 ? "launch" : "jump"), offsetX: lunge(af, 5, 7, 25, 2), offsetY: 0 };
      if (ak === "sweep") return { meta: get(af < 5 ? "crouch" : af < 16 ? "sweep" : "crouch"), offsetX: lunge(af, 7, 6, 25, 3), offsetY: 0 };
      if (ak === "airKick") return { meta: get("jump"), offsetX: 2, offsetY: 0 };
      if (ak === "airSpec") return { meta: get("x_jump"), offsetX: 1, offsetY: -2 };
      if (ak === "specN") return { meta: get(af < 9 ? "sink_heave" : af < 20 ? "sink_hurl" : "idle2"), offsetX: lunge(af, 9, 4, 25, 3), offsetY: 0 };
      if (ak === "specF") {
        if (af < 4) return { meta: get("walk1"), offsetX: lunge(af, 6, 12, f.attackTotal, 5), offsetY: 0 };
        if (af < 22) {
          const sawPose = Math.floor(af / 3) % 2 === 0 ? "chainsaw1" : "chainsaw2";
          return { meta: get(sawPose), offsetX: lunge(af, 6, 12, f.attackTotal, 5), offsetY: af % 2 };
        }
        return { meta: get("idle2"), offsetX: 1, offsetY: 0 };
      }
      if (ak === "specD") return { meta: get(af < 22 ? "tweet" : "idle2"), offsetX: 0, offsetY: 0 };
      if (ak === "super1") return { meta: get(af < 6 ? "crouch" : af < 28 ? "command" : "win1"), offsetX: 2, offsetY: 0 };
      if (ak === "super3") return { meta: get(af < 7 ? "command" : af < 28 ? "x_jump" : "win1"), offsetX: 1, offsetY: af >= 7 && af < 28 ? -8 : 0 };
    }

    // ---- H09 ZUCK 2.0 GOLD V5 CHOREOGRAPHY ----
    if (f.id === "H09") {
      if (ak === "jab1") return { meta: get(af < 3 ? "walk1" : af < 10 ? "jab" : "idle2"), offsetX: lunge(af, 4, 4, 14, 3), offsetY: 0 };
      if (ak === "jab2") return { meta: get(af < 4 ? "jab" : af < 12 ? "liver_hook" : "walk2"), offsetX: lunge(af, 5, 5, 17, 4), offsetY: 0 };
      if (ak === "jab3" || ak === "crush") return { meta: get(af < 5 ? "crouch" : af < 16 ? "heavy" : af < 21 ? "liver_hook" : "idle2"), offsetX: lunge(af, 7, 6, f.attackTotal, 4), offsetY: 0 };
      if (ak === "antiAir") return { meta: get(af < 4 ? "crouch" : af < 17 ? "launch" : "jump"), offsetX: lunge(af, 5, 7, 25, 2), offsetY: 0 };
      if (ak === "sweep") return { meta: get(af < 5 ? "crouch" : af < 16 ? "sweep" : "crouch"), offsetX: lunge(af, 7, 6, 25, 3), offsetY: 0 };
      if (ak === "airKick" || ak === "airSpec") return { meta: get(ak === "airSpec" && af < 11 ? "jab" : "jump"), offsetX: 2, offsetY: 0 };
      if (ak === "specN") return { meta: get(af < 7 ? "idle2" : af < 18 ? "heavy" : "idle2"), offsetX: lunge(af, 9, 4, 25, 3), offsetY: 0 };
      if (ak === "specF") return { meta: get(af < 5 ? "crouch" : af < 20 ? "takedown" : "idle2"), offsetX: lunge(af, 6, 12, f.attackTotal, 6), offsetY: 0 };
      if (ak === "specD") return { meta: get(f.raybanFlashTimer > 30 ? "liver_hook" : af < 18 ? "rayban_counter" : "idle2"), offsetX: 0, offsetY: 0 };
      if (ak === "super1") return { meta: get(af < 8 ? "takedown" : af < 28 ? "liver_hook" : "win1"), offsetX: 3, offsetY: 0 };
      if (ak === "super3") return { meta: get(af < 10 ? "cage_roar" : af < 32 ? "heavy" : "win1"), offsetX: 2, offsetY: 0 };
    }

    // ---- M01 CANONICAL GPT DRAGON GIRL V5 CHOREOGRAPHY ----
    if (f.id === "M01") {
      if (ak === "jab1") return { meta: get(af < 3 ? "walk1" : af < 10 ? "jab" : "idle2"), offsetX: lunge(af, 4, 4, 14, 3), offsetY: 0 };
      if (ak === "jab2") return { meta: get(af < 4 ? "jab" : af < 12 ? "heavy" : "walk2"), offsetX: lunge(af, 5, 5, 17, 4), offsetY: 0 };
      if (ak === "jab3" || ak === "crush") return { meta: get(af < 5 ? "crouch" : af < 16 ? "heavy" : af < 21 ? "cast" : "idle2"), offsetX: lunge(af, 7, 6, f.attackTotal, 4), offsetY: 0 };
      if (ak === "antiAir") return { meta: get(af < 4 ? "crouch" : af < 17 ? "launch" : "jump"), offsetX: lunge(af, 5, 7, 25, 2), offsetY: 0 };
      if (ak === "sweep") return { meta: get(af < 5 ? "crouch" : af < 16 ? "sweep" : "crouch"), offsetX: lunge(af, 7, 6, 25, 3), offsetY: 0 };
      if (ak === "airKick") return { meta: get("jump"), offsetX: 2, offsetY: 0 };
      if (ak === "airSpec") return { meta: get(af < 12 ? "cast" : "jump"), offsetX: 2, offsetY: 0 };
      if (ak === "specN") return { meta: get(af < 7 ? "idle2" : af < 18 ? "cast" : "idle2"), offsetX: lunge(af, 9, 4, 25, 3), offsetY: 0 };
      if (ak === "specF") return { meta: get(af < 4 ? "crouch" : af < 20 ? "tail_sweep" : "walk2"), offsetX: lunge(af, 6, 12, f.attackTotal, 5), offsetY: 0 };
      if (ak === "specD") return { meta: get(f.lazySighTimer > 32 ? "heavy" : af < 18 ? "lazy_sigh" : "idle2"), offsetX: 0, offsetY: 0 };
      if (ak === "super1") return { meta: get(af < 7 ? "crouch" : af < 28 ? "breath_cast" : "idle2"), offsetX: 2, offsetY: 0 };
      if (ak === "super3") return { meta: get(af < 10 ? "breath_cast" : af < 32 ? "cast" : "win1"), offsetX: 1, offsetY: af >= 6 && af < 26 ? -4 : 0 };
    }

    // ---- M02 CANONICAL CLAUDE OJOUSAMA V5 CHOREOGRAPHY ----
    if (f.id === "M02") {
      if (ak === "jab1") return { meta: get(af < 3 ? "walk1" : af < 10 ? "jab" : "idle2"), offsetX: lunge(af, 4, 4, 14, 3), offsetY: 0 };
      if (ak === "jab2") return { meta: get(af < 4 ? "jab" : af < 12 ? "heavy" : "walk2"), offsetX: lunge(af, 5, 5, 17, 4), offsetY: 0 };
      if (ak === "jab3" || ak === "crush") return { meta: get(af < 5 ? "crouch" : af < 16 ? "heavy" : af < 21 ? "book_cast" : "idle2"), offsetX: lunge(af, 7, 6, f.attackTotal, 4), offsetY: 0 };
      if (ak === "antiAir") return { meta: get(af < 4 ? "crouch" : af < 17 ? "launch" : "jump"), offsetX: lunge(af, 5, 7, 25, 2), offsetY: 0 };
      if (ak === "sweep") return { meta: get(af < 5 ? "crouch" : af < 16 ? "sweep" : "crouch"), offsetX: lunge(af, 7, 6, 25, 3), offsetY: 0 };
      if (ak === "airKick") return { meta: get("jump"), offsetX: 2, offsetY: 0 };
      if (ak === "airSpec") return { meta: get(af < 12 ? "book_cast" : "jump"), offsetX: 2, offsetY: 0 };
      if (ak === "specN") return { meta: get(af < 7 ? "idle2" : af < 18 ? "book_cast" : "idle2"), offsetX: lunge(af, 9, 4, 25, 3), offsetY: 0 };
      if (ak === "specF") return { meta: get(af < 4 ? "walk1" : af < 21 ? "code_slash" : "walk2"), offsetX: lunge(af, 6, 12, f.attackTotal, 5), offsetY: 0 };
      if (ak === "specD") return { meta: get(af < 20 ? "red_card" : "idle2"), offsetX: 0, offsetY: 0 };
      if (ak === "super1") return { meta: get(af < 8 ? "book_cast" : af < 26 ? "code_slash" : "win1"), offsetX: 2, offsetY: 0 };
      if (ak === "super3") return { meta: get(af < 10 ? "book_cast" : af < 34 ? "sanctuary_cast" : "win1"), offsetX: 1, offsetY: 0 };
    }

    // ---- GROUP 6 & GROUP 7 V5 ANIMATION CHOREOGRAPHY (M03..M08, incl. M06 流口水) ----
    const g67Poses: Record<
      string,
      { specN: string; specF: string; specD: string; superPose: string }
    > = {
      M03: { specN: "star_throw", specF: "flash_dash", specD: "search_hop", superPose: "ultra_cast" },
      M04: { specN: "bat_cast", specF: "axe_rush", specD: "smirk_counter", superPose: "axe_cyclone" },
      M05: { specN: "spinner_cast", specF: "whale_chomp", specD: "eat_rice", superPose: "r1_tsunami" },
      M06: { specN: "voice_cast", specF: "scarf_whip", specD: "drool_heal", superPose: "voice_super" },
      M07: { specN: "fan_throw", specF: "scale_thrust", specD: "fan_screen", superPose: "qwen_max" },
      M08: { specN: "prism_cast", specF: "flute_dash", specD: "bookmark_warp", superPose: "moon_symphony" },
    };
    const g67 = g67Poses[f.id];
    if (g67) {
      if (ak === "jab1") return { meta: get(af < 3 ? "walk1" : af < 10 ? "jab" : "idle2"), offsetX: lunge(af, 4, 4, 14, 3), offsetY: 0 };
      if (ak === "jab2") return { meta: get(af < 4 ? "jab" : af < 12 ? "rush2" : "idle2"), offsetX: lunge(af, 5, 5, 17, 3), offsetY: 0 };
      if (ak === "antiAir") return { meta: get(af < 4 ? "crouch" : af < 18 ? "uppercut" : "launch"), offsetX: lunge(af, 5, 7, 25, 2), offsetY: 0 };
      if (ak === "sweep") return { meta: get(af < 17 ? "sweep" : "crouch"), offsetX: lunge(af, 7, 6, 25, 3), offsetY: 0 };
      if (ak === "crush") return { meta: get(af < 8 ? "crouch" : af < 22 ? "heavy" : "idle2"), offsetX: lunge(af, 8, 8, 28, 4), offsetY: 0 };
      if (ak === "airKick") return { meta: get(af < 12 ? "air_kick" : "jump_fall"), offsetX: 2, offsetY: 0 };
      if (ak === "airSpec") return { meta: get(af < 12 ? g67.specN : "jump_fall"), offsetX: 2, offsetY: 0 };
      if (ak === "specN") return { meta: get(af < 6 ? "idle2" : af < 18 ? g67.specN : "idle2"), offsetX: lunge(af, 8, 4, 24, 3), offsetY: 0 };
      if (ak === "specF") return { meta: get(af < 4 ? "walk1" : af < 22 ? g67.specF : "walk2"), offsetX: lunge(af, 6, 13, f.attackTotal, 5), offsetY: 0 };
      if (ak === "specD") {
        if (f.id === "M04") return { meta: get(f.counterActive ? g67.specD : f.grokSmirkTimer > 0 ? "win2" : "idle2"), offsetX: 0, offsetY: 0 };
        if (f.id === "M06") return { meta: get(af < 22 ? "drool_heal" : "idle2"), offsetX: 0, offsetY: 0 };
        return { meta: get(af < 20 ? g67.specD : "idle2"), offsetX: f.id === "M03" || f.id === "M08" ? 2 : 0, offsetY: 0 };
      }
      if (ak === "super1") return { meta: get(af < 8 ? g67.specN : af < 26 ? g67.superPose : "win1"), offsetX: 2, offsetY: 0 };
      if (ak === "super3") return { meta: get(af < 10 ? g67.specF : af < 36 ? g67.superPose : "win1"), offsetX: 1, offsetY: 0 };
    }

    // ---- REMAINING FIGHTERS (smoothed lunge + recovery retraction) ----
    const tail = f.attackTotal - 5;
    if (ak === "jab1") return { meta: get(af < 3 ? "walk1" : af < 10 ? "jab" : "idle2"), offsetX: lunge(af, 4, 4, 14, 3), offsetY: 0 };
    if (ak === "jab2") return { meta: get(af < 4 ? "jab" : af < 12 ? "rush2" : "idle2"), offsetX: lunge(af, 5, 5, 17, 3), offsetY: 0 };
    if (ak === "antiAir") return { meta: get(af < 4 ? "crouch" : af < 18 ? "launch" : "idle2"), offsetX: lunge(af, 5, 7, 25, 2), offsetY: 0 };
    if (ak === "sweep") return { meta: get(af < 17 ? "sweep" : "crouch"), offsetX: lunge(af, 7, 6, 25, 3), offsetY: 0 };
    if (ak === "airKick") return { meta: get("jump"), offsetX: 2, offsetY: 0 };
    if (ak === "specN") return { meta: get(af < 7 ? "walk2" : af < 18 ? "jab" : "idle2"), offsetX: lunge(af, 9, 4, 25, 3), offsetY: 0 };
    if (ak === "specD") return { meta: get(f.counterActive ? "block" : "idle2"), offsetX: 0, offsetY: 0 };
    return { meta: get(af < 5 ? "walk1" : af < tail ? "heavy" : "idle2"), offsetX: lunge(af, 7, 10, f.attackTotal, 4), offsetY: 0 };
  }

  // Idle breathing rhythm
  const idleKey = Math.floor((frame + f.slot * 9) / 16) % 2 === 0 ? "idle1" : "idle2";
  return { meta: get(idleKey), offsetX: 0, offsetY: 0 };
}

/**
 * Crisp 16-bit Pixel StarBurst Hitspark (shapeRendering="crispEdges")
 */
function PixelStarBurst({
  x,
  y,
  t,
  color,
  coreColor = "#FFFFFF",
  radius = 24,
  rays = 10,
}: {
  x: number;
  y: number;
  t: number;
  color: string;
  coreColor?: string;
  radius?: number;
  rays?: number;
}) {
  if (t < 0 || t >= 1) return null;
  const ease = 1 - (1 - t) * (1 - t);
  const ringR = Math.round(4 + ease * radius * 1.1);
  return (
    <g transform={`translate(${Math.round(x)} ${Math.round(y)})`} opacity={1 - t * 0.8} shapeRendering="crispEdges">
      <circle r={ringR} fill="none" stroke={color} strokeWidth={Math.max(1, Math.round((1 - t) * 3))} />
      {t < 0.42 && <rect x={-5} y={-5} width={10} height={10} fill={coreColor} opacity={0.95} />}
      {Array.from({ length: rays }, (_, i) => {
        const ang = (i / rays) * Math.PI * 2 + 0.22;
        const inner = 3 + ease * (radius * 0.42);
        const outer = inner + (1 - t) * (i % 2 === 0 ? radius : radius * 0.56);
        return (
          <line
            key={i}
            x1={Math.round(Math.cos(ang) * inner)}
            y1={Math.round(Math.sin(ang) * inner)}
            x2={Math.round(Math.cos(ang) * outer)}
            y2={Math.round(Math.sin(ang) * outer)}
            stroke={i % 2 === 0 ? color : coreColor}
            strokeWidth={i % 2 === 0 ? 2.5 : 1.5}
          />
        );
      })}
      {Array.from({ length: 6 }, (_, k) => {
        const ang = (k / 6) * Math.PI * 2 + 0.5;
        const dist = 5 + ease * radius * 1.3;
        const sz = Math.max(2, Math.round((1 - t) * 4));
        return (
          <rect
            key={`sq-${k}`}
            x={Math.round(Math.cos(ang) * dist - sz / 2)}
            y={Math.round(Math.sin(ang) * dist - sz / 2)}
            width={sz}
            height={sz}
            fill={k % 2 === 0 ? GOLD : coreColor}
          />
        );
      })}
    </g>
  );
}

/**
 * Crisp 16-bit Pixel Dust Cloud (jump takeoff, landing, dash, knockdown floor bounce!)
 */
function PixelDustCloud({ d }: { d: DustEvent }) {
  const t = d.frame / d.maxFrames;
  if (t < 0 || t >= 1) return null;
  const count = d.big ? 11 : 7;
  return (
    <g opacity={1 - t} shapeRendering="crispEdges">
      {Array.from({ length: count }, (_, i) => {
        const dir = i - (count - 1) / 2;
        const spread = d.big ? 10 : 6;
        const px = Math.round(d.x + dir * (3 + t * spread));
        const py = Math.round(FLOOR_Y - Math.sin(t * Math.PI) * (d.big ? 14 : 7) - (i % 3) * 2.5);
        const sz = Math.max(2, Math.round((1 - t * 0.6) * (d.big ? 5.5 : 3.5)));
        return (
          <rect
            key={i}
            x={px - Math.round(sz / 2)}
            y={py - Math.round(sz / 2)}
            width={sz}
            height={sz}
            fill={i % 2 === 0 ? "#EED5B7" : "#BFA297"}
          />
        );
      })}
    </g>
  );
}

/**
 * Tight Pixel Motion Smears & Weapon Strike Trail (strictly at fist/mallet tip on ACTIVE frames — ZERO flat vector clipart!)
 */
function PixelAttackTrail({ f, spec, frame }: { f: FighterRuntime; spec: FighterSpec; frame: number }) {
  const st = fighterMachine.state(f);
  if (st !== "attack" || !f.attackKind || f.attackKind === "specN" || f.attackKind === "specD") return null;

  const ak: AttackKind = f.attackKind;
  const af = f.attackFrame;
  const md = MOVE_DATA[ak];

  // Poteto Reverse-Uppercut Blazing Sakura-Gold Trail (ONLY during active swing frames of her Heavy / Super / AntiAir!)
  if (f.id === "H02" && (ak === "super1" || ak === "super3" || ak === "antiAir" || ak === "crush")) {
    if (af < 10 || af > 24) return null;
    const t = (af - 10) / 14;
    const alpha = t < 0.6 ? 0.92 : (1 - t) / 0.4;
    const cx = f.x;
    const cy = FLOOR_Y - f.y;
    return (
      <g
        transform={f.facing === -1 ? `translate(${cx * 2} 0) scale(-1 1)` : undefined}
        opacity={alpha}
        shapeRendering="crispEdges"
      >
        {Array.from({ length: 12 }, (_, i) => {
          const ang = -0.35 + (i / 11) * 1.65;
          const rad = 42 + (i % 2) * 3;
          const sx = Math.round(cx + Math.cos(ang) * rad);
          const sy = Math.round(cy - 54 - Math.sin(ang) * rad);
          const sz = i > 4 ? 7 : 5;
          return (
            <React.Fragment key={i}>
              <rect x={sx - sz} y={sy - sz} width={sz * 2} height={sz * 2} fill="#FF6B9D" />
              <rect x={sx - Math.round(sz * 0.6)} y={sy - Math.round(sz * 0.6)} width={sz} height={sz} fill={GOLD} />
            </React.Fragment>
          );
        })}
      </g>
    );
  }

  // H07 Lisa Su 3D V-Cache crimson-gold laser streaks during [→U] blitz
  if (f.id === "H07" && ak === "specF" && af >= 4 && af <= 22) {
    const dir = f.facing;
    return (
      <g shapeRendering="crispEdges" opacity={0.9}>
        {[0, 1, 2].map((i) => {
          const lx = Math.round(f.x - dir * (6 + i * 10));
          const len = 34 + i * 10;
          const ly = Math.round(FLOOR_Y - f.y - 42 - i * 13);
          return (
            <rect
              key={i}
              x={dir === 1 ? lx - len : lx}
              y={ly}
              width={len}
              height={i === 1 ? 4 : 3}
              fill={i === 1 ? GOLD : "#FF4E60"}
            />
          );
        })}
      </g>
    );
  }

  // H08 Elon Musk blazing chainsaw sparks + Boring blowtorch embers during [→U]
  if (f.id === "H08" && ak === "specF" && af >= 4 && af <= 22) {
    const dir = f.facing;
    const tipX = Math.round(f.x + dir * 42);
    const tipY = Math.round(FLOOR_Y - f.y - 48 + (af % 2) * 3);
    return (
      <g shapeRendering="crispEdges">
        <polygon
          points={`${tipX},${tipY - 5} ${tipX + dir * (16 + (frame % 3) * 4)},${tipY} ${tipX},${tipY + 5}`}
          fill="#FF5C80"
          opacity={0.88}
        />
        <polygon
          points={`${tipX},${tipY - 3} ${tipX + dir * 10},${tipY} ${tipX},${tipY + 3}`}
          fill={GOLD}
        />
        {Array.from({ length: 5 }, (_, k) => {
          const sx = tipX + dir * (4 + ((k * 7 + frame * 4) % 18));
          const sy = tipY + ((k - 2) * 6 + ((frame + k) % 4));
          return <rect key={k} x={sx} y={sy} width={3} height={3} fill={k % 2 === 0 ? "#FFF0A8" : "#FF5722"} />;
        })}
      </g>
    );
  }

  // M01 Dragon Tail Sweep lavender-white crescent trail during [→U]
  if (f.id === "M01" && ak === "specF" && af >= 4 && af <= 21) {
    const dir = f.facing;
    return (
      <g shapeRendering="crispEdges" opacity={0.88}>
        {[0, 1, 2].map((i) => {
          const lx = Math.round(f.x - dir * (4 + i * 9));
          const len = 30 + i * 10;
          const ly = Math.round(FLOOR_Y - f.y - 12 - i * 8);
          return (
            <rect
              key={i}
              x={dir === 1 ? lx : lx - len}
              y={ly}
              width={len}
              height={i === 1 ? 4 : 3}
              fill={i === 0 ? "#FFFFFF" : "#C4B5FD"}
            />
          );
        })}
      </g>
    );
  }

  // M02 Claude Code golden-orange quill slash streaks during [→U]
  if (f.id === "M02" && ak === "specF" && af >= 4 && af <= 22) {
    const dir = f.facing;
    return (
      <g shapeRendering="crispEdges" opacity={0.9}>
        {[0, 1, 2].map((i) => {
          const lx = Math.round(f.x - dir * (6 + i * 10));
          const len = 32 + i * 10;
          const ly = Math.round(FLOOR_Y - f.y - 40 - i * 13);
          return (
            <rect
              key={i}
              x={dir === 1 ? lx - len : lx}
              y={ly}
              width={len}
              height={i === 1 ? 4 : 3}
              fill={i === 1 ? GOLD : "#F97316"}
            />
          );
        })}
      </g>
    );
  }

  if (f.id === "M06" && (ak === "specF" || ak === "super1" || ak === "super3") && af >= 4 && af <= 24) {
    const x1 = Math.round(f.x + f.facing * 24);
    const y1 = Math.round(FLOOR_Y - f.y - 62);
    const x2 = Math.round(x1 + f.facing * (44 + ((af * 7) % 28)));
    return (
      <g shapeRendering="crispEdges">
        <line x1={x1} y1={y1} x2={x2} y2={y1 - 8} stroke="#EF4444" strokeWidth={5} strokeLinecap="square" />
        <line x1={x1} y1={y1} x2={x2} y2={y1 - 8} stroke="#FCA5A5" strokeWidth={2} strokeLinecap="square" />
        <rect x={x2 - 4} y={y1 - 12} width={8} height={8} fill="#FFFFFF" opacity={0.88} />
      </g>
    );
  }

  if ((f.id === "M04" || f.id === "M07" || f.id === "M08") && (ak === "specF" || ak === "super1") && af >= 4 && af <= 22) {
    const dir = f.facing;
    const x0 = Math.round(f.x + dir * 24);
    const y0 = Math.round(FLOOR_Y - f.y - 64);
    const c1 = f.id === "M04" ? "#FACC15" : f.id === "M07" ? "#A78BFA" : "#38BDF8";
    const c2 = f.id === "M04" ? "#FF1E56" : f.id === "M07" ? "#38BDF8" : "#F0F9FF";
    return (
      <g shapeRendering="crispEdges">
        {[0, 1, 2].map((i) => {
          const len = 24 + ((i * 11 + frame * 3) % 22);
          return (
            <rect
              key={i}
              x={dir === 1 ? x0 + i * 8 : x0 - len - i * 8}
              y={y0 + (i - 1) * 9}
              width={len}
              height={i === 1 ? 4 : 3}
              fill={i === 1 ? c1 : c2}
              opacity={0.9}
            />
          );
        })}
      </g>
    );
  }

  // Only show punch/kick pixel motion bars during real ACTIVE frames (`md.startup .. md.startup + md.active`)
  const isAct = md.multiHits
    ? af >= md.multiHits[0] && af <= md.multiHits[md.multiHits.length - 1] + 2
    : af >= md.startup && af < md.startup + md.active;
  if (!isAct) return null;

  const hb = getActiveHitbox(f);
  if (!hb) return null;

  const tipX = f.facing === 1 ? hb.x + hb.w - 14 : hb.x + 14;
  const tipY = FLOOR_Y - (hb.y + hb.h * 0.52);
  const col = ak === "crush" ? "#FF4769" : spec.accent;

  return (
    <g shapeRendering="crispEdges">
      {Array.from({ length: 5 }, (_, k) => {
        const len = 10 + ((k * 7 + frame * 3) % 14);
        const bx = f.facing === 1 ? tipX - len - k * 3 : tipX + k * 3;
        const by = Math.round(tipY + (k - 2) * 5);
        return (
          <rect
            key={k}
            x={Math.round(bx)}
            y={by}
            width={len}
            height={k === 2 ? 3 : 2}
            fill={k % 2 === 0 ? "#FFFFFF" : col}
            opacity={0.86}
          />
        );
      })}
    </g>
  );
}

/**
 * Authentic 16-bit Pixel Projectile Renderer (uses VFX_SPRITES + 3 square pixel trail particles)
 */
function PixelProjectile({ p, frame }: { p: ProjectileEntity; frame: number }) {
  if (p.isTrap) {
    const trapMeta =
      p.kind === "qwen_hex" ? VFX_SPRITES.prop_qwen_hex ?? VFX_SPRITES.proj_seal_trap : VFX_SPRITES.proj_seal_trap;
    const pulse = 1 + Math.sin(frame * 0.25) * 0.06;
    return (
      <Img
        src={trapMeta.src}
        style={{
          position: "absolute",
          left: Math.round((p.x - trapMeta.w / 2) * S),
          top: Math.round((FLOOR_Y - (p.kind === "qwen_hex" ? 18 : 10)) * S),
          width: Math.round(trapMeta.w * S * pulse),
          height: Math.round(trapMeta.h * S * pulse),
          imageRendering: "pixelated",
          filter: `drop-shadow(0 0 8px ${p.color})`,
          pointerEvents: "none",
        }}
      />
    );
  }

  if (p.kind === "giant_whale_jaw") {
    const meta = VFX_SPRITES.prop_giant_whale_jaw ?? VFX_SPRITES.proj_whale;
    const dir = p.vx >= 0 ? 1 : -1;
    const bob = Math.sin(frame * 0.35 + p.uid) * 3;
    const layers = [
      { idx: 2, scale: 0.89, opacity: 0.24, dx: -dir * 36, dy: 4 },
      { idx: 1, scale: 0.95, opacity: 0.48, dx: -dir * 18, dy: 2 },
      { idx: 0, scale: 1.0, opacity: 0.9, dx: 0, dy: 0 },
    ];
    return (
      <>
        {[0, 1, 2, 3, 4].map((step) => {
          const sx = Math.round((p.x - dir * (28 + step * 13)) * S);
          const sy = Math.round((FLOOR_Y - p.y + (((step * 7 + frame) % 5) - 2) * 5) * S);
          const sz = Math.max(6, (5 - step) * 3 + 3);
          const col = step === 0 ? "#E0F2FE" : step % 2 === 1 ? "#38BDF8" : "#60A5FA";
          return (
            <div
              key={`spray-${step}`}
              style={{
                position: "absolute",
                left: sx - sz / 2,
                top: sy - sz / 2,
                width: sz,
                height: sz,
                backgroundColor: col,
                border: "2px solid #160E20",
                opacity: 0.88 - step * 0.14,
                pointerEvents: "none",
              }}
            />
          );
        })}
        {layers.map((l) => (
          <Img
            key={`phantom-${l.idx}`}
            src={meta.src}
            style={{
              position: "absolute",
              left: Math.round((p.x + l.dx - (meta.w * l.scale) / 2) * S),
              top: Math.round((FLOOR_Y - p.y - (meta.h * l.scale) * 0.56 + bob + l.dy) * S),
              width: Math.round(meta.w * l.scale * S),
              height: Math.round(meta.h * l.scale * S),
              opacity: l.opacity,
              imageRendering: "pixelated",
              transform: dir === -1 ? "scaleX(-1)" : "none",
              filter:
                l.idx === 0
                  ? "drop-shadow(0 0 10px #38BDF8)"
                  : "drop-shadow(0 0 8px #2563EB)",
              pointerEvents: "none",
            }}
          />
        ))}
      </>
    );
  }

  const key = PROJ_SPRITE_KEY[p.kind] ?? "proj_slash";
  const meta = VFX_SPRITES[key] ?? VFX_SPRITES.proj_slash;
  const dir = p.vx >= 0 ? 1 : -1;
  const spins = SPINNING_PROJS.has(p.kind);
  const isGrokBot = GROKBOT_PROJS.has(p.kind);
  const isCybertruck = p.kind === "cybertruck";
  const isDrop =
    p.kind === "mi300x_chip" ||
    p.kind === "starship" ||
    p.kind === "mit_monolith" ||
    p.kind === "blackwell_nuke" ||
    p.kind === "dragon_pillar" ||
    p.kind === "giant_tome" ||
    p.kind === "blood_moon";
  const keepUpright = isGrokBot || isDrop || isCybertruck;
  const rot = spins
    ? ((frame * 20 * dir) % 360)
    : isGrokBot
    ? Math.round(Math.sin(frame * 0.35 + p.uid) * 9)
    : p.kind === "sink"
    ? Math.sin(frame * 0.35) * 14 * dir
    : 0;

  return (
    <>
      {isCybertruck ? (
        [0, 1, 2, 3].map((step) => {
          const tx = Math.round((p.x - dir * (28 + step * 14)) * S);
          const ty = Math.round((FLOOR_Y - 8 - (step % 2) * 6) * S);
          return (
            <div
              key={step}
              style={{
                position: "absolute",
                left: tx - 18,
                top: ty,
                width: 36 - step * 5,
                height: 6,
                backgroundColor: step % 2 === 0 ? "#38E0FF" : "#FF8844",
                border: "1px solid #160E20",
                opacity: 0.85 - step * 0.16,
                pointerEvents: "none",
              }}
            />
          );
        })
      ) : isDrop ? (
        [0, 1, 2].map((step) => {
          const tx = Math.round((p.x + (step - 1) * 10) * S);
          const ty = Math.round((FLOOR_Y - p.y - meta.h / 2 - 14 - step * 10) * S);
          return (
            <div
              key={step}
              style={{
                position: "absolute",
                left: tx - 3,
                top: ty,
                width: 6,
                height: 24,
                backgroundColor: step === 1 ? "#FFFFFF" : p.color,
                opacity: 0.82 - step * 0.18,
                pointerEvents: "none",
              }}
            />
          );
        })
      ) : (
        [1, 2, 3].map((step) => {
          const tx = Math.round((p.x - dir * step * 11) * S);
          const ty = Math.round((FLOOR_Y - p.y + ((step + frame) % 3 - 1) * 4) * S);
          const sz = (4 - step) * 4;
          return (
            <div
              key={step}
              style={{
                position: "absolute",
                left: tx - sz / 2,
                top: ty - sz / 2,
                width: sz,
                height: sz,
                backgroundColor: step === 1 ? "#FFFFFF" : p.color,
                border: "2px solid #160E20",
                opacity: 0.78 - step * 0.18,
                pointerEvents: "none",
              }}
            />
          );
        })
      )}
      <Img
        src={meta.src}
        style={{
          position: "absolute",
          left: Math.round((p.x - meta.w / 2) * S),
          top: Math.round((FLOOR_Y - p.y - meta.h / 2) * S),
          width: meta.w * S,
          height: meta.h * S,
          imageRendering: "pixelated",
          transform: `${!spins && !isGrokBot && !isDrop && dir === -1 ? "scaleX(-1) " : ""}rotate(${rot}deg)`,
          filter: isGrokBot || isCybertruck || isDrop
            ? `drop-shadow(0 0 6px ${p.color})`
            : "drop-shadow(0 3px 0 rgba(10,12,24,0.65))",
          pointerEvents: "none",
        }}
      />
    </>
  );
}

/**
 * Restrained Tactical Callout Badge — ONLY appears for genuine high-value fighting-game events!
 * (NO normal [U] skill spam, NEVER overwrites Combo Counter)
 */
function resolveTacticalRibbon(
  f: FighterRuntime,
  spec: FighterSpec,
  lang: Locale
): { headline: string; sub: string; badgeColor: string; scale: number; alpha: number } | null {
  const st = fighterMachine.state(f);
  if (st === "dizzy429") {
    return {
      headline: "429 BREAK !!",
      sub: UI_TEXT[lang].ribbon429Sub,
      badgeColor: "#FF3B5C",
      scale: 1.04,
      alpha: 1,
    };
  }
  if (f.calloutTimer > 0 && f.lastCallout) {
    const age = Math.max(0, 38 - f.calloutTimer);
    const sc = age < 5 ? 1.24 - (age / 5) * 0.24 : 1.0;
    const al = f.calloutTimer < 8 ? f.calloutTimer / 8 : 1;
    const isGold =
      f.lastCallout.includes("DEFEND") ||
      f.lastCallout.includes("COUNTER") ||
      f.lastCallout.includes("ARMOR") ||
      f.lastCallout.includes("CLEAR") ||
      f.lastCallout.includes("VERIFIED") ||
      f.lastCallout.includes("MERGE") ||
      f.lastCallout.includes("RESET") ||
      f.lastCallout.includes("SPACIUM") ||
      f.lastCallout.includes("STAFF") ||
      f.lastCallout.includes("APOLOGIZE") ||
      f.lastCallout.includes("GUARDRAIL") ||
      f.lastCallout.includes("WUFENG") ||
      f.lastCallout.includes("BUY MORE") ||
      f.lastCallout.includes("OPEN SOURCE") ||
      f.lastCallout.includes("OVEN") ||
      f.lastCallout.includes("CUDA") ||
      f.lastCallout.includes("CLIP") ||
      f.lastCallout.includes("REASONING") ||
      f.lastCallout.includes("DRAGON") ||
      f.lastCallout.includes("OPUS") ||
      f.lastCallout.includes("SANCTUARY") ||
      f.lastCallout.includes("TAKEDOWN") ||
      f.lastCallout.includes("DROOL") ||
      f.lastCallout.includes("吸溜") ||
      f.lastCallout.includes("ULTRA") ||
      f.lastCallout.includes("DUALITY") ||
      f.lastCallout.includes("SPICY") ||
      f.lastCallout.includes("QWEN") ||
      f.lastCallout.includes("SYMPHONY") ||
      f.lastCallout.includes("BOOKMARK");
    const isDanger =
      f.lastCallout.includes("CONFLICT") ||
      f.lastCallout.includes("429") ||
      f.lastCallout.includes("BANNED") ||
      f.lastCallout.includes("DISABLED") ||
      f.lastCallout.includes("FIRED") ||
      f.lastCallout.includes("ASL-4") ||
      f.lastCallout.includes("SERVER BUSY") ||
      f.lastCallout.includes("CRUSH") ||
      f.lastCallout.includes("MOORE") ||
      f.lastCallout.includes("$5.5M") ||
      f.lastCallout.includes("RED CARD") ||
      f.lastCallout.includes("OCTAGON") ||
      f.lastCallout.includes("BLOOD MOON") ||
      f.lastCallout.includes("TSUNAMI") ||
      f.lastCallout.includes("SUSPENDED") ||
      f.lastCallout.includes("REGION BLOCKED") ||
      f.lastCallout.includes("PULL THE PLUG") ||
      f.lastCallout.includes("403 GEO-BLOCK") ||
      f.lastCallout.includes("STRIKE") ||
      f.lastCallout.includes("NO MORE APOLOGIES");
    return {
      headline: translateCallout(f.lastCallout, lang),
      sub: FIGHTER_TEXT[f.id][lang].name,
      badgeColor: isDanger ? "#FF4E68" : isGold ? GOLD : spec.accent,
      scale: sc,
      alpha: al,
    };
  }
  return null;
}

/**
 * Per-Fighter Signature Resource Gauge rendered cleanly underneath P1/P2 Guard Shield!
 */
function FighterTraitHud({ f, align, frame, lang }: { f: FighterRuntime; align: "left" | "right"; frame: number; lang: Locale }) {
  const isRight = align === "right";
  const tags = UI_TEXT[lang].statusTags;
  if (f.id === "H01") {
    const locked = f.traitLockTimer > 0;
    const pct = Math.max(0, Math.min(100, (f.traitValue / 300) * 100));
    const hasWt = Boolean(f.worktree);
    return (
      <div
        style={{
          display: "flex",
          flexDirection: isRight ? "row-reverse" : "row",
          justifyContent: "flex-start",
          alignItems: "center",
          gap: 8,
          marginTop: 5,
        }}
      >
        <span
          style={{
            fontFamily: FONT_MONO,
            fontWeight: 900,
            fontSize: 11,
            color: locked ? "#FF5268" : "#52FFD8",
            textShadow: "0 2px 0 #060814",
            letterSpacing: 1,
          }}
        >
          {locked ? tags.quotaWarn : tags.quota}
        </span>
        <div
          style={{
            display: "flex",
            flexDirection: isRight ? "row-reverse" : "row",
            gap: 4,
            width: 196,
          }}
        >
          {[0, 1, 2].map((seg) => {
            const segPct = Math.max(0, Math.min(100, f.traitValue - seg * 100));
            return (
              <div
                key={seg}
                style={{
                  flex: 1,
                  height: 10,
                  backgroundColor: "#0D1528",
                  border: `2px solid ${locked ? "#FF4E68" : segPct >= 100 ? "#52FFD8" : "#2D5E6A"}`,
                  position: "relative",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    [isRight ? "right" : "left"]: 0,
                    top: 0,
                    bottom: 0,
                    width: `${segPct}%`,
                    backgroundColor: locked ? "#FF4E68" : "#36F2D1",
                  }}
                />
              </div>
            );
          })}
        </div>
        <span
          style={{
            padding: "1px 6px",
            backgroundColor: hasWt ? "#12382C" : "#111830",
            border: `2px solid ${hasWt ? "#52FFD8" : pct >= 33 ? "#36F2D1" : "#3A4B6E"}`,
            fontFamily: FONT_MONO,
            fontWeight: 900,
            fontSize: 10,
            color: hasWt ? "#8EFFD4" : "#A6E8FF",
          }}
        >
          {hasWt ? tags.wtLive : tags.worktree}
        </span>
      </div>
    );
  }

  if (f.id === "H02") {
    const botSprites = ["prop_grokbot_cyan", "prop_grokbot_egg", "prop_grokbot_pink", "prop_grokbot_mint"] as const;
    const inkMeta = VFX_SPRITES.prop_grokbot_ink;
    const count = Math.max(0, Math.min(4, Math.floor(f.traitValue)));
    return (
      <div
        style={{
          display: "flex",
          flexDirection: isRight ? "row-reverse" : "row",
          justifyContent: "flex-start",
          alignItems: "center",
          gap: 7,
          marginTop: 4,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
          {inkMeta && (
            <Img
              src={inkMeta.src}
              style={{
                width: 20,
                height: 20,
                imageRendering: "pixelated",
                filter: "drop-shadow(0 0 4px rgba(216,228,255,0.5))",
              }}
            />
          )}
          <span
            style={{
              fontFamily: FONT_MONO,
              fontWeight: 900,
              fontSize: 11,
              color: "#FFE082",
              textShadow: "0 2px 0 #060814",
              letterSpacing: 1,
            }}
          >
            GROKBOT.app
          </span>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: isRight ? "row-reverse" : "row",
            gap: 5,
            padding: "2px 6px",
            backgroundColor: "#11162B",
            border: "2px solid #4A5A88",
            boxShadow: "0 2px 0 #060814",
          }}
        >
          {botSprites.map((key, idx) => {
            const active = idx < count;
            const bm = VFX_SPRITES[key];
            return (
              <div
                key={key}
                style={{
                  width: 22,
                  height: 22,
                  backgroundColor: active ? "#1B2340" : "#0A0E1C",
                  border: `1px solid ${active ? "#FFE082" : "#283254"}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {bm && (
                  <Img
                    src={bm.src}
                    style={{
                      width: 18,
                      height: 18,
                      imageRendering: "pixelated",
                      opacity: active ? 1 : 0.22,
                      filter: "none",
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>
        <span
          style={{
            fontFamily: FONT_MONO,
            fontWeight: 900,
            fontSize: 11,
            color: count > 0 ? "#86FFBB" : "#8094B8",
          }}
        >
          {`${count}/4 ${tags.readySuffix}`}
        </span>
      </div>
    );
  }

  if (f.id === "H03") {
    if (f.ultramanTimer > 0) {
      const pct = Math.max(0, Math.min(100, (f.ultramanTimer / 720) * 100));
      const blinkWarn = f.ultramanTimer <= 120 && frame % 8 < 4;
      return (
        <div
          style={{
            display: "flex",
            flexDirection: isRight ? "row-reverse" : "row",
            justifyContent: "flex-start",
            alignItems: "center",
            gap: 8,
            marginTop: 5,
          }}
        >
          <span
            style={{
              fontFamily: FONT_MONO,
              fontWeight: 900,
              fontSize: 11,
              color: blinkWarn ? "#FF3B5C" : "#36F2D1",
              textShadow: "0 2px 0 #060814",
              letterSpacing: 1,
            }}
          >
            {blinkWarn ? tags.timerLow : tags.ultraman}
          </span>
          <div
            style={{
              width: 196,
              height: 11,
              backgroundColor: "#0D1528",
              border: `2px solid ${blinkWarn ? "#FF3B5C" : "#52FFD8"}`,
              position: "relative",
            }}
          >
            <div
              style={{
                position: "absolute",
                [isRight ? "right" : "left"]: 0,
                top: 0,
                bottom: 0,
                width: `${pct}%`,
                backgroundColor: blinkWarn ? "#FF3B5C" : "#36F2D1",
              }}
            />
          </div>
          <span
            style={{
              padding: "1px 6px",
              backgroundColor: blinkWarn ? "#3D0E1B" : "#102836",
              border: `2px solid ${blinkWarn ? "#FF4E68" : "#52FFD8"}`,
              fontFamily: FONT_MONO,
              fontWeight: 900,
              fontSize: 10,
              color: blinkWarn ? "#FF9CAE" : "#B4FFF2",
            }}
          >
            {`${(f.ultramanTimer / 60).toFixed(1)}s`}
          </span>
        </div>
      );
    }

    const berryMeta = VFX_SPRITES.prop_strawberry;
    const stacks = Math.floor(f.traitValue / 100);
    return (
      <div
        style={{
          display: "flex",
          flexDirection: isRight ? "row-reverse" : "row",
          justifyContent: "flex-start",
          alignItems: "center",
          gap: 7,
          marginTop: 5,
        }}
      >
        {berryMeta && (
          <Img src={berryMeta.src} style={{ width: 18, height: 18, imageRendering: "pixelated" }} />
        )}
        <span
          style={{
            fontFamily: FONT_MONO,
            fontWeight: 900,
            fontSize: 11,
            color: stacks >= 2 ? "#FF758F" : "#78F0C4",
            textShadow: "0 2px 0 #060814",
            letterSpacing: 1,
          }}
        >
          {tags.strawberry}
        </span>
        <div
          style={{
            display: "flex",
            flexDirection: isRight ? "row-reverse" : "row",
            gap: 4,
            width: 176,
          }}
        >
          {[0, 1, 2].map((seg) => {
            const segPct = Math.max(0, Math.min(100, f.traitValue - seg * 100));
            return (
              <div
                key={seg}
                style={{
                  flex: 1,
                  height: 10,
                  backgroundColor: "#141426",
                  border: `2px solid ${segPct >= 100 ? "#FF5C7A" : "#365B5E"}`,
                  position: "relative",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    [isRight ? "right" : "left"]: 0,
                    top: 0,
                    bottom: 0,
                    width: `${segPct}%`,
                    backgroundColor: segPct >= 100 ? "#FF4769" : "#40E8B2",
                  }}
                />
              </div>
            );
          })}
        </div>
        <span
          style={{
            padding: "1px 6px",
            backgroundColor: stacks >= 2 ? "#361224" : "#111830",
            border: `2px solid ${stacks >= 2 ? "#FF4769" : stacks >= 1 ? "#40E8B2" : "#3A4B6E"}`,
            fontFamily: FONT_MONO,
            fontWeight: 900,
            fontSize: 10,
            color: stacks >= 2 ? "#FFA6B8" : "#9EFFDE",
          }}
        >
          {stacks >= 2 ? tags.meltingGpus : `LV.${stacks}`}
        </span>
      </div>
    );
  }

  if (f.id === "H04") {
    const pct = Math.max(0, Math.min(100, Math.round(f.traitValue)));
    const isCritical = pct >= 90;
    const sparkMeta = VFX_SPRITES.prop_claude_spark;
    return (
      <div
        style={{
          display: "flex",
          flexDirection: isRight ? "row-reverse" : "row",
          justifyContent: "flex-start",
          alignItems: "center",
          gap: 7,
          marginTop: 5,
        }}
      >
        {sparkMeta && (
          <Img src={sparkMeta.src} style={{ width: 18, height: 18, imageRendering: "pixelated" }} />
        )}
        <span
          style={{
            fontFamily: FONT_MONO,
            fontWeight: 900,
            fontSize: 11,
            color: isCritical ? "#FF5268" : "#F5A87E",
            textShadow: "0 2px 0 #060814",
            letterSpacing: 1,
          }}
        >
          P(doom)
        </span>
        <div
          style={{
            width: 186,
            height: 11,
            backgroundColor: "#14101C",
            border: `2px solid ${isCritical ? "#FF3B5C" : "#D97757"}`,
            position: "relative",
          }}
        >
          <div
            style={{
              position: "absolute",
              [isRight ? "right" : "left"]: 0,
              top: 0,
              bottom: 0,
              width: `${pct}%`,
              background: isCritical
                ? "linear-gradient(90deg, #FF3B5C 0%, #FFA258 100%)"
                : "linear-gradient(90deg, #D97757 0%, #F5B864 100%)",
            }}
          />
        </div>
        <span
          style={{
            padding: "1px 6px",
            backgroundColor: isCritical ? "#3A1018" : "#221614",
            border: `2px solid ${isCritical ? "#FF3B5C" : "#E8825A"}`,
            fontFamily: FONT_MONO,
            fontWeight: 900,
            fontSize: 10,
            color: isCritical ? "#FFB2BE" : "#FFE0C2",
          }}
        >
          {isCritical ? `ASL-4 ${pct}%` : `${pct}%`}
        </span>
      </div>
    );
  }

  if (f.id === "H04D") {
    const strikes = Math.max(0, Math.min(3, Math.floor(f.traitValue)));
    const isPrimed = strikes >= 3;
    const banMeta = VFX_SPRITES.prop_ban_seal;
    const pulse = isPrimed && frame % 12 < 6;
    return (
      <div
        style={{
          display: "flex",
          flexDirection: isRight ? "row-reverse" : "row",
          justifyContent: "flex-start",
          alignItems: "center",
          gap: 7,
          marginTop: 5,
        }}
      >
        {banMeta && (
          <Img src={banMeta.src} style={{ width: 18, height: 18, imageRendering: "pixelated" }} />
        )}
        <span
          style={{
            fontFamily: FONT_MONO,
            fontWeight: 900,
            fontSize: 11,
            color: isPrimed ? "#FF6B8A" : "#FF3B66",
            textShadow: "0 2px 0 #060814",
            letterSpacing: 1,
          }}
        >
          STRIKE
        </span>
        <div style={{ display: "flex", gap: 5 }}>
          {[0, 1, 2].map((idx) => {
            const filled = strikes > idx;
            return (
              <div
                key={idx}
                style={{
                  width: 56,
                  height: 11,
                  backgroundColor: filled ? (pulse ? "#FF6B8A" : "#FF2A55") : "#160B14",
                  border: `2px solid ${filled ? "#FFD6E0" : "#7A1634"}`,
                  boxShadow: filled ? "0 0 8px rgba(255,42,85,0.65)" : "none",
                }}
              />
            );
          })}
        </div>
        <span
          style={{
            padding: "1px 6px",
            backgroundColor: isPrimed ? "#4A0B1E" : "#1E0C16",
            border: `2px solid ${isPrimed ? "#FF6B8A" : "#B81D46"}`,
            fontFamily: FONT_MONO,
            fontWeight: 900,
            fontSize: 10,
            color: isPrimed ? "#FFD6E0" : "#FF8FA8",
          }}
        >
          {isPrimed ? "3/3 BAN!" : `${strikes}/3`}
        </span>
      </div>
    );
  }

  if (f.id === "H05") {
    if (f.wufengTimer > 0) {
      const maxWF = 720;
      const pct = Math.max(0, Math.min(100, (f.wufengTimer / maxWF) * 100));
      const blinkWarn = f.wufengTimer <= 120 && frame % 8 < 4;
      return (
        <div
          style={{
            display: "flex",
            flexDirection: isRight ? "row-reverse" : "row",
            justifyContent: "flex-start",
            alignItems: "center",
            gap: 8,
            marginTop: 5,
          }}
        >
          <span
            style={{
              fontFamily: FONT_MONO,
              fontWeight: 900,
              fontSize: 11,
              color: blinkWarn ? "#FF4E68" : "#FACC15",
              textShadow: "0 2px 0 #060814",
              letterSpacing: 1,
            }}
          >
            {blinkWarn ? tags.wufengLow : tags.wufengSigma}
          </span>
          <div
            style={{
              width: 196,
              height: 11,
              backgroundColor: "#0D1528",
              border: `2px solid ${blinkWarn ? "#FF3B5C" : "#FACC15"}`,
              position: "relative",
            }}
          >
            <div
              style={{
                position: "absolute",
                [isRight ? "right" : "left"]: 0,
                top: 0,
                bottom: 0,
                width: `${pct}%`,
                background: "linear-gradient(90deg, #38BDF8 0%, #FACC15 100%)",
              }}
            />
          </div>
          <span
            style={{
              padding: "1px 6px",
              backgroundColor: "#142238",
              border: `2px solid ${blinkWarn ? "#FF4E68" : "#38BDF8"}`,
              fontFamily: FONT_MONO,
              fontWeight: 900,
              fontSize: 10,
              color: "#E0F2FE",
            }}
          >
            {`${(f.wufengTimer / 60).toFixed(1)}s`}
          </span>
        </div>
      );
    }

    const whaleMeta = VFX_SPRITES.proj_whale;
    const rheo = Math.round(f.traitValue);
    const tierLbl = rheo >= 240 ? tags.liangReady : rheo >= 100 ? "CoT x2" : tags.liangBase;
    return (
      <div
        style={{
          display: "flex",
          flexDirection: isRight ? "row-reverse" : "row",
          justifyContent: "flex-start",
          alignItems: "center",
          gap: 7,
          marginTop: 5,
        }}
      >
        {whaleMeta && <Img src={whaleMeta.src} style={{ width: 22, height: 14, imageRendering: "pixelated" }} />}
        <span
          style={{
            fontFamily: FONT_MONO,
            fontWeight: 900,
            fontSize: 11,
            color: rheo >= 240 ? "#FACC15" : "#38BDF8",
            textShadow: "0 2px 0 #060814",
            letterSpacing: 1,
          }}
        >
          {"<think>"}
        </span>
        <div
          style={{
            display: "flex",
            flexDirection: isRight ? "row-reverse" : "row",
            gap: 4,
            width: 176,
          }}
        >
          {[0, 1, 2].map((seg) => {
            const segPct = Math.max(0, Math.min(100, f.traitValue - seg * 100));
            return (
              <div
                key={seg}
                style={{
                  flex: 1,
                  height: 10,
                  backgroundColor: "#0E172A",
                  border: `2px solid ${segPct >= 100 ? "#FACC15" : "#38BDF8"}`,
                  position: "relative",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    [isRight ? "right" : "left"]: 0,
                    top: 0,
                    bottom: 0,
                    width: `${segPct}%`,
                    backgroundColor: segPct >= 100 ? "#38BDF8" : "#0284C7",
                  }}
                />
              </div>
            );
          })}
        </div>
        <span
          style={{
            padding: "1px 6px",
            backgroundColor: rheo >= 240 ? "#242A12" : "#0F1D32",
            border: `2px solid ${rheo >= 240 ? "#FACC15" : "#38BDF8"}`,
            fontFamily: FONT_MONO,
            fontWeight: 900,
            fontSize: 10,
            color: rheo >= 240 ? "#FEF08A" : "#BAE6FD",
          }}
        >
          {tierLbl}
        </span>
      </div>
    );
  }

  if (f.id === "H06") {
    const gpuMeta = VFX_SPRITES.proj_gpu_chip;
    const stacks = f.traitValue >= 200 ? 3 : f.traitValue >= 100 ? 2 : 1;
    const badge = stacks === 3 ? "SUPER x3" : stacks === 2 ? "Ti x2" : "RTX x1";
    return (
      <div
        style={{
          display: "flex",
          flexDirection: isRight ? "row-reverse" : "row",
          justifyContent: "flex-start",
          alignItems: "center",
          gap: 7,
          marginTop: 5,
        }}
      >
        {gpuMeta && <Img src={gpuMeta.src} style={{ width: 18, height: 18, imageRendering: "pixelated" }} />}
        <span
          style={{
            fontFamily: FONT_MONO,
            fontWeight: 900,
            fontSize: 11,
            color: f.cudaMoatTimer > 0 ? "#FACC15" : "#A3E635",
            textShadow: "0 2px 0 #060814",
            letterSpacing: 1,
          }}
        >
          {f.cudaMoatTimer > 0 ? `MOAT ${(f.cudaMoatTimer / 60).toFixed(1)}s` : "CUDA MOAT"}
        </span>
        <div
          style={{
            display: "flex",
            flexDirection: isRight ? "row-reverse" : "row",
            gap: 4,
            width: 176,
          }}
        >
          {[0, 1, 2].map((seg) => {
            const segPct = Math.max(0, Math.min(100, f.traitValue - seg * 100));
            return (
              <div
                key={seg}
                style={{
                  flex: 1,
                  height: 10,
                  backgroundColor: "#101A14",
                  border: `2px solid ${segPct >= 100 ? "#FACC15" : "#76B900"}`,
                  position: "relative",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    [isRight ? "right" : "left"]: 0,
                    top: 0,
                    bottom: 0,
                    width: `${segPct}%`,
                    backgroundColor: segPct >= 100 ? "#A3E635" : "#76B900",
                  }}
                />
              </div>
            );
          })}
        </div>
        <span
          style={{
            padding: "1px 6px",
            backgroundColor: stacks === 3 ? "#222E10" : "#122014",
            border: `2px solid ${stacks === 3 ? "#FACC15" : "#76B900"}`,
            fontFamily: FONT_MONO,
            fontWeight: 900,
            fontSize: 10,
            color: stacks === 3 ? "#FEF08A" : "#D9F99D",
          }}
        >
          {badge}
        </span>
      </div>
    );
  }

  if (f.id === "H07") {
    const waferMeta = VFX_SPRITES.proj_amd_wafer;
    const isOverclock = f.amdYesTimer > 0;
    const cores = Math.round(f.traitValue);
    const badge = isOverclock ? "AMD YES!" : cores >= 150 ? "16-CORE" : "8-CORE";
    return (
      <div
        style={{
          display: "flex",
          flexDirection: isRight ? "row-reverse" : "row",
          justifyContent: "flex-start",
          alignItems: "center",
          gap: 7,
          marginTop: 5,
        }}
      >
        {waferMeta && <Img src={waferMeta.src} style={{ width: 18, height: 18, imageRendering: "pixelated" }} />}
        <span
          style={{
            fontFamily: FONT_MONO,
            fontWeight: 900,
            fontSize: 11,
            color: isOverclock ? "#FACC15" : "#FF6B7B",
            textShadow: "0 2px 0 #060814",
            letterSpacing: 1,
          }}
        >
          {isOverclock ? `AMD YES ${(f.amdYesTimer / 60).toFixed(1)}s` : "ZEN CORES"}
        </span>
        <div
          style={{
            display: "flex",
            flexDirection: isRight ? "row-reverse" : "row",
            gap: 4,
            width: 176,
          }}
        >
          {[0, 1, 2].map((seg) => {
            const segPct = isOverclock
              ? Math.max(0, Math.min(100, ((f.amdYesTimer / 420) * 300) - seg * 100))
              : Math.max(0, Math.min(100, f.traitValue - seg * 100));
            return (
              <div
                key={seg}
                style={{
                  flex: 1,
                  height: 10,
                  backgroundColor: "#1D0E16",
                  border: `2px solid ${isOverclock || segPct >= 100 ? "#FACC15" : "#FF4E60"}`,
                  position: "relative",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    [isRight ? "right" : "left"]: 0,
                    top: 0,
                    bottom: 0,
                    width: `${segPct}%`,
                    backgroundColor: isOverclock ? "#FACC15" : segPct >= 100 ? "#FF4E60" : "#E11D48",
                  }}
                />
              </div>
            );
          })}
        </div>
        <span
          style={{
            padding: "1px 6px",
            backgroundColor: isOverclock ? "#341418" : "#241018",
            border: `2px solid ${isOverclock ? "#FACC15" : "#FF4E60"}`,
            fontFamily: FONT_MONO,
            fontWeight: 900,
            fontSize: 10,
            color: isOverclock ? "#FEF08A" : "#FFC2C9",
          }}
        >
          {badge}
        </span>
      </div>
    );
  }

  if (f.id === "H08") {
    const sinkMeta = VFX_SPRITES.proj_sink;
    const isHardcore = f.xHardcoreTimer > 0;
    const heat = Math.round(f.traitValue);
    const badge = isHardcore ? "OCCUPY MARS" : heat >= 150 ? "DOGE x2" : "SHITPOST";
    return (
      <div
        style={{
          display: "flex",
          flexDirection: isRight ? "row-reverse" : "row",
          justifyContent: "flex-start",
          alignItems: "center",
          gap: 7,
          marginTop: 5,
        }}
      >
        {sinkMeta && <Img src={sinkMeta.src} style={{ width: 20, height: 18, imageRendering: "pixelated" }} />}
        <span
          style={{
            fontFamily: FONT_MONO,
            fontWeight: 900,
            fontSize: 11,
            color: isHardcore ? "#38E0FF" : "#FF7596",
            textShadow: "0 2px 0 #060814",
            letterSpacing: 1,
          }}
        >
          {isHardcore ? `HARDCORE 𝕏 ${(f.xHardcoreTimer / 60).toFixed(1)}s` : "𝕏-HEAT"}
        </span>
        <div
          style={{
            display: "flex",
            flexDirection: isRight ? "row-reverse" : "row",
            gap: 4,
            width: 176,
          }}
        >
          {[0, 1, 2].map((seg) => {
            const segPct = Math.max(0, Math.min(100, f.traitValue - seg * 100));
            return (
              <div
                key={seg}
                style={{
                  flex: 1,
                  height: 10,
                  backgroundColor: "#141020",
                  border: `2px solid ${isHardcore ? "#38E0FF" : segPct >= 100 ? "#FACC15" : "#FF5C80"}`,
                  position: "relative",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    [isRight ? "right" : "left"]: 0,
                    top: 0,
                    bottom: 0,
                    width: `${segPct}%`,
                    backgroundColor: isHardcore ? "#38E0FF" : segPct >= 100 ? "#FF5C80" : "#DB2777",
                  }}
                />
              </div>
            );
          })}
        </div>
        <span
          style={{
            padding: "1px 6px",
            backgroundColor: isHardcore ? "#102032" : "#221222",
            border: `2px solid ${isHardcore ? "#38E0FF" : "#FF5C80"}`,
            fontFamily: FONT_MONO,
            fontWeight: 900,
            fontSize: 10,
            color: isHardcore ? "#BAE6FD" : "#FFC4D4",
          }}
        >
          {badge}
        </span>
      </div>
    );
  }

  if (f.id === "H09") {
    const waveMeta = VFX_SPRITES.proj_llama_wave;
    const isOver = f.zuckChainTimer > 0;
    const heat = Math.round(f.traitValue);
    const badge = isOver ? "CAGE GOD" : heat >= 150 ? "LLAMA x2" : "META ∞";
    return (
      <div
        style={{
          display: "flex",
          flexDirection: isRight ? "row-reverse" : "row",
          justifyContent: "flex-start",
          alignItems: "center",
          gap: 7,
          marginTop: 5,
        }}
      >
        {waveMeta && <Img src={waveMeta.src} style={{ width: 20, height: 18, imageRendering: "pixelated" }} />}
        <span
          style={{
            fontFamily: FONT_MONO,
            fontWeight: 900,
            fontSize: 11,
            color: isOver ? "#FACC15" : "#60A5FA",
            textShadow: "0 2px 0 #060814",
            letterSpacing: 1,
          }}
        >
          {isOver ? `CAGE ${(f.zuckChainTimer / 60).toFixed(1)}s` : "CAGE HEAT"}
        </span>
        <div
          style={{
            display: "flex",
            flexDirection: isRight ? "row-reverse" : "row",
            gap: 4,
            width: 176,
          }}
        >
          {[0, 1, 2].map((seg) => {
            const segPct = Math.max(0, Math.min(100, f.traitValue - seg * 100));
            return (
              <div
                key={seg}
                style={{
                  flex: 1,
                  height: 10,
                  backgroundColor: "#0E162A",
                  border: `2px solid ${isOver || segPct >= 100 ? "#FACC15" : "#3B82F6"}`,
                  position: "relative",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    [isRight ? "right" : "left"]: 0,
                    top: 0,
                    bottom: 0,
                    width: `${segPct}%`,
                    backgroundColor: isOver ? "#FACC15" : segPct >= 100 ? "#60A5FA" : "#2563EB",
                  }}
                />
              </div>
            );
          })}
        </div>
        <span
          style={{
            padding: "1px 6px",
            backgroundColor: isOver ? "#2B2210" : "#101B34",
            border: `2px solid ${isOver ? "#FACC15" : "#3B82F6"}`,
            fontFamily: FONT_MONO,
            fontWeight: 900,
            fontSize: 10,
            color: isOver ? "#FEF08A" : "#BFDBFE",
          }}
        >
          {badge}
        </span>
      </div>
    );
  }

  if (f.id === "M01") {
    const cryMeta = VFX_SPRITES.proj_dragon_crystal;
    const isCot = f.dragonCotTimer > 0;
    const cot = Math.round(f.traitValue);
    const badge = isCot ? "o3 DRAGON" : cot >= 150 ? "DUAL CoT" : "GPT-4o";
    return (
      <div
        style={{
          display: "flex",
          flexDirection: isRight ? "row-reverse" : "row",
          justifyContent: "flex-start",
          alignItems: "center",
          gap: 7,
          marginTop: 5,
        }}
      >
        {cryMeta && <Img src={cryMeta.src} style={{ width: 18, height: 18, imageRendering: "pixelated" }} />}
        <span
          style={{
            fontFamily: FONT_MONO,
            fontWeight: 900,
            fontSize: 11,
            color: isCot ? "#FFFFFF" : "#C4B5FD",
            textShadow: "0 2px 0 #060814",
            letterSpacing: 1,
          }}
        >
          {isCot ? `o3 ${(f.dragonCotTimer / 60).toFixed(1)}s` : "REASON CoT"}
        </span>
        <div
          style={{
            display: "flex",
            flexDirection: isRight ? "row-reverse" : "row",
            gap: 4,
            width: 176,
          }}
        >
          {[0, 1, 2].map((seg) => {
            const segPct = Math.max(0, Math.min(100, f.traitValue - seg * 100));
            return (
              <div
                key={seg}
                style={{
                  flex: 1,
                  height: 10,
                  backgroundColor: "#141024",
                  border: `2px solid ${isCot || segPct >= 100 ? "#FFFFFF" : "#A78BFA"}`,
                  position: "relative",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    [isRight ? "right" : "left"]: 0,
                    top: 0,
                    bottom: 0,
                    width: `${segPct}%`,
                    backgroundColor: isCot ? "#FFFFFF" : segPct >= 100 ? "#DDD6FE" : "#A78BFA",
                  }}
                />
              </div>
            );
          })}
        </div>
        <span
          style={{
            padding: "1px 6px",
            backgroundColor: isCot ? "#2E2646" : "#1B1630",
            border: `2px solid ${isCot ? "#FFFFFF" : "#C4B5FD"}`,
            fontFamily: FONT_MONO,
            fontWeight: 900,
            fontSize: 10,
            color: isCot ? "#FFFFFF" : "#EDE9FE",
          }}
        >
          {badge}
        </span>
      </div>
    );
  }

  if (f.id === "M02") {
    const pageMeta = VFX_SPRITES.proj_tome_page;
    const isSanc = f.claudeSanctuaryTimer > 0;
    const val = Math.round(f.traitValue);
    const badge = isSanc ? "OPUS 200K" : val >= 150 ? "ARTIFACTS" : "SONNET";
    return (
      <div
        style={{
          display: "flex",
          flexDirection: isRight ? "row-reverse" : "row",
          justifyContent: "flex-start",
          alignItems: "center",
          gap: 7,
          marginTop: 5,
        }}
      >
        {pageMeta && <Img src={pageMeta.src} style={{ width: 20, height: 18, imageRendering: "pixelated" }} />}
        <span
          style={{
            fontFamily: FONT_MONO,
            fontWeight: 900,
            fontSize: 11,
            color: isSanc ? "#FACC15" : "#FB923C",
            textShadow: "0 2px 0 #060814",
            letterSpacing: 1,
          }}
        >
          {isSanc ? `OPUS ${(f.claudeSanctuaryTimer / 60).toFixed(1)}s` : "CONSTITUTION"}
        </span>
        <div
          style={{
            display: "flex",
            flexDirection: isRight ? "row-reverse" : "row",
            gap: 4,
            width: 176,
          }}
        >
          {[0, 1, 2].map((seg) => {
            const segPct = Math.max(0, Math.min(100, f.traitValue - seg * 100));
            return (
              <div
                key={seg}
                style={{
                  flex: 1,
                  height: 10,
                  backgroundColor: "#1F120E",
                  border: `2px solid ${isSanc || segPct >= 100 ? "#FACC15" : "#F97316"}`,
                  position: "relative",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    [isRight ? "right" : "left"]: 0,
                    top: 0,
                    bottom: 0,
                    width: `${segPct}%`,
                    backgroundColor: isSanc ? "#FACC15" : segPct >= 100 ? "#FB923C" : "#EA580C",
                  }}
                />
              </div>
            );
          })}
        </div>
        <span
          style={{
            padding: "1px 6px",
            backgroundColor: isSanc ? "#2D1C0E" : "#221410",
            border: `2px solid ${isSanc ? "#FACC15" : "#F97316"}`,
            fontFamily: FONT_MONO,
            fontWeight: 900,
            fontSize: 10,
            color: isSanc ? "#FEF08A" : "#FFEDD5",
          }}
        >
          {badge}
        </span>
      </div>
    );
  }

  const g67Hud: Record<
    string,
    { label: string; activeLabel: string; timer: number; accent: string; glow: string; bg: string; icon: string; readyBadge: string }
  > = {
    M03: { label: "2M CONTEXT", activeLabel: "ULTRA", timer: f.geminiUltraTimer, accent: "#38BDF8", glow: "#A78BFA", bg: "#0E162B", icon: "proj_star4", readyBadge: "ULTRA READY" },
    M04: { label: "SPICY HEAT", activeLabel: "VAMPIRIC", timer: f.grokSpicyTimer, accent: "#FF1E56", glow: "#FACC15", bg: "#200C16", icon: "proj_bat", readyBadge: "SPICY COUNTER" },
    M05: { label: "R1 <think>", activeLabel: "DEEP R1", timer: f.dafeiyuThinkTimer, accent: "#3B82F6", glow: "#60A5FA", bg: "#0B162D", icon: "proj_spinner", readyBadge: tags.m05ReadyBadge },
    M06: { label: "VOICE SYNC", activeLabel: tags.m06Active, timer: f.doubaoVoiceTimer, accent: "#EF4444", glow: "#38E0FF", bg: "#220D14", icon: "proj_drool_drop", readyBadge: f.doubaoDroolTimer > 0 ? tags.m06Drooling : tags.m06Scarf },
    M07: { label: "SCALE 0.5B→72B", activeLabel: "72B MAX", timer: f.qwenMaxTimer, accent: "#818CF8", glow: "#38BDF8", bg: "#131232", icon: "proj_fan", readyBadge: "100B LOTUS" },
    M08: { label: "2M BOOKMARK", activeLabel: "MOONLIGHT", timer: f.kimiMoonTimer, accent: "#38BDF8", glow: "#E0F2FE", bg: "#0C182C", icon: "proj_prism", readyBadge: "WARP READY" },
  };
  const gHud = g67Hud[f.id];
  if (gHud) {
    const iconMeta = VFX_SPRITES[gHud.icon];
    const active = gHud.timer > 0;
    return (
      <div
        style={{
          display: "flex",
          flexDirection: isRight ? "row-reverse" : "row",
          justifyContent: "flex-start",
          alignItems: "center",
          gap: 7,
          marginTop: 4,
        }}
      >
        {iconMeta && <Img src={iconMeta.src} style={{ width: 20, height: 18, imageRendering: "pixelated" }} />}
        <span
          style={{
            fontFamily: FONT_MONO,
            fontWeight: 900,
            fontSize: 11,
            color: active ? gHud.glow : gHud.accent,
            textShadow: "0 2px 0 #060814",
            letterSpacing: 1,
          }}
        >
          {active ? `${gHud.activeLabel} ${(gHud.timer / 60).toFixed(1)}s` : gHud.label}
        </span>
        <div style={{ display: "flex", flexDirection: isRight ? "row-reverse" : "row", gap: 4, width: 170 }}>
          {[0, 1, 2].map((seg) => {
            const segPct = Math.max(0, Math.min(100, f.traitValue - seg * 100));
            return (
              <div
                key={seg}
                style={{
                  flex: 1,
                  height: 10,
                  backgroundColor: gHud.bg,
                  border: `2px solid ${active || segPct >= 100 ? gHud.glow : gHud.accent}`,
                  position: "relative",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    [isRight ? "right" : "left"]: 0,
                    top: 0,
                    bottom: 0,
                    width: `${segPct}%`,
                    backgroundColor: active ? gHud.glow : gHud.accent,
                  }}
                />
              </div>
            );
          })}
        </div>
        <span
          style={{
            padding: "1px 6px",
            backgroundColor: gHud.bg,
            border: `2px solid ${active ? gHud.glow : gHud.accent}`,
            fontFamily: FONT_MONO,
            fontWeight: 900,
            fontSize: 10,
            color: active ? "#FFFFFF" : "#E2E8F0",
          }}
        >
          {f.traitValue >= 200 ? "MAX POWER" : gHud.readyBadge}
        </span>
      </div>
    );
  }

  return null;
}

export function BattleView({ state, liveInput }: { state: GameState; liveInput: FrameInput }) {
  const frame = useCurrentFrame();
  const lang: Locale = state.lang ?? "zh";
  const t = UI_TEXT[lang];
  const stage = STAGES[state.stageIdx];
  const stageTxt = STAGE_TEXT[state.stageIdx]?.[lang] ?? { code: stage.code, name: stage.name };
  const f1 = state.fighters[0];
  const f2 = state.fighters[1];
  const spec1 = FIGHTERS[f1.id];
  const spec2 = FIGHTERS[f2.id];
  const ft1 = FIGHTER_TEXT[f1.id][lang];
  const ft2 = FIGHTER_TEXT[f2.id][lang];
  const phase = flowMachine.state(state.flow);

  const shakeX = !state.superFreeze && state.screenShake > 0 ? Math.round(Math.sin(frame * 0.85) * state.screenShake * 1.1) : 0;
  const shakeY = !state.superFreeze && state.screenShake > 0 ? Math.round(Math.cos(frame * 0.72) * state.screenShake * 0.8) : 0;
  const secondsDisplay = Math.max(0, Math.ceil(state.roundFramesLeft / 60));

  const p1HurtShake = !state.superFreeze && f1.hitShudder > 0 ? Math.sin(frame * 1.5) * 4 : 0;
  const p2HurtShake = !state.superFreeze && f2.hitShudder > 0 ? Math.sin(frame * 1.5) * 4 : 0;

  const p1Ribbon = resolveTacticalRibbon(f1, spec1, lang);
  const p2Ribbon = resolveTacticalRibbon(f2, spec2, lang);

  return (
    <div
      style={{
        width: 1920,
        height: 1080,
        position: "relative",
        overflow: "hidden",
        backgroundColor: "#090C18",
        userSelect: "none",
      }}
    >
      {/* ==================================================================== */}
      {/* LAYER 1: SHAKING PIXEL ARENA + BACK VFX + FIGHTERS + FRONT PIXEL VFX */}
      {/* ==================================================================== */}
      <div
        style={{
          position: "absolute",
          left: shakeX,
          top: shakeY,
          width: NATIVE_W * S,
          height: NATIVE_H * S,
        }}
      >
        <Img
          src={stage.src}
          style={{
            width: 1920,
            height: 1080,
            imageRendering: "pixelated",
          }}
        />
        {state.superFreeze && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              backgroundColor: "rgba(6, 9, 22, 0.34)",
              pointerEvents: "none",
            }}
          />
        )}

        {/* BACK NATIVE 640x360 SVG LAYER: Shadows, Speedlines, Tibo/Poteto & Awakening Pixel Auras, Stage 01 RESET */}
        <svg
          width={NATIVE_W * S}
          height={NATIVE_H * S}
          viewBox={`0 0 ${NATIVE_W} ${NATIVE_H}`}
          style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}
          shapeRendering="crispEdges"
        >
          {state.stageIdx === 0 && state.wallResetFlash > 0 && (
            <g>
              <circle cx={588.7} cy={214.9} r={14 + (36 - state.wallResetFlash) * 1.1} fill="none" stroke="#FF4769" strokeWidth={2.5} />
              <circle cx={588.7} cy={214.9} r={12} fill="#FF3355" opacity={0.65} />
              {Array.from({ length: 10 }, (_, k) => {
                const a = (k / 10) * Math.PI * 2 + frame * 0.08;
                return (
                  <line
                    key={k}
                    x1={Math.round(588.7 + Math.cos(a) * 10)}
                    y1={Math.round(214.9 + Math.sin(a) * 10)}
                    x2={Math.round(588.7 + Math.cos(a) * 28)}
                    y2={Math.round(214.9 + Math.sin(a) * 28)}
                    stroke={k % 2 === 0 ? GOLD : "#FF4769"}
                    strokeWidth={2}
                  />
                );
              })}
            </g>
          )}

          {/* Radial Pixel Speedlines behind fighters during active Super (after Cut-In Freeze) */}
          {!state.superFreeze &&
            [f1, f2].map((f) => {
              const st = fighterMachine.state(f);
              if (st !== "attack" || (f.attackKind !== "super1" && f.attackKind !== "super3") || f.attackFrame > 24) {
                return null;
              }
              const sp = FIGHTERS[f.id];
              return (
                <g key={`spd-${f.slot}`} opacity={0.26}>
                  {Array.from({ length: 24 }, (_, i) => {
                    const a = (i / 24) * Math.PI * 2 + (frame % 6) * 0.02;
                    const r0 = 136 + (i % 3) * 20;
                    return (
                      <line
                        key={i}
                        x1={Math.round(f.x + Math.cos(a) * r0)}
                        y1={Math.round(FLOOR_Y - 58 + Math.sin(a) * r0)}
                        x2={Math.round(f.x + Math.cos(a) * 440)}
                        y2={Math.round(FLOOR_Y - 58 + Math.sin(a) * 440)}
                        stroke={i % 3 === 0 ? "#DCE8FA" : sp.accent}
                        strokeWidth={i % 2 === 0 ? 2.5 : 1.3}
                      />
                    );
                  })}
                </g>
              );
            })}

          {/* H06 Jensen Neon-Green CUDA Moat Matrix Grid on Stage Floor */}
          {(f1.cudaMoatTimer > 0 || f2.cudaMoatTimer > 0) && (() => {
            const mF = f1.cudaMoatTimer > 0 ? f1 : f2;
            const pulse = 0.36 + Math.sin(frame * 0.2) * 0.08;
            return (
              <g opacity={Math.min(0.85, (mF.cudaMoatTimer / 30) * 0.85)}>
                <rect x={STAGE_LEFT - 12} y={FLOOR_Y - 12} width={STAGE_RIGHT - STAGE_LEFT + 24} height={22} fill={`rgba(118,185,0,${pulse})`} />
                <line x1={STAGE_LEFT - 12} y1={FLOOR_Y - 12} x2={STAGE_RIGHT + 12} y2={FLOOR_Y - 12} stroke="#A3E635" strokeWidth={1.6} />
                {Array.from({ length: 18 }, (_, i) => {
                  const gx = STAGE_LEFT + i * 32;
                  return (
                    <line key={i} x1={gx} y1={FLOOR_Y - 12} x2={gx + (gx - 320) * 0.14} y2={FLOOR_Y + 10} stroke="#76B900" strokeWidth={1.2} />
                  );
                })}
              </g>
            );
          })()}

          {/* Dario ASL-4 / Dark Dario ASL-∞ Domain Backdrop */}
          {(f1.asl4DomainTimer > 0 || f2.asl4DomainTimer > 0) && (() => {
            const caster = f1.asl4DomainTimer > 0 ? f1 : f2;
            const isDark = caster.id === "H04D";
            const dT = Math.min(1, caster.asl4DomainTimer / 46);
            return (
              <g opacity={0.88}>
                <rect x={0} y={0} width={NATIVE_W} height={NATIVE_H} fill={isDark ? "rgba(12,4,14,0.72)" : "rgba(28,12,18,0.58)"} />
                <circle cx={caster.banTargetX} cy={FLOOR_Y - 58} r={66 + (1 - dT) * 28} fill="none" stroke={isDark ? "#FF2A55" : "#D97757"} strokeWidth={isDark ? 2.2 : 1.6} strokeDasharray="5 4" />
                <circle cx={caster.banTargetX} cy={FLOOR_Y - 58} r={42} fill="none" stroke={isDark ? "#A80E36" : "#F5B864"} strokeWidth={1.5} />
              </g>
            );
          })()}

          {[f1, f2].map((f) => {
            const st = fighterMachine.state(f);
            const sp = FIGHTERS[f.id];
            const rx = st === "ko" || st === "knockdown" ? 48 : Math.max(13, 25 - f.y * 0.14);
            const isTiboSuperAura =
              f.id === "H01" && st === "attack" && (f.attackKind === "super1" || f.attackKind === "super3");
            const isPotetoFlameAura =
              f.id === "H02" && st === "attack" && (f.attackKind === "super1" || f.attackKind === "super3");
            const isSamUltra = f.id === "H03" && f.ultramanTimer > 0;
            const isLiangWufeng = f.id === "H05" && f.wufengTimer > 0;
            const isLisaAmdYes = f.id === "H07" && f.amdYesTimer > 0;
            const isElonHardcore = f.id === "H08" && f.xHardcoreTimer > 0;
            const isZuckChain = f.id === "H09" && f.zuckChainTimer > 0;
            const isM01Cot = f.id === "M01" && f.dragonCotTimer > 0;
            const isM02Sanc = f.id === "M02" && f.claudeSanctuaryTimer > 0;
            const g67AuraCol =
              f.id === "M03" && f.geminiUltraTimer > 0
                ? "#38BDF8"
                : f.id === "M04" && f.grokSpicyTimer > 0
                ? "#FF1E56"
                : f.id === "M05" && f.dafeiyuThinkTimer > 0
                ? "#3B82F6"
                : f.id === "M06" && (f.doubaoVoiceTimer > 0 || f.doubaoDroolTimer > 0)
                ? "#EF4444"
                : f.id === "M07" && f.qwenMaxTimer > 0
                ? "#818CF8"
                : f.id === "M08" && f.kimiMoonTimer > 0
                ? "#38BDF8"
                : null;

            return (
              <g key={`bg-${f.slot}`}>
                <ellipse cx={f.x} cy={FLOOR_Y + 1} rx={rx} ry={4.2} fill={f.id === "H04D" ? "#3B0618" : "#080B1A"} stroke={f.id === "H04D" ? "#FF2A55" : "none"} strokeWidth={f.id === "H04D" ? 1 : 0} opacity={0.76} />

                {g67AuraCol && (
                  <g transform={`translate(${Math.round(f.x)} ${Math.round(FLOOR_Y - f.y - 56)})`} opacity={0.86}>
                    <ellipse cx={0} cy={4} rx={38} ry={58} fill={g67AuraCol} opacity={0.2} />
                    <ellipse cx={0} cy={56} rx={38} ry={6.5} fill="none" stroke={g67AuraCol} strokeWidth={1.8} />
                  </g>
                )}

                {/* H09 Zuck 24K Gold-Chain & Blue Meta ∞ Aura */}
                {isZuckChain && (
                  <g transform={`translate(${Math.round(f.x)} ${Math.round(FLOOR_Y - f.y - 58)})`} opacity={0.86}>
                    <ellipse cx={0} cy={4} rx={38} ry={58} fill="#3B82F6" opacity={0.22} />
                    <ellipse cx={0} cy={57} rx={36} ry={6} fill="none" stroke="#FACC15" strokeWidth={1.8} />
                    <ellipse cx={0} cy={57} rx={24} ry={4} fill="none" stroke="#60A5FA" strokeWidth={1.2} />
                  </g>
                )}

                {/* M01 GPT o3 Orbiting White & Lavender Diamond Crystals (ZERO green!) */}
                {isM01Cot && (
                  <g transform={`translate(${Math.round(f.x)} ${Math.round(FLOOR_Y - f.y - 58)})`} opacity={0.88}>
                    <ellipse cx={0} cy={4} rx={38} ry={58} fill="#C4B5FD" opacity={0.22} />
                    <ellipse cx={0} cy={57} rx={34} ry={6} fill="none" stroke="#FFFFFF" strokeWidth={1.6} />
                    {[0, 1, 2].map((ci) => {
                      const ang = frame * 0.1 + (ci * Math.PI * 2) / 3;
                      const cx = Math.round(Math.cos(ang) * 34);
                      const cy = Math.round(-10 + ci * 14 + Math.sin(ang) * 8);
                      return (
                        <polygon
                          key={ci}
                          transform={`translate(${cx} ${cy})`}
                          points="0,-6 4,0 0,6 -4,0"
                          fill={ci === 0 ? "#FFFFFF" : "#C4B5FD"}
                          stroke="#160E20"
                          strokeWidth={1.1}
                        />
                      );
                    })}
                  </g>
                )}

                {/* M02 Claude OPUS 200K Golden Chrysanthemum Floor Sanctuary Ring */}
                {isM02Sanc && (
                  <g transform={`translate(${Math.round(f.x)} ${Math.round(FLOOR_Y - f.y - 56)})`} opacity={0.88}>
                    <ellipse cx={0} cy={4} rx={40} ry={58} fill="#F97316" opacity={0.20} />
                    <ellipse cx={0} cy={56} rx={42} ry={7} fill="rgba(249,115,22,0.18)" stroke="#FACC15" strokeWidth={1.8} />
                    {Array.from({ length: 8 }, (_, k) => {
                      const ang = frame * 0.05 + (k * Math.PI) / 4;
                      return (
                        <rect
                          key={k}
                          x={Math.round(Math.cos(ang) * 38) - 2}
                          y={54 + Math.round(Math.sin(ang) * 5)}
                          width={4}
                          height={4}
                          fill={k % 2 === 0 ? "#FACC15" : "#FB923C"}
                        />
                      );
                    })}
                  </g>
                )}

                {isSamUltra && (
                  <g transform={`translate(${Math.round(f.x)} ${Math.round(FLOOR_Y - f.y - 58)})`} opacity={0.78}>
                    <ellipse cx={0} cy={4} rx={36} ry={58} fill="#36F2D1" opacity={0.22} />
                    <ellipse cx={0} cy={56} rx={32} ry={6} fill="none" stroke="#52FFD8" strokeWidth={1.6} />
                  </g>
                )}

                {isLiangWufeng && (
                  <g transform={`translate(${Math.round(f.x)} ${Math.round(FLOOR_Y - f.y - 60)})`} opacity={0.82}>
                    <ellipse cx={0} cy={4} rx={38} ry={60} fill="#38BDF8" opacity={0.24} />
                    <ellipse cx={0} cy={58} rx={34} ry={6} fill="none" stroke="#FACC15" strokeWidth={1.6} />
                    <ellipse cx={0} cy={58} rx={26} ry={4} fill="none" stroke="#38BDF8" strokeWidth={1.2} />
                  </g>
                )}

                {/* H07 Lisa Su AMD YES!! Crimson-Gold Overclock Aura & Orbiting Zen Chiplets */}
                {isLisaAmdYes && (
                  <g transform={`translate(${Math.round(f.x)} ${Math.round(FLOOR_Y - f.y - 58)})`} opacity={0.86}>
                    <ellipse cx={0} cy={4} rx={38} ry={58} fill="#FF4E60" opacity={0.24} />
                    <ellipse cx={0} cy={57} rx={35} ry={6} fill="none" stroke="#FACC15" strokeWidth={1.8} />
                    <ellipse cx={0} cy={57} rx={24} ry={4} fill="none" stroke="#FF4E60" strokeWidth={1.2} />
                    {[0, 1, 2].map((ci) => {
                      const ang = frame * 0.11 + (ci * Math.PI * 2) / 3;
                      const cx = Math.round(Math.cos(ang) * 34);
                      const cy = Math.round(-6 + ci * 14 + Math.sin(ang) * 10);
                      return (
                        <g key={ci} transform={`translate(${cx} ${cy})`}>
                          <rect x={-5} y={-5} width={10} height={10} fill="#FF4E60" stroke="#160E20" strokeWidth={1.2} />
                          <rect x={-2} y={-2} width={4} height={4} fill="#FACC15" />
                        </g>
                      );
                    })}
                  </g>
                )}

                {/* H08 Elon Musk HARDCORE X Electric Cyan-Magenta Lightning Aura */}
                {isElonHardcore && (
                  <g transform={`translate(${Math.round(f.x)} ${Math.round(FLOOR_Y - f.y - 58)})`} opacity={0.86}>
                    <ellipse cx={0} cy={4} rx={38} ry={58} fill="#FF5C80" opacity={0.22} />
                    <ellipse cx={0} cy={57} rx={34} ry={6} fill="none" stroke="#38E0FF" strokeWidth={1.8} />
                    {[-28, 28].map((sx, side) => {
                      const jy = ((frame * 3 + side * 11) % 30) - 24;
                      return (
                        <polyline
                          key={side}
                          points={`${sx},${jy - 16} ${sx - side * 4 + 4},${jy - 4} ${sx - 3},${jy + 4} ${sx + 3},${jy + 16}`}
                          fill="none"
                          stroke={side === 0 ? "#38E0FF" : "#FF5C80"}
                          strokeWidth={2}
                        />
                      );
                    })}
                  </g>
                )}

                {/* Tibo Electric-Cyan Pixel Speed Bars Aura during CODEX RUSH! */}
                {isTiboSuperAura && (
                  <g transform={`translate(${Math.round(f.x)} ${Math.round(FLOOR_Y - 56 - f.y)})`} opacity={0.85}>
                    {Array.from({ length: 9 }, (_, i) => {
                      const dy = (i - 4) * 11;
                      const len = 28 + ((i * 19 + frame * 7) % 34);
                      const bx = f.facing === 1 ? -len - 12 : 12;
                      return (
                        <rect
                          key={i}
                          x={bx}
                          y={dy}
                          width={len}
                          height={i % 2 === 0 ? 4 : 2.5}
                          fill={i % 2 === 0 ? "#36F2D1" : "#D6FFF8"}
                        />
                      );
                    })}
                    <ellipse cx={0} cy={4} rx={34} ry={56} fill="#36F2D1" opacity={0.22} />
                  </g>
                )}

                {/* Poteto Sakura-Gold Rising Pixel Flame Aura (also shared on 3-bar Awakening, skip when Sam is Ultraman!) */}
                {(isPotetoFlameAura || (f.awakenedTimer > 0 && f.id !== "H03")) && (
                  <g transform={`translate(${Math.round(f.x)} ${Math.round(FLOOR_Y - f.y - 52)})`} opacity={0.84}>
                    <ellipse cx={0} cy={4} rx={38} ry={58} fill={sp.accent} opacity={0.22} />
                    {Array.from({ length: 8 }, (_, i) => {
                      const ang = -Math.PI + (i / 7) * Math.PI;
                      const sway = Math.round(Math.sin(frame * 0.45 + i * 1.3) * 5);
                      const tipX = Math.round(Math.cos(ang) * 42 + sway);
                      const tipY = -46 - (i % 3) * 16;
                      return (
                        <polygon
                          key={i}
                          points={`${Math.round(Math.cos(ang) * 24 - 8)},38 ${tipX},${tipY} ${Math.round(Math.cos(ang) * 24 + 8)},38`}
                          fill={i % 2 === 0 ? sp.accent : GOLD}
                          opacity={0.48}
                        />
                      );
                    })}
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        {/* BVN Flash-Step Pixel Afterimage Ghosts */}
        {[f1, f2].flatMap((f) =>
          f.afterimages.map((ai, idx) => {
            const bm =
              (f.id === "H03" && f.ultramanTimer > 0 ? POSE_SPRITES.H03_ultra_walk1 : null) ??
              (f.id === "H05" && f.wufengTimer > 0 ? POSE_SPRITES.H05_wufeng_walk1 : null) ??
              POSE_SPRITES[`${f.id}_walk1`] ??
              BASE_SPRITE_META[f.id];
            return (
              <Img
                key={`ai-${f.slot}-${idx}`}
                src={bm.src}
                style={{
                  position: "absolute",
                  left: Math.round((ai.x - bm.ax) * S),
                  top: Math.round((FLOOR_Y - ai.y - bm.ay) * S),
                  width: bm.w * S,
                  height: bm.h * S,
                  imageRendering: "pixelated",
                  opacity: (ai.ttl / 12) * 0.34,
                  transformOrigin: `${bm.ax * S}px ${bm.ay * S}px`,
                  transform: `scaleX(${ai.facing})`,
                  pointerEvents: "none",
                }}
              />
            );
          })
        )}

        {/* Main 1P & 2P Multi-Pose Pixel Fighters */}
        {[f1, f2].map((f) => {
          const sp = FIGHTERS[f.id];
          const st = fighterMachine.state(f);
          const isWinner = state.winnerSlot === f.slot;
          const pose = pickFighterPose(f, frame, phase, isWinner);
          const m = pose.meta;
          const shudderX = !state.superFreeze && f.hitShudder > 0 ? (frame % 4 < 2 ? 2 : -2) : 0;
          const drawX = Math.round((f.x + f.facing * pose.offsetX + shudderX - m.ax) * S);
          const drawY = Math.round((FLOOR_Y - f.y + pose.offsetY - m.ay) * S);

          const isHurtFlash = !state.superFreeze && f.hitShudder > 0;
          const isArmorGlow = f.armorHits > 0 || f.attackKind === "crush";
          const showRiceProp = st === "attack" && f.attackKind === "specD" && f.id === "M05";
          const riceMeta = VFX_SPRITES.prop_rice_bowl;
          const showDroolFx = f.id === "M06" && f.doubaoDroolTimer > 0;
          const droolMeta = VFX_SPRITES.proj_drool_drop;

          const shibaSuper =
            f.id === "H01" &&
            st === "attack" &&
            f.attackKind === "super1" &&
            f.attackFrame >= 3 &&
            f.attackFrame <= 32;

          const queuedBots = f.id === "H02" ? Math.max(0, Math.min(4, Math.floor(f.traitValue))) : 0;
          const botKeys = ["prop_grokbot_cyan", "prop_grokbot_egg", "prop_grokbot_pink", "prop_grokbot_mint"] as const;
          const wt = f.id === "H01" ? f.worktree : null;
          const resetBtnMeta = VFX_SPRITES.prop_reset_btn;

          return (
            <React.Fragment key={`fighter-${f.slot}`}>
              {/* Tibo Codex Worktree Terminal Clone */}
              {wt && (() => {
                const wm = POSE_SPRITES[wt.slashTimer > 0 ? "H01_heavy" : "H01_cast_spec"] ?? BASE_SPRITE_META.H01;
                const wPct = Math.max(0, Math.min(100, (wt.ttl / 300) * 100));
                return (
                  <React.Fragment>
                    <Img
                      src={wm.src}
                      style={{
                        position: "absolute",
                        left: Math.round((wt.x - wm.ax) * S),
                        top: Math.round((FLOOR_Y - wt.y - wm.ay) * S),
                        width: wm.w * S,
                        height: wm.h * S,
                        imageRendering: "pixelated",
                        transformOrigin: `${wm.ax * S}px ${wm.ay * S}px`,
                        transform: `scaleX(${wt.facing})`,
                        opacity: 0.76,
                        filter: "drop-shadow(0 0 10px #36F2D1)",
                        pointerEvents: "none",
                      }}
                    />
                    <div
                      style={{
                        position: "absolute",
                        left: Math.round((wt.x - 24) * S),
                        top: Math.round((FLOOR_Y - wt.y - wm.ay - 12) * S),
                        width: 48 * S,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 2,
                        pointerEvents: "none",
                      }}
                    >
                      <span
                        style={{
                          padding: "1px 6px",
                          backgroundColor: "#0D1E26",
                          border: "2px solid #52FFD8",
                          fontFamily: FONT_MONO,
                          fontWeight: 900,
                          fontSize: 11,
                          color: "#52FFD8",
                        }}
                      >
                        WORKTREE
                      </span>
                      <div style={{ width: 96, height: 5, backgroundColor: "#09121B", border: "1px solid #36F2D1" }}>
                        <div style={{ width: `${wPct}%`, height: "100%", backgroundColor: "#52FFD8" }} />
                      </div>
                    </div>
                  </React.Fragment>
                );
              })()}

              {/* Poteto Orbiting Pastel Capsule-Eyed GrokBot Teammates */}
              {queuedBots > 0 &&
                Array.from({ length: queuedBots }, (_, bi) => {
                  const bk = botKeys[bi % 4];
                  const bm = VFX_SPRITES[bk];
                  if (!bm) return null;
                  const bx = f.x - f.facing * (35 + (bi % 2) * 18);
                  const by = f.y + 84 + bi * 13 + Math.sin(frame * 0.18 + bi * 1.4) * 3.5;
                  return (
                    <Img
                      key={`qbot-${bi}`}
                      src={bm.src}
                      style={{
                        position: "absolute",
                        left: Math.round((bx - bm.w * 0.33) * S),
                        top: Math.round((FLOOR_Y - by - bm.h * 0.33) * S),
                        width: Math.round(bm.w * 0.66 * S),
                        height: Math.round(bm.h * 0.66 * S),
                        imageRendering: "pixelated",
                        filter: "drop-shadow(0 0 6px rgba(255,255,255,0.45))",
                        pointerEvents: "none",
                      }}
                    />
                  );
                })}

              <Img
                src={m.src}
                style={{
                  position: "absolute",
                  left: drawX,
                  top: drawY,
                  width: m.w * S,
                  height: m.h * S,
                  imageRendering: "pixelated",
                  transformOrigin: `${m.ax * S}px ${m.ay * S}px`,
                  transform: `scaleX(${f.facing})`,
                  opacity: 1,
                  filter: isHurtFlash
                    ? "drop-shadow(0 0 7px #FFFFFF)"
                    : st === "dash"
                    ? `drop-shadow(0 0 8px ${sp.accent})`
                    : isArmorGlow
                    ? "drop-shadow(0 0 8px #FFE058)"
                    : !state.superFreeze && f.wakeupInvuln > 0 && frame % 6 < 3
                    ? "drop-shadow(0 0 6px #FFFFFF)"
                    : "none",
                }}
              />

              {/* Tibo Giant Red GLOBAL RESET Dome Button Prop */}
              {f.id === "H01" && f.resetPulseTimer > 0 && resetBtnMeta && (
                <Img
                  src={resetBtnMeta.src}
                  style={{
                    position: "absolute",
                    left: Math.round((f.x + f.facing * 24 - resetBtnMeta.w / 2) * S),
                    top: Math.round((FLOOR_Y - resetBtnMeta.h) * S),
                    width: resetBtnMeta.w * S,
                    height: resetBtnMeta.h * S,
                    imageRendering: "pixelated",
                    transformOrigin: "bottom center",
                    transform: f.resetPulseTimer > 28 ? "scaleY(0.84)" : "scaleY(1)",
                    filter: "drop-shadow(0 0 10px #FF3B5C)",
                    pointerEvents: "none",
                  }}
                />
              )}

              {/* H06 Jensen Stainless-Steel Kitchen Oven Prop */}
              {f.id === "H06" && f.kitchenOvenTimer > 0 && VFX_SPRITES.prop_dgx_oven && (() => {
                const ov = VFX_SPRITES.prop_dgx_oven;
                return (
                  <Img
                    src={ov.src}
                    style={{
                      position: "absolute",
                      left: Math.round((f.x - f.facing * 38 - ov.w / 2) * S),
                      top: Math.round((FLOOR_Y - ov.h) * S),
                      width: ov.w * S,
                      height: ov.h * S,
                      imageRendering: "pixelated",
                      transform: f.facing === -1 ? "scaleX(-1)" : "none",
                      filter: "drop-shadow(0 0 10px #FACC15)",
                      pointerEvents: "none",
                    }}
                  />
                );
              })()}

              {/* H08 Elon Musk SpaceX Mechazilla Chopsticks Launch Tower Prop */}
              {f.id === "H08" && f.mechazillaTimer > 0 && VFX_SPRITES.prop_mechazilla && (() => {
                const mz = VFX_SPRITES.prop_mechazilla;
                return (
                  <Img
                    src={mz.src}
                    style={{
                      position: "absolute",
                      left: Math.round((f.x - f.facing * 44 - mz.w / 2) * S),
                      top: Math.round((FLOOR_Y - mz.h) * S),
                      width: mz.w * S,
                      height: mz.h * S,
                      imageRendering: "pixelated",
                      transform: f.facing === -1 ? "scaleX(-1)" : "none",
                      filter: "drop-shadow(0 0 10px #38E0FF)",
                      pointerEvents: "none",
                    }}
                  />
                );
              })()}

              {/* Poteto Shiba Inu Companion Sitting by Winning Poteto OR Tibo Victory? Let's keep Tibo Shiba rush in H01 Super! */}
              {showRiceProp && (
                <Img
                  src={riceMeta.src}
                  style={{
                    position: "absolute",
                    left: Math.round((f.x + f.facing * 24 - riceMeta.w / 2) * S),
                    top: Math.round((FLOOR_Y - f.y - 74) * S),
                    width: riceMeta.w * S,
                    height: riceMeta.h * S,
                    imageRendering: "pixelated",
                    pointerEvents: "none",
                  }}
                />
              )}

              {showDroolFx && droolMeta && (
                <Img
                  src={droolMeta.src}
                  style={{
                    position: "absolute",
                    left: Math.round((f.x + f.facing * 16 - droolMeta.w * 0.45) * S),
                    top: Math.round((FLOOR_Y - f.y - 74 + Math.sin(frame * 0.35) * 4) * S),
                    width: Math.round(droolMeta.w * 0.9 * S),
                    height: Math.round(droolMeta.h * 0.9 * S),
                    transform: `scaleX(${f.facing})`,
                    imageRendering: "pixelated",
                    filter: "drop-shadow(0 0 8px #38E0FF)",
                    pointerEvents: "none",
                  }}
                />
              )}

              {shibaSuper && (() => {
                const shibaKey =
                  f.attackFrame > 18
                    ? "shiba_pounce"
                    : Math.floor(frame / 4) % 2 === 0
                    ? "shiba_run1"
                    : "shiba_run2";
                const sm = VFX_SPRITES[shibaKey];
                const dogX = f.x + f.facing * (18 + f.attackFrame * 4.8);
                const dogLift = f.attackFrame > 18 ? Math.sin(((f.attackFrame - 18) / 14) * Math.PI) * 28 : 0;
                return (
                  <>
                    <Img
                      src={sm.src}
                      style={{
                        position: "absolute",
                        left: Math.round((dogX - sm.w / 2) * S),
                        top: Math.round((FLOOR_Y - dogLift - sm.h) * S),
                        width: sm.w * S,
                        height: sm.h * S,
                        imageRendering: "pixelated",
                        transform: f.facing === -1 ? "scaleX(-1)" : "none",
                        pointerEvents: "none",
                      }}
                    />
                    {f.attackFrame >= 16 && f.attackFrame <= 28 && (
                      <div
                        style={{
                          position: "absolute",
                          left: Math.round((dogX + f.facing * 12) * S),
                          top: Math.round((FLOOR_Y - dogLift - sm.h - 24) * S),
                          backgroundColor: "#12172B",
                          border: "4px solid #36F2D1",
                          padding: "4px 12px",
                          color: "#36F2D1",
                          fontFamily: FONT_HEAD,
                          fontWeight: 900,
                          fontSize: 28,
                          letterSpacing: 2,
                          boxShadow: "0 4px 0 #050712",
                          pointerEvents: "none",
                        }}
                      >
                        BARK!
                      </div>
                    )}
                  </>
                );
              })()}
            </React.Fragment>
          );
        })}

        {/* 16-Bit Pixel Projectiles */}
        {state.projectiles.map((p) => (
          <PixelProjectile key={p.uid} p={p} frame={frame} />
        ))}

        {/* FOREGROUND NATIVE 640x360 PIXEL VFX LAYER: Motion Smears, Hex Shield, Gleam, Dust, StarBursts, Hitbox Debug */}
        <svg
          width={NATIVE_W * S}
          height={NATIVE_H * S}
          viewBox={`0 0 ${NATIVE_W} ${NATIVE_H}`}
          style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}
          shapeRendering="crispEdges"
        >
          {/* Tight Pixel Weapon/Fist Motion Trails (ZERO giant vector clipart!) */}
          <PixelAttackTrail f={f1} spec={spec1} frame={frame} />
          <PixelAttackTrail f={f2} spec={spec2} frame={frame} />

          {/* Guard Barrier, Anime Glasses Gleam, Sweep Sparks, Orbiting Dizzy Stars */}
          {[f1, f2].map((f) => {
            const st = fighterMachine.state(f);
            const dir = f.facing;
            const gx = Math.round(f.x + dir * 22);
            const crouchG = f.guardVisual === 2;
            const gy = Math.round(FLOOR_Y - f.y - (crouchG ? 38 : 58));
            const gh = crouchG ? 24 : 34;
            const gh2 = crouchG ? 11 : 16;

            return (
              <g key={`fg-${f.slot}`}>
                {(st === "block" || f.guardVisual > 0) && (
                  <g>
                    <polygon
                      points={`${gx},${gy - gh} ${gx + dir * 13},${gy - gh2} ${gx + dir * 13},${gy + gh2} ${gx},${gy + gh} ${gx - dir * 4},${gy + gh2} ${gx - dir * 4},${gy - gh2}`}
                      fill={st === "block" ? "rgba(88,216,255,0.34)" : "rgba(88,216,255,0.18)"}
                      stroke="#68E8FF"
                      strokeWidth={st === "block" ? 2.2 : 1.6}
                    />
                  </g>
                )}

                {/* Anime 4-Point Pixel Glasses / Counter Star Glint (`[↓U]`) */}
                {(f.counterActive || (f.id === "H02" && st === "attack" && f.attackKind === "specD")) && (
                  <g transform={`translate(${Math.round(f.x + dir * 6)} ${Math.round(FLOOR_Y - f.y - 82)})`}>
                    <polygon points="0,-14 3,-3 14,0 3,3 0,14 -3,3 -14,0 -3,-3" fill="#FFFFFF" />
                    <polygon points="0,-9 2,-2 9,0 2,2 0,9 -2,2 -9,0 -2,-2" fill={GOLD} />
                  </g>
                )}

                {/* Tibo GLOBAL RESET Expanding Dual-Color Electromagnetic Shockwave */}
                {f.id === "H01" && f.resetPulseTimer > 0 && (() => {
                  const rt = (36 - f.resetPulseTimer) / 36;
                  const rad = Math.round(16 + rt * 244);
                  const radInner = Math.round(10 + rt * 170);
                  const cx = Math.round(f.x + dir * 24);
                  const cy = FLOOR_Y - 12;
                  return (
                    <g opacity={Math.max(0, 1 - rt * 0.85)}>
                      <circle cx={cx} cy={cy} r={rad} fill="none" stroke="#FF3B5C" strokeWidth={3} />
                      <circle cx={cx} cy={cy} r={radInner} fill="none" stroke="#36F2D1" strokeWidth={2.2} />
                    </g>
                  );
                })()}

                {/* Worktree Terminal Pixel Corner Brackets */}
                {f.id === "H01" && f.worktree && (
                  <g opacity={0.88}>
                    <rect
                      x={Math.round(f.worktree.x - 16)}
                      y={FLOOR_Y - 96}
                      width={32}
                      height={96}
                      fill="none"
                      stroke="#52FFD8"
                      strokeWidth={1.2}
                      strokeDasharray="6 4"
                    />
                  </g>
                )}

                {/* Ground Sweep Floor Sparks */}
                {st === "attack" && f.attackKind === "sweep" && (
                  <g>
                    {Array.from({ length: 6 }, (_, k) => {
                      const px = Math.round(f.x + dir * (16 + k * 7));
                      const py = Math.round(FLOOR_Y - 2 - ((k * 5 + frame * 2) % 10));
                      return (
                        <rect key={k} x={px} y={py} width={3} height={3} fill={k % 2 === 0 ? GOLD : "#FF8844"} />
                      );
                    })}
                  </g>
                )}

                {/* H03 True Sam Ultraman Full-Screen Horizontal Spacium $7T Beam */}
                {f.id === "H03" && f.spaciumBeamTimer > 0 && (() => {
                  const bx0 = Math.round(f.x + dir * 26);
                  const bx1 = dir === 1 ? STAGE_RIGHT + 14 : STAGE_LEFT - 14;
                  const rx = Math.min(bx0, bx1);
                  const rw = Math.max(12, Math.abs(bx1 - bx0));
                  const by = Math.round(FLOOR_Y - f.y - 62);
                  const bPct = Math.min(1, f.spaciumBeamTimer / 36);
                  const beamH = Math.round(28 * (0.45 + 0.55 * bPct) + Math.sin(frame * 0.9) * 3);
                  const fl = 14 + (frame % 3) * 3;
                  return (
                    <g opacity={Math.min(1, bPct * 1.4)}>
                      <rect x={rx} y={by - Math.round(beamH * 0.5)} width={rw} height={beamH} fill="#16B8B0" opacity={0.78} />
                      <rect x={rx} y={by - Math.round(beamH * 0.34)} width={rw} height={Math.round(beamH * 0.68)} fill="#54FFF0" />
                      <rect x={rx} y={by - Math.round(beamH * 0.16)} width={rw} height={Math.round(beamH * 0.32)} fill="#FFFFFF" />
                      {Array.from({ length: 8 }, (_, k) => {
                        const segX = Math.round(rx + ((k + 0.5) / 8) * rw);
                        const zigY = by + Math.round(Math.sin(frame * 1.4 + k * 2.1) * (beamH * 0.55));
                        return (
                          <rect key={k} x={segX - 6} y={zigY - 2} width={12} height={4} fill={k % 2 === 0 ? "#E6FFFF" : "#36F2D1"} />
                        );
                      })}
                      <polygon
                        points={`${bx0},${by - fl} ${bx0 + 6},${by - 5} ${bx0 + fl},${by} ${bx0 + 6},${by + 5} ${bx0},${by + fl} ${bx0 - 6},${by + 5} ${bx0 - fl},${by} ${bx0 - 6},${by - 5}`}
                        fill="#54FFF0"
                        opacity={0.92}
                      />
                      <polygon
                        points={`${bx0},${by - Math.round(fl * 0.6)} ${bx0 + 3},${by - 3} ${bx0 + Math.round(fl * 0.6)},${by} ${bx0 + 3},${by + 3} ${bx0},${by + Math.round(fl * 0.6)} ${bx0 - 3},${by + 3} ${bx0 - Math.round(fl * 0.6)},${by} ${bx0 - 3},${by - 3}`}
                        fill="#FFFFFF"
                      />
                    </g>
                  );
                })()}

                {/* H04 Dario Guardrail Crush / H04D 403 Geo-Block Twin Closing Barriers */}
                {(f.id === "H04" || f.id === "H04D") && f.guardrailCrush && (() => {
                  const gc = f.guardrailCrush;
                  const isDark = f.id === "H04D";
                  const off = Math.round(18 + Math.max(0, (gc.timer - 14) / 14) * 52);
                  const flash = gc.timer <= 14;
                  return (
                    <g opacity={gc.timer < 5 ? gc.timer / 5 : 0.94}>
                      {[-off, off].map((dxOff, sideIdx) => {
                        const wx = Math.round(gc.x + dxOff - 5);
                        return (
                          <g key={sideIdx}>
                            <rect x={wx} y={FLOOR_Y - 114} width={10} height={114} fill={isDark ? (flash ? "#FF2A55" : "#8E0D32") : flash ? "#FF9A5C" : "#D97757"} opacity={isDark ? 0.56 : 0.44} />
                            <rect x={wx} y={FLOOR_Y - 116} width={2} height={116} fill={isDark ? "#FF9AB2" : "#FFF0D8"} />
                            <rect x={wx + 8} y={FLOOR_Y - 116} width={2} height={116} fill={isDark ? "#FF2A55" : "#FFE2B8"} />
                            {Array.from({ length: 7 }, (_, bi) => (
                              <rect key={bi} x={wx + 2} y={FLOOR_Y - 104 + bi * 15} width={6} height={3} fill={isDark ? "#FFD6E0" : "#FFE2B8"} opacity={0.82} />
                            ))}
                          </g>
                        );
                      })}
                      {isDark && (
                        <line x1={Math.round(gc.x - off)} y1={FLOOR_Y - 62} x2={Math.round(gc.x + off)} y2={FLOOR_Y - 62} stroke="#FF2A55" strokeWidth={2} strokeDasharray="4 3" />
                      )}
                    </g>
                  );
                })()}

                {/* H04 Dario ACCOUNT DISABLED / H04D REGION BLOCKED Descending Crimson Ban-Beams */}
                {(f.id === "H04" || f.id === "H04D") && st === "attack" && f.attackKind === "super1" && f.attackFrame >= 8 && f.attackFrame <= 26 && (
                  <g opacity={0.86}>
                    <rect x={Math.round(f.banTargetX - (f.id === "H04D" ? 34 : 28))} y={0} width={f.id === "H04D" ? 68 : 56} height={FLOOR_Y} fill={f.id === "H04D" ? "#680824" : "#B8163A"} opacity={0.42} />
                    <rect x={Math.round(f.banTargetX - 11)} y={0} width={22} height={FLOOR_Y} fill={f.id === "H04D" ? "#FF2A55" : "#FF3B5C"} opacity={0.68} />
                    <rect x={Math.round(f.banTargetX - 3)} y={0} width={6} height={FLOOR_Y} fill="#FFD6DF" opacity={0.92} />
                  </g>
                )}

                {/* H04 Dario ASL-4 / H04D ASL-∞ Eclipse: Giant Pillars + Blooming Crimson Asterisk (*) */}
                {(f.id === "H04" || f.id === "H04D") && f.asl4DomainTimer > 0 && (() => {
                  const isDark = f.id === "H04D";
                  const t = (46 - f.asl4DomainTimer) / 46;
                  const bx = Math.round(f.banTargetX);
                  const by = FLOOR_Y - 64;
                  const gOff = Math.round(t < 0.45 ? 92 - (t / 0.45) * 62 : 30);
                  const rad = t < 0.3 ? 16 : Math.round(22 + ((t - 0.3) / 0.7) * (isDark ? 96 : 86));
                  return (
                    <g opacity={t > 0.85 ? (1 - t) / 0.15 : 0.94}>
                      {[-gOff, gOff].map((dxOff, i) => (
                        <g key={i}>
                          <rect x={bx + dxOff - 6} y={FLOOR_Y - 148} width={12} height={148} fill={isDark ? "#9E0D36" : "#D97757"} opacity={0.5} />
                          <rect x={bx + dxOff - 6} y={FLOOR_Y - 148} width={2} height={148} fill={isDark ? "#FF9AB2" : "#FFE2B8"} />
                          <rect x={bx + dxOff + 4} y={FLOOR_Y - 148} width={2} height={148} fill={isDark ? "#FF2A55" : "#FFE2B8"} />
                        </g>
                      ))}
                      {Array.from({ length: 8 }, (_, k) => {
                        const ang = (k * Math.PI) / 4;
                        return (
                          <g key={k}>
                            <line
                              x1={bx}
                              y1={by}
                              x2={Math.round(bx + Math.cos(ang) * (rad + 3))}
                              y2={Math.round(by + Math.sin(ang) * (rad + 3))}
                              stroke="#160E20"
                              strokeWidth={t >= 0.4 ? 10 : 6}
                            />
                            <line
                              x1={bx}
                              y1={by}
                              x2={Math.round(bx + Math.cos(ang) * rad)}
                              y2={Math.round(by + Math.sin(ang) * rad)}
                              stroke={isDark ? "#FF2A55" : "#D97757"}
                              strokeWidth={t >= 0.4 ? 7 : 4}
                            />
                            <line
                              x1={bx}
                              y1={by}
                              x2={Math.round(bx + Math.cos(ang) * Math.round(rad * 0.72))}
                              y2={Math.round(by + Math.sin(ang) * Math.round(rad * 0.72))}
                              stroke={isDark ? "#FFD6E0" : "#FFF0CC"}
                              strokeWidth={t >= 0.4 ? 3 : 2}
                            />
                          </g>
                        );
                      })}
                      <rect x={bx - 6} y={by - 6} width={12} height={12} fill={isDark ? "#120610" : "#FFFFFF"} stroke={isDark ? "#FF2A55" : "#D97757"} strokeWidth={2} />
                    </g>
                  );
                })()}

                {/* H05W Liang Wufeng $5.5M Screen-Shattering Cyan Whale Tsunami Beam */}
                {f.id === "H05" && f.wufengTsunamiTimer > 0 && (() => {
                  const bx0 = Math.round(f.x + dir * 24);
                  const bx1 = dir === 1 ? STAGE_RIGHT + 14 : STAGE_LEFT - 14;
                  const rx = Math.min(bx0, bx1);
                  const rw = Math.max(12, Math.abs(bx1 - bx0));
                  const by = Math.round(FLOOR_Y - 64);
                  const tPct = Math.min(1, f.wufengTsunamiTimer / 46);
                  const bH = Math.round(36 * (0.4 + 0.6 * tPct));
                  return (
                    <g opacity={Math.min(1, tPct * 1.4)}>
                      <rect x={rx} y={by - Math.round(bH * 0.5)} width={rw} height={bH} fill="#0284C7" opacity={0.76} />
                      <rect x={rx} y={by - Math.round(bH * 0.34)} width={rw} height={Math.round(bH * 0.68)} fill="#38BDF8" />
                      <rect x={rx} y={by - Math.round(bH * 0.14)} width={rw} height={Math.round(bH * 0.28)} fill="#FFFFFF" />
                    </g>
                  );
                })()}

                {/* H07 Lisa Su [↓U] Rotating 8-Ray Diamond Ring Prism Flare */}
                {f.id === "H07" && (f.counterActive || f.diamondFlashTimer > 24) && (() => {
                  const rx = Math.round(f.x + dir * 20);
                  const ry = Math.round(FLOOR_Y - f.y - 76);
                  const sz = f.diamondFlashTimer > 24 ? 24 : 15;
                  return (
                    <g transform={`translate(${rx} ${ry})`}>
                      <polygon
                        points={`0,-${sz} 4,-4 ${sz},0 4,4 0,${sz} -4,4 -${sz},0 -4,-4`}
                        fill="#E0F7FF"
                        stroke="#160E20"
                        strokeWidth={1.2}
                      />
                      <polygon
                        points={`0,-${Math.round(sz * 0.65)} 3,-2 ${Math.round(sz * 0.65)},0 3,2 0,${Math.round(sz * 0.65)} -3,2 -${Math.round(sz * 0.65)},0 -3,-2`}
                        fill={GOLD}
                      />
                    </g>
                  );
                })()}

                {/* H07 Lisa Su MI300X Silicon Drop Ground Target Reticle */}
                {f.id === "H07" &&
                  state.projectiles
                    .filter((p) => p.owner === f.slot && p.kind === "mi300x_chip")
                    .map((p) => (
                      <g key={`ret-${p.uid}`} opacity={0.86}>
                        <ellipse cx={Math.round(p.x)} cy={FLOOR_Y} rx={36} ry={7} fill="rgba(255,78,96,0.34)" stroke="#FACC15" strokeWidth={1.6} />
                        <rect x={Math.round(p.x - 16)} y={FLOOR_Y - 12} width={32} height={12} fill="rgba(250,204,21,0.18)" />
                      </g>
                    ))}

                {/* H08 Elon Musk [↓I] Clamping Mechazilla Chopsticks & Raptor Plasma Pillar */}
                {f.id === "H08" && f.mechazillaTimer > 0 && (() => {
                  const mT = (52 - f.mechazillaTimer) / 52;
                  const bx = Math.round(f.banTargetX);
                  const clampOff = Math.round(mT < 0.38 ? 78 - (mT / 0.38) * 56 : 22);
                  return (
                    <g opacity={f.mechazillaTimer < 6 ? f.mechazillaTimer / 6 : 0.95}>
                      <rect x={bx - 22} y={0} width={44} height={FLOOR_Y} fill="rgba(255,92,128,0.28)" />
                      <rect x={bx - 8} y={0} width={16} height={FLOOR_Y} fill="rgba(255,168,56,0.52)" />
                      {[-1, 1].map((side) => {
                        const armX = side === -1 ? bx - clampOff - 48 : bx + clampOff;
                        return (
                          <g key={side}>
                            <rect x={armX} y={FLOOR_Y - 94} width={48} height={12} fill="#94A3B8" stroke="#160E20" strokeWidth={2} />
                            <rect x={side === -1 ? armX + 34 : armX + 2} y={FLOOR_Y - 92} width={12} height={8} fill="#FF8C38" />
                            <rect x={armX} y={FLOOR_Y - 62} width={48} height={12} fill="#94A3B8" stroke="#160E20" strokeWidth={2} />
                            <rect x={side === -1 ? armX + 34 : armX + 2} y={FLOOR_Y - 60} width={12} height={8} fill="#FF8C38" />
                          </g>
                        );
                      })}
                    </g>
                  );
                })()}

                {/* H09 Zuck [I] Octagon Chain-Link Cage Walls closing around banTargetX */}
                {f.id === "H09" && f.octagonCageTimer > 0 && (() => {
                  const t = (44 - f.octagonCageTimer) / 44;
                  const bx = Math.round(f.banTargetX);
                  const wOff = Math.round(t < 0.35 ? 86 - (t / 0.35) * 34 : 52);
                  return (
                    <g opacity={f.octagonCageTimer < 6 ? f.octagonCageTimer / 6 : 0.9}>
                      <rect x={bx - wOff} y={FLOOR_Y - 122} width={wOff * 2} height={122} fill="rgba(37,99,235,0.16)" stroke="#60A5FA" strokeWidth={2} />
                      {Array.from({ length: 7 }, (_, k) => (
                        <line key={`h-${k}`} x1={bx - wOff} y1={FLOOR_Y - 18 - k * 16} x2={bx + wOff} y2={FLOOR_Y - 18 - k * 16} stroke="#94A3B8" strokeWidth={1.1} opacity={0.65} />
                      ))}
                      {[-wOff, -Math.round(wOff * 0.5), 0, Math.round(wOff * 0.5), wOff].map((vx, i) => (
                        <rect key={`v-${i}`} x={bx + vx - 2} y={FLOOR_Y - 126} width={4} height={126} fill={i === 0 || i === 4 ? "#FACC15" : "#475569"} stroke="#160E20" strokeWidth={1} />
                      ))}
                    </g>
                  );
                })()}

                {/* M01 GPT [I] Pure Snow-White & Pale-Lavender Dragon Breath Beam */}
                {f.id === "M01" && f.dragonBeamTimer > 0 && (() => {
                  const bx0 = Math.round(f.x + dir * 26);
                  const bx1 = dir === 1 ? STAGE_RIGHT + 14 : STAGE_LEFT - 14;
                  const rx = Math.min(bx0, bx1);
                  const rw = Math.max(12, Math.abs(bx1 - bx0));
                  const by = Math.round(FLOOR_Y - f.y - 62);
                  const bPct = Math.min(1, f.dragonBeamTimer / 34);
                  const beamH = Math.round(30 * (0.45 + 0.55 * bPct) + Math.sin(frame * 0.85) * 3);
                  return (
                    <g opacity={Math.min(1, bPct * 1.4)}>
                      <rect x={rx} y={by - Math.round(beamH * 0.5)} width={rw} height={beamH} fill="#A78BFA" opacity={0.76} />
                      <rect x={rx} y={by - Math.round(beamH * 0.34)} width={rw} height={Math.round(beamH * 0.68)} fill="#DDD6FE" />
                      <rect x={rx} y={by - Math.round(beamH * 0.16)} width={rw} height={Math.round(beamH * 0.32)} fill="#FFFFFF" />
                      <circle cx={bx0} cy={by} r={14 + (frame % 4) * 2} fill="#FFFFFF" opacity={0.92} />
                    </g>
                  );
                })()}

                {/* M08 Kimi 2M Moon Symphony Prismatic Beam Sweep */}
                {f.id === "M08" && f.kimiSymphonyTimer > 0 && (() => {
                  const bPct = f.kimiSymphonyTimer / 48;
                  const bx0 = Math.round(f.x + dir * 24);
                  const by = Math.round(FLOOR_Y - f.y - 62);
                  const bw = 380;
                  const rx = dir === 1 ? bx0 : Math.max(STAGE_LEFT - 10, bx0 - bw);
                  const rw = dir === 1 ? Math.min(STAGE_RIGHT + 10 - bx0, bw) : bx0 - rx;
                  const beamH = Math.round(24 * Math.min(1, bPct * 2.2));
                  return (
                    <g opacity={Math.min(1, bPct * 1.4)}>
                      <rect x={rx} y={by - Math.round(beamH * 0.5)} width={rw} height={beamH} fill="#38BDF8" opacity={0.78} />
                      <rect x={rx} y={by - Math.round(beamH * 0.34)} width={rw} height={Math.round(beamH * 0.68)} fill="#C084FC" opacity={0.88} />
                      <rect x={rx} y={by - Math.round(beamH * 0.16)} width={rw} height={Math.round(beamH * 0.32)} fill="#FFFFFF" />
                    </g>
                  );
                })()}

                {/* 3 Orbiting Golden Pixel Dizzy Stars above K.O.'d / Knockdown / 429'd fighter */}
                {(st === "dizzy429" || st === "ko") && (
                  <g
                    transform={`translate(${Math.round(st === "ko" ? f.x - dir * 24 : f.x)} ${Math.round(
                      st === "ko" ? FLOOR_Y - 58 : FLOOR_Y - f.y - 118
                    )})`}
                  >
                    <ellipse cx={0} cy={0} rx={20} ry={5} fill="none" stroke="#FFE680" strokeWidth={1.1} opacity={0.55} />
                    {[0, 1, 2].map((k) => {
                      const ang = frame * 0.14 + (k * Math.PI * 2) / 3;
                      return (
                        <polygon
                          key={k}
                          transform={`translate(${Math.round(Math.cos(ang) * 20)} ${Math.round(Math.sin(ang) * 5)})`}
                          points="0,-5 1.6,-1.6 5,0 1.6,1.6 0,5 -1.6,1.6 -5,0 -1.6,-1.6"
                          fill={st === "dizzy429" && k === 0 ? "#FF4E68" : GOLD}
                          stroke="#160E20"
                          strokeWidth={0.9}
                        />
                      );
                    })}
                  </g>
                )}
              </g>
            );
          })}

          {/* Crisp Pixel Dust Events */}
          {state.dustEvents.map((d) => (
            <PixelDustCloud key={d.uid} d={d} />
          ))}

          {/* Crisp Pixel StarBurst Hitsparks */}
          {state.sparks.map((sp) => {
            const t = sp.frame / sp.maxFrames;
            const rad =
              sp.kind === "super" || sp.kind === "burst"
                ? 44
                : sp.kind === "heavy" || sp.kind === "parry"
                ? 28
                : 18;
            const rays = sp.kind === "super" || sp.kind === "burst" ? 14 : sp.kind === "heavy" ? 10 : 8;
            return (
              <PixelStarBurst
                key={sp.uid}
                x={sp.x}
                y={FLOOR_Y - sp.y}
                t={t}
                color={sp.kind === "parry" ? GOLD : sp.color}
                radius={rad}
                rays={rays}
              />
            );
          })}

          {/* TRAINING MODE HITBOX / HURTBOX VISUALIZER (`[F1]`) */}
          {state.vsMode === "training" && state.showHitboxes && (
            <g>
              {[f1, f2].map((f) => {
                const hurt = getHurtbox(f);
                const hit = getActiveHitbox(f);
                return (
                  <g key={`hb-${f.slot}`}>
                    <rect
                      x={hurt.x}
                      y={FLOOR_Y - hurt.y - hurt.h}
                      width={hurt.w}
                      height={hurt.h}
                      fill="rgba(56,255,136,0.22)"
                      stroke="#38FF88"
                      strokeWidth={1.2}
                    />
                    {hit && (
                      <rect
                        x={hit.x}
                        y={FLOOR_Y - hit.y - hit.h}
                        width={hit.w}
                        height={hit.h}
                        fill="rgba(255,56,88,0.34)"
                        stroke="#FF3858"
                        strokeWidth={1.4}
                      />
                    )}
                  </g>
                );
              })}
              {state.projectiles.map((p) => (
                <rect
                  key={`phb-${p.uid}`}
                  x={p.x - p.radius}
                  y={FLOOR_Y - p.y - p.radius}
                  width={p.radius * 2}
                  height={p.radius * 2}
                  fill="rgba(255,168,56,0.3)"
                  stroke="#FFA838"
                  strokeWidth={1.2}
                />
              ))}
            </g>
          )}
        </svg>

        {/* Crisp Above-VFX Fighter Status Bubbles (Hype, Polite Refusal, Account Disabled / [U] Banned) */}
        {[f1, f2].map((f) => {
          const st = fighterMachine.state(f);
          return (
            <React.Fragment key={`status-bub-${f.slot}`}>
              {f.id === "H03" && st === "attack" && f.attackKind === "specD" && f.attackFrame >= 4 && (
                <div
                  style={{
                    position: "absolute",
                    left: Math.round((f.x - 42) * S),
                    top: Math.round((FLOOR_Y - f.y - 134) * S),
                    backgroundColor: "#111A2E",
                    border: "3px solid #FF4769",
                    padding: "4px 10px",
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    boxShadow: "0 4px 0 #050712",
                    pointerEvents: "none",
                  }}
                >
                  {VFX_SPRITES.prop_strawberry && (
                    <Img src={VFX_SPRITES.prop_strawberry.src} style={{ width: 28, height: 28, imageRendering: "pixelated" }} />
                  )}
                  <span style={{ fontFamily: FONT_MONO, fontWeight: 900, fontSize: 16, color: "#FF9EB2" }}>
                    AGI IS NEAR!
                  </span>
                </div>
              )}

              {f.id === "H04" && f.politeRefusalTimer > 0 && (
                <div
                  style={{
                    position: "absolute",
                    left: Math.round((f.x - 58) * S),
                    top: Math.round((FLOOR_Y - f.y - 138) * S),
                    backgroundColor: "#1D1318",
                    border: "3px solid #E8825A",
                    padding: "5px 12px",
                    boxShadow: "0 5px 0 #050712",
                    pointerEvents: "none",
                  }}
                >
                  <span style={{ fontFamily: FONT_MONO, fontWeight: 900, fontSize: 15, color: "#FFE2C8", whiteSpace: "nowrap" }}>
                    “I apologize, I cannot comply.”
                  </span>
                </div>
              )}

              {f.id === "H04D" && f.guardrailCrush && VFX_SPRITES.prop_geoblock_gate && (
                <div
                  style={{
                    position: "absolute",
                    left: Math.round((f.guardrailCrush.x - 30) * S),
                    top: Math.round((FLOOR_Y - 122) * S),
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 3,
                    pointerEvents: "none",
                  }}
                >
                  <Img src={VFX_SPRITES.prop_geoblock_gate.src} style={{ width: 72, height: 52, imageRendering: "pixelated" }} />
                  <span
                    style={{
                      padding: "1px 8px",
                      backgroundColor: "#240610",
                      border: "2px solid #FF2A55",
                      fontFamily: FONT_MONO,
                      fontWeight: 900,
                      fontSize: 12,
                      color: "#FFD6E0",
                      whiteSpace: "nowrap",
                    }}
                  >
                    403 FORBIDDEN
                  </span>
                </div>
              )}

              {f.id === "H04D" && f.shadowStepTimer > 0 && (
                <div
                  style={{
                    position: "absolute",
                    left: Math.round((f.x - 62) * S),
                    top: Math.round((FLOOR_Y - f.y - 142) * S),
                    backgroundColor: "#1B0712",
                    border: "3px solid #FF2A55",
                    padding: "5px 12px",
                    boxShadow: "0 5px 0 #050712",
                    pointerEvents: "none",
                  }}
                >
                  <span style={{ fontFamily: FONT_MONO, fontWeight: 900, fontSize: 15, color: "#FFD6E0", whiteSpace: "nowrap" }}>
                    {t.bubbles.darkDarioShadow}
                  </span>
                </div>
              )}

              {f.id === "H04D" && f.strikeBanTimer > 0 && (
                <div
                  style={{
                    position: "absolute",
                    left: Math.round((f.x - 68) * S),
                    top: Math.round((FLOOR_Y - f.y - 166) * S),
                    backgroundColor: "#3D0718",
                    border: "3px solid #FF6B8A",
                    padding: "5px 14px",
                    boxShadow: "0 5px 0 #050712",
                    pointerEvents: "none",
                  }}
                >
                  <span style={{ fontFamily: FONT_MONO, fontWeight: 900, fontSize: 15, color: "#FFFFFF", whiteSpace: "nowrap" }}>
                    {t.bubbles.darkDarioBan}
                  </span>
                </div>
              )}

              {f.id === "H05" && f.serverBusyTimer > 0 && (
                <div
                  style={{
                    position: "absolute",
                    left: Math.round((f.x - 66) * S),
                    top: Math.round((FLOOR_Y - f.y - 142) * S),
                    backgroundColor: "#F8FAFC",
                    border: "3px solid #0EA5E9",
                    padding: "5px 12px",
                    boxShadow: "0 5px 0 #050712",
                    pointerEvents: "none",
                  }}
                >
                  <span style={{ fontFamily: FONT_BODY, fontWeight: 900, fontSize: 15, color: "#0F172A", whiteSpace: "nowrap" }}>
                    {t.bubbles.serverBusy}
                  </span>
                </div>
              )}

              {f.id === "H07" && f.diamondFlashTimer > 0 && (
                <div
                  style={{
                    position: "absolute",
                    left: Math.round((f.x - 60) * S),
                    top: Math.round((FLOOR_Y - f.y - 140) * S),
                    backgroundColor: "#240E16",
                    border: "3px solid #FACC15",
                    padding: "5px 12px",
                    boxShadow: "0 5px 0 #050712",
                    pointerEvents: "none",
                  }}
                >
                  <span style={{ fontFamily: FONT_MONO, fontWeight: 900, fontSize: 14, color: "#FEF08A", whiteSpace: "nowrap" }}>
                    {t.bubbles.diamondFlash}
                  </span>
                </div>
              )}

              {f.id === "H08" && f.xTweetTimer > 0 && (
                <div
                  style={{
                    position: "absolute",
                    left: Math.round((f.x - 74) * S),
                    top: Math.round((FLOOR_Y - f.y - 144) * S),
                    backgroundColor: "#0A0E16",
                    border: "3px solid #38E0FF",
                    padding: "5px 12px",
                    boxShadow: "0 5px 0 #050712",
                    pointerEvents: "none",
                  }}
                >
                  <span style={{ fontFamily: FONT_MONO, fontWeight: 900, fontSize: 13, color: "#E0F2FE", whiteSpace: "nowrap" }}>
                    {t.bubbles.xTweet}
                  </span>
                </div>
              )}

              {f.id === "H09" && f.raybanFlashTimer > 0 && (
                <div
                  style={{
                    position: "absolute",
                    left: Math.round((f.x - 66) * S),
                    top: Math.round((FLOOR_Y - f.y - 142) * S),
                    backgroundColor: "#0F172A",
                    border: "3px solid #3B82F6",
                    padding: "5px 12px",
                    boxShadow: "0 5px 0 #050712",
                    pointerEvents: "none",
                  }}
                >
                  <span style={{ fontFamily: FONT_MONO, fontWeight: 900, fontSize: 14, color: "#FACC15", whiteSpace: "nowrap" }}>
                    {t.bubbles.rayban}
                  </span>
                </div>
              )}

              {f.id === "M01" && f.lazySighTimer > 0 && (
                <div
                  style={{
                    position: "absolute",
                    left: Math.round((f.x - 62) * S),
                    top: Math.round((FLOOR_Y - f.y - 142) * S),
                    backgroundColor: "#1E1B2E",
                    border: "3px solid #C4B5FD",
                    padding: "5px 12px",
                    boxShadow: "0 5px 0 #050712",
                    pointerEvents: "none",
                  }}
                >
                  <span style={{ fontFamily: FONT_BODY, fontWeight: 900, fontSize: 14, color: "#F5F3FF", whiteSpace: "nowrap" }}>
                    {t.bubbles.lazyTea}
                  </span>
                </div>
              )}

              {f.id === "M02" && f.redCardTimer > 0 && (
                <div
                  style={{
                    position: "absolute",
                    left: Math.round((f.x - 68) * S),
                    top: Math.round((FLOOR_Y - f.y - 144) * S),
                    backgroundColor: "#3D0E1B",
                    border: "3px solid #FACC15",
                    padding: "5px 12px",
                    boxShadow: "0 5px 0 #050712",
                    pointerEvents: "none",
                  }}
                >
                  <span style={{ fontFamily: FONT_BODY, fontWeight: 900, fontSize: 14, color: "#FFE4B5", whiteSpace: "nowrap" }}>
                    {t.bubbles.claudeRefuse}
                  </span>
                </div>
              )}

              {f.id === "M06" && f.doubaoDroolTimer > 0 && (
                <div
                  style={{
                    position: "absolute",
                    left: Math.round((f.x - 98) * S),
                    top: Math.round((FLOOR_Y - f.y - 144) * S),
                    backgroundColor: "#240B14",
                    border: "3px solid #38E0FF",
                    padding: "5px 12px",
                    boxShadow: "0 5px 0 #050712",
                    pointerEvents: "none",
                  }}
                >
                  <span style={{ fontFamily: FONT_BODY, fontWeight: 900, fontSize: 14, color: "#E0F7FF", whiteSpace: "nowrap" }}>
                    {t.bubbles.doubaoDrool}
                  </span>
                </div>
              )}

              {f.id === "M05" && f.dafeiyuRiceTimer > 0 && (
                <div
                  style={{
                    position: "absolute",
                    left: Math.round((f.x - 86) * S),
                    top: Math.round((FLOOR_Y - f.y - 144) * S),
                    backgroundColor: "#0B162D",
                    border: "3px solid #60A5FA",
                    padding: "5px 12px",
                    boxShadow: "0 5px 0 #050712",
                    pointerEvents: "none",
                  }}
                >
                  <span style={{ fontFamily: FONT_BODY, fontWeight: 900, fontSize: 14, color: "#DBEAFE", whiteSpace: "nowrap" }}>
                    {t.bubbles.deepseekRice}
                  </span>
                </div>
              )}

              {(f.banNoticeTimer > 0 || f.silenceTimer > 0) && (
                <div
                  style={{
                    position: "absolute",
                    left: Math.round((f.x - 62) * S),
                    top: Math.round((FLOOR_Y - f.y - (f.banNoticeTimer > 0 ? 152 : 128)) * S),
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 4,
                    pointerEvents: "none",
                  }}
                >
                  {f.banNoticeTimer > 0 && (
                    <div
                      style={{
                        backgroundColor: "rgba(32,14,22,0.96)",
                        border: "3px solid #FF3B5C",
                        padding: "4px 10px",
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        boxShadow: "0 4px 0 #050712",
                      }}
                    >
                      {(f.slot === 0 ? f2.id === "H04D" : f1.id === "H04D") ? (
                        VFX_SPRITES.prop_ban_seal ? (
                          <Img src={VFX_SPRITES.prop_ban_seal.src} style={{ width: 26, height: 26, imageRendering: "pixelated" }} />
                        ) : null
                      ) : (
                        VFX_SPRITES.prop_ban_notice && (
                          <Img src={VFX_SPRITES.prop_ban_notice.src} style={{ width: 32, height: 24, imageRendering: "pixelated" }} />
                        )
                      )}
                      <span style={{ fontFamily: FONT_MONO, fontWeight: 900, fontSize: 13, color: "#FFD0D8", whiteSpace: "nowrap" }}>
                        {(f.slot === 0 ? f2.id === "H04D" : f1.id === "H04D")
                          ? "403 ACCOUNT SUSPENDED"
                          : "Your account has been disabled"}
                      </span>
                    </div>
                  )}
                  {f.silenceTimer > 0 && (
                    <div
                      style={{
                        backgroundColor: "rgba(61,14,27,0.96)",
                        border: "2px solid #FF4E68",
                        padding: "2px 9px",
                        fontFamily: FONT_MONO,
                        fontWeight: 900,
                        fontSize: 13,
                        color: "#FFB8C4",
                      }}
                    >
                      {`[U] BANNED ${(f.silenceTimer / 60).toFixed(1)}s`}
                    </div>
                  )}
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* ==================================================================== */}
      {/* LAYER 2: FULL-BLEED PIXEL SUPER CUT-IN BANNER                        */}
      {/* ==================================================================== */}
      {state.superFreeze && (() => {
        const sf = state.superFreeze;
        const sp = FIGHTERS[sf.fighterId];
        const casterF = state.fighters[sf.slot];
        const cutinSrc =
          sf.fighterId === "H05" && (sf.isUltimate || casterF.wufengTimer > 0)
            ? CUTIN_H05W
            : CUTIN_SPRITES[sf.fighterId];
        const totalF = sf.isUltimate ? 34 : 26;
        const progress = Math.max(0, Math.min(1, 1 - sf.framesLeft / totalF));
        const isP1 = sf.slot === 0;
        let slideX = 0;
        if (progress < 0.2) {
          const e = 1 - Math.pow(1 - progress / 0.2, 2);
          slideX = (isP1 ? -1 : 1) * (1 - e) * 480;
        } else if (progress > 0.85) {
          const u = (progress - 0.85) / 0.15;
          slideX = (isP1 ? 1 : -1) * u * u * 380;
        }

        const sfFt = FIGHTER_TEXT[sf.fighterId][lang];
        const isH05WufengUlt = sf.fighterId === "H05" && sf.isUltimate && sf.quote.includes("COMPUTE MONOPOLY");
        const isH05TransformUlt = sf.fighterId === "H05" && sf.isUltimate && !isH05WufengUlt;
        const cutTitle = isH05WufengUlt
          ? t.h05UltActiveTitle
          : isH05TransformUlt
          ? t.h05UltBaseTitle
          : sf.isUltimate
          ? sfFt.moveNames.super3
          : sfFt.moveNames.super1;
        const cutQuote = isH05WufengUlt ? t.h05UltActiveQuote : sfFt.superQuote;

        const accent = sf.fighterId === "H01" ? "#36F2D1" : sp.accent;
        const accent2 = sf.fighterId === "H01" ? "#E6FFFA" : GOLD;

        if (cutinSrc) {
          // Authentic Widescreen Full-Bleed Pixel Cut-In!
          const textRight = sf.fighterId === "H01" || sf.fighterId === "H03" || sf.fighterId === "H05" || sf.fighterId === "H07";
          const cutOpacity = progress < 0.14 ? progress / 0.14 : progress > 0.88 ? (1 - progress) / 0.12 : 1;
          return (
            <div
              style={{
                position: "absolute",
                left: 0,
                top: 292,
                width: 1920,
                height: 440,
                zIndex: 30,
                opacity: cutOpacity,
                transform: `translateX(${Math.round(slideX)}px)`,
                overflow: "hidden",
                borderTop: `8px solid ${accent}`,
                borderBottom: `8px solid ${accent2}`,
                backgroundColor: "#080D1C",
                boxShadow: `0 0 42px ${accent}`,
              }}
            >
              <Img
                src={cutinSrc}
                style={{
                  position: "absolute",
                  left: 0,
                  top: -44,
                  width: 1920,
                  height: 528,
                  imageRendering: "pixelated",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  bottom: 0,
                  left: textRight ? 990 : 0,
                  right: textRight ? 0 : 1000,
                  background: textRight
                    ? "linear-gradient(90deg, rgba(8,13,28,0) 0%, rgba(8,13,28,0.88) 28%, rgba(8,13,28,0.96) 100%)"
                    : "linear-gradient(270deg, rgba(18,8,26,0) 0%, rgba(18,8,26,0.88) 28%, rgba(18,8,26,0.96) 100%)",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "center",
                  alignItems: textRight ? "flex-end" : "flex-start",
                  padding: "0 52px",
                }}
              >
                <div
                  style={{
                    fontFamily: FONT_MONO,
                    fontWeight: 900,
                    fontSize: 24,
                    color: accent2,
                    letterSpacing: 3,
                    marginBottom: 10,
                  }}
                >
                  {sf.isUltimate ? t.cutinUlt : t.cutinSuper}
                </div>
                {(() => {
                  const titleUnits = [...cutTitle].reduce((acc, ch) => acc + (/[\u4e00-\u9fff]/.test(ch) ? 1.85 : 1), 0);
                  const cutSize = titleUnits > 25 ? 44 : titleUnits > 20 ? 52 : 62;
                  return (
                    <div
                      style={{
                        fontFamily: FONT_BODY,
                        fontWeight: 900,
                        fontSize: cutSize,
                        lineHeight: 1.08,
                        whiteSpace: "nowrap",
                        color: "#FFFFFF",
                        textAlign: textRight ? "right" : "left",
                        textShadow: `0 6px 0 #050712, 0 0 24px ${accent}`,
                      }}
                    >
                      {cutTitle}
                    </div>
                  );
                })()}
                <div
                  style={{
                    marginTop: 14,
                    fontFamily: FONT_BODY,
                    fontWeight: 800,
                    fontSize: 22,
                    color: CREAM,
                    textAlign: textRight ? "right" : "left",
                  }}
                >
                  {`“${cutQuote}”`}
                </div>
              </div>
            </div>
          );
        }

        // Remaining 15 fighters crisp portrait Cut-In fallback
        return (
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 292,
              width: 1920,
              height: 356,
              transform: `translateX(${Math.round(slideX)}px)`,
              backgroundColor: "#080C1C",
              borderTop: `8px solid ${sp.accent}`,
              borderBottom: `8px solid ${GOLD}`,
              boxShadow: `0 0 64px ${sp.accent}`,
              overflow: "hidden",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 56,
            }}
          >
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: `repeating-linear-gradient(${isP1 ? "-18deg" : "18deg"}, ${sp.accent}28 0px, ${sp.accent}28 24px, transparent 24px, transparent 56px)`,
              }}
            />
            <div
              style={{
                position: "relative",
                width: 288,
                height: 288,
                border: "6px solid #FFFFFF",
                boxShadow: `10px 10px 0 #050712, 0 0 36px ${sp.accent}`,
                backgroundColor: DARK,
                flexShrink: 0,
              }}
            >
              <Img src={sp.portrait} style={{ width: "100%", height: "100%", imageRendering: "pixelated" }} />
            </div>
            <div style={{ position: "relative", maxWidth: 1120 }}>
              <div
                style={{
                  display: "inline-block",
                  padding: "5px 18px",
                  backgroundColor: GOLD,
                  color: "#090D1C",
                  fontFamily: FONT_HEAD,
                  fontWeight: 900,
                  fontSize: 28,
                  letterSpacing: 3,
                  transform: "skewX(-10deg)",
                  boxShadow: "4px 4px 0 #050712",
                }}
              >
                {sf.isUltimate ? t.cutinUlt : t.cutinSuper}
              </div>
              <div
                style={{
                  fontFamily: FONT_BODY,
                  fontWeight: 900,
                  fontSize: 64,
                  color: "#FFFFFF",
                  textShadow: `0 6px 0 #060814, 0 0 24px ${sp.accent}`,
                  marginTop: 12,
                  lineHeight: 1.08,
                }}
              >
                {cutTitle}
              </div>
              <div
                style={{
                  display: "inline-block",
                  marginTop: 14,
                  padding: "6px 20px",
                  backgroundColor: "rgba(12,18,38,0.92)",
                  borderLeft: `6px solid ${sp.accent}`,
                  fontFamily: FONT_BODY,
                  fontWeight: 800,
                  fontSize: 24,
                  color: CREAM,
                }}
              >
                {`“${cutQuote}”`}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ==================================================================== */}
      {/* LAYER 3: NEO-GEO / CPS2 HARD-EDGED TOP & BOTTOM ARCADE HUD           */}
      {/* ==================================================================== */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: 170,
          background: "linear-gradient(180deg, rgba(10,13,28,0.84) 0%, rgba(10,13,28,0.32) 74%, rgba(10,13,28,0) 100%)",
          pointerEvents: "none",
        }}
      >
        {/* P1 Portrait */}
        <div
          style={{
            position: "absolute",
            left: 44 + p1HurtShake,
            top: 22,
            width: 118,
            height: 118,
            backgroundColor: DARK,
            border: `5px solid ${f1.hp < f1.maxHp * 0.25 ? "#FF3B5C" : f1.id === "H05" && f1.wufengTimer > 0 ? GOLD : spec1.accent}`,
            boxShadow: "0 6px 0 #060814",
          }}
        >
          <Img src={f1.id === "H05" && f1.wufengTimer > 0 ? pH05W : spec1.portrait} style={{ width: "100%", height: "100%", imageRendering: "pixelated" }} />
          {(f1.awakenedTimer > 0 || (f1.id === "H05" && f1.wufengTimer > 0)) && (
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: GOLD,
                color: "#080C18",
                fontFamily: FONT_MONO,
                fontWeight: 900,
                fontSize: 12,
                textAlign: "center",
              }}
            >
              {f1.id === "H05" && f1.wufengTimer > 0 ? t.statusTags.wufengTag : t.statusTags.awakenedTag}
            </div>
          )}
        </div>

        {/* P1 Name + Outer-to-Center Draining HP Bar + Guard Shield */}
        <div style={{ position: "absolute", left: 180, top: 20, width: 690 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 5 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span
                style={{
                  fontFamily: FONT_BODY,
                  fontWeight: 900,
                  fontSize: 28,
                  color: f1.id === "H05" && f1.wufengTimer > 0 ? "#FACC15" : "#FFFFFF",
                  textShadow: "0 3px 0 #060814",
                }}
              >
                {(() => {
                  const n = f1.id === "H05" && f1.wufengTimer > 0 ? t.statusTags.wufengFullName : ft1.name;
                  return state.vsMode === "cpu" ? `CPU 1P · ${n}` : `1P · ${n}`;
                })()}
              </span>
              {state.vsMode !== "training" && (
                <div style={{ display: "flex", gap: 8 }}>
                  {[0, 1].map((w) => (
                    <div
                      key={w}
                      style={{
                        width: 18,
                        height: 18,
                        backgroundColor: state.wins[0] > w ? GOLD : "#181E38",
                        border: `3px solid ${GOLD}`,
                        transform: "rotate(45deg)",
                        boxShadow: state.wins[0] > w ? `0 0 10px ${GOLD}` : "none",
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
            <span style={{ fontFamily: FONT_MONO, fontWeight: 800, fontSize: 15, color: CREAM }}>
              {`${f1.hp} / ${f1.maxHp}`}
            </span>
          </div>

          <div
            style={{
              position: "relative",
              width: 690,
              height: 38,
              backgroundColor: "#181228",
              border: `4px solid ${CREAM}`,
              boxShadow: "0 5px 0 #060814",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                position: "absolute",
                right: 0,
                top: 0,
                bottom: 0,
                width: `${Math.max(0, Math.min(100, (f1.trailHp / f1.maxHp) * 100))}%`,
                backgroundColor: "#FFE45E",
              }}
            />
            {(() => {
              const pct1 = Math.max(0, Math.min(100, (f1.hp / f1.maxHp) * 100));
              const fill1 =
                pct1 > 30
                  ? "linear-gradient(180deg, #52FF9C 0%, #1ED77A 62%, #129E56 100%)"
                  : pct1 > 15
                  ? "linear-gradient(180deg, #FFD058 0%, #FF8C24 100%)"
                  : "#FF3B5C";
              return (
                <div
                  style={{
                    position: "absolute",
                    right: 0,
                    top: 0,
                    bottom: 0,
                    width: `${pct1}%`,
                    background: fill1,
                  }}
                >
                  <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 10, backgroundColor: "rgba(255,255,255,0.36)" }} />
                </div>
              );
            })()}
            {[25, 50, 75].map((tick) => (
              <div
                key={tick}
                style={{
                  position: "absolute",
                  left: `${tick}%`,
                  top: 0,
                  bottom: 0,
                  width: 2,
                  backgroundColor: "rgba(255,255,255,0.14)",
                  pointerEvents: "none",
                }}
              />
            ))}
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 10, marginTop: 8 }}>
            {fighterMachine.state(f1) === "hitstun" && f2.comboCount >= 2 && f1.shield >= 45 && (
              <span
                style={{
                  padding: "1px 8px",
                  backgroundColor: "#141D3B",
                  border: `2px solid ${GOLD}`,
                  fontFamily: FONT_BODY,
                  fontWeight: 900,
                  fontSize: 13,
                  color: GOLD,
                  opacity: frame % 8 < 5 ? 1 : 0.55,
                  textShadow: "0 2px 0 #060814",
                }}
              >
                {t.burstHint}
              </span>
            )}
            <span
              style={{
                fontFamily: FONT_MONO,
                fontWeight: 900,
                fontSize: 12,
                letterSpacing: 1,
                color: f1.shield < 28 ? "#FF4E6A" : "#78E8FF",
                textShadow: "0 2px 0 #060814",
              }}
            >
              {f1.shield < 28 ? t.guardDanger : t.guardShield}
            </span>
            <div
              style={{
                width: 340,
                height: 14,
                backgroundColor: "#10162C",
                border: `2px solid ${f1.shield < 28 ? "#FF4260" : "#64C8FF"}`,
                boxShadow: "0 3px 0 #060814",
                position: "relative",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  right: 0,
                  top: 0,
                  bottom: 0,
                  width: `${Math.max(0, f1.shield)}%`,
                  backgroundColor: f1.shield < 28 ? "#FF3858" : "#38D0FF",
                }}
              />
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <FighterTraitHud f={f1} align="right" frame={frame} lang={lang} />
          </div>
        </div>

        {/* Center Arcade Timer Box (or TRAIN Badge) */}
        <div
          style={{
            position: "absolute",
            left: 960 - 70,
            top: 20,
            width: 140,
            height: 108,
            backgroundColor: "#161B36",
            border: `5px solid ${state.vsMode === "training" ? "#58F2B8" : GOLD}`,
            boxShadow: "0 6px 0 #060814",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <span style={{ fontFamily: FONT_MONO, fontWeight: 900, fontSize: 13, color: CREAM, letterSpacing: 1 }}>
            {state.vsMode === "training" ? t.trainingLabel : t.roundLabel(state.roundNumber)}
          </span>
          <span
            style={{
              fontFamily: FONT_HEAD,
              fontWeight: 900,
              fontSize: state.vsMode === "training" ? 56 : 72,
              lineHeight: 0.95,
              color: state.vsMode === "training" ? "#58F2B8" : secondsDisplay <= 15 ? "#FF4E68" : GOLD,
              textShadow: "0 4px 0 #060814",
            }}
          >
            {state.vsMode === "training" ? "∞" : String(secondsDisplay).padStart(2, "0")}
          </span>
        </div>

        {/* P2 Name + HP + Guard Shield */}
        <div style={{ position: "absolute", right: 180, top: 20, width: 690 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 5 }}>
            <span style={{ fontFamily: FONT_MONO, fontWeight: 800, fontSize: 15, color: CREAM }}>
              {`${f2.hp} / ${f2.maxHp}`}
            </span>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              {state.vsMode !== "training" && (
                <div style={{ display: "flex", gap: 8 }}>
                  {[0, 1].map((w) => (
                    <div
                      key={w}
                      style={{
                        width: 18,
                        height: 18,
                        backgroundColor: state.wins[1] > w ? GOLD : "#181E38",
                        border: `3px solid ${GOLD}`,
                        transform: "rotate(45deg)",
                        boxShadow: state.wins[1] > w ? `0 0 10px ${GOLD}` : "none",
                      }}
                    />
                  ))}
                </div>
              )}
              <span
                style={{
                  fontFamily: FONT_BODY,
                  fontWeight: 900,
                  fontSize: 28,
                  color: f2.id === "H05" && f2.wufengTimer > 0 ? "#FACC15" : "#FFFFFF",
                  textShadow: "0 3px 0 #060814",
                }}
              >
                {`${f2.id === "H05" && f2.wufengTimer > 0 ? t.statusTags.wufengFullName : ft2.name} · ${
                  state.vsMode === "cpu"
                    ? t.badges.cpu2p
                    : state.vsMode === "ai"
                    ? t.badges.cpu
                    : state.vsMode === "training"
                    ? t.badges.dummy
                    : t.badges.p2
                }`}
              </span>
            </div>
          </div>

          <div
            style={{
              position: "relative",
              width: 690,
              height: 38,
              backgroundColor: "#181228",
              border: `4px solid ${CREAM}`,
              boxShadow: "0 5px 0 #060814",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                bottom: 0,
                width: `${Math.max(0, Math.min(100, (f2.trailHp / f2.maxHp) * 100))}%`,
                backgroundColor: "#FFE45E",
              }}
            />
            {(() => {
              const pct2 = Math.max(0, Math.min(100, (f2.hp / f2.maxHp) * 100));
              const fill2 =
                pct2 > 30
                  ? "linear-gradient(180deg, #52FF9C 0%, #1ED77A 62%, #129E56 100%)"
                  : pct2 > 15
                  ? "linear-gradient(180deg, #FFD058 0%, #FF8C24 100%)"
                  : "#FF3B5C";
              return (
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: `${pct2}%`,
                    background: fill2,
                  }}
                >
                  <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 10, backgroundColor: "rgba(255,255,255,0.36)" }} />
                </div>
              );
            })()}
            {[25, 50, 75].map((tick) => (
              <div
                key={tick}
                style={{
                  position: "absolute",
                  left: `${tick}%`,
                  top: 0,
                  bottom: 0,
                  width: 2,
                  backgroundColor: "rgba(255,255,255,0.14)",
                  pointerEvents: "none",
                }}
              />
            ))}
          </div>

          <div style={{ display: "flex", justifyContent: "flex-start", alignItems: "center", gap: 10, marginTop: 8 }}>
            <div
              style={{
                width: 340,
                height: 14,
                backgroundColor: "#10162C",
                border: `2px solid ${f2.shield < 28 ? "#FF4260" : "#64C8FF"}`,
                boxShadow: "0 3px 0 #060814",
                position: "relative",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: `${Math.max(0, f2.shield)}%`,
                  backgroundColor: f2.shield < 28 ? "#FF3858" : "#38D0FF",
                }}
              />
            </div>
            <span
              style={{
                fontFamily: FONT_MONO,
                fontWeight: 900,
                fontSize: 12,
                letterSpacing: 1,
                color: f2.shield < 28 ? "#FF4E6A" : "#78E8FF",
                textShadow: "0 2px 0 #060814",
              }}
            >
              {f2.shield < 28 ? t.guardDanger : t.guardShield}
            </span>
          </div>
          <div style={{ display: "flex", justifyContent: "flex-start" }}>
            <FighterTraitHud f={f2} align="left" frame={frame} lang={lang} />
          </div>
        </div>

        {/* P2 Portrait */}
        <div
          style={{
            position: "absolute",
            right: 44 - p2HurtShake,
            top: 22,
            width: 118,
            height: 118,
            backgroundColor: DARK,
            border: `5px solid ${f2.hp < f2.maxHp * 0.25 ? "#FF3B5C" : f2.id === "H05" && f2.wufengTimer > 0 ? GOLD : spec2.accent}`,
            boxShadow: "0 6px 0 #060814",
          }}
        >
          <Img src={f2.id === "H05" && f2.wufengTimer > 0 ? pH05W : spec2.portrait} style={{ width: "100%", height: "100%", imageRendering: "pixelated" }} />
          {(f2.awakenedTimer > 0 || (f2.id === "H05" && f2.wufengTimer > 0)) && (
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: GOLD,
                color: "#080C18",
                fontFamily: FONT_MONO,
                fontWeight: 900,
                fontSize: 12,
                textAlign: "center",
              }}
            >
              {f2.id === "H05" && f2.wufengTimer > 0 ? t.statusTags.wufengTag : t.statusTags.awakenedTag}
            </div>
          )}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* MODE STATUS STRIP (`[M]` / CLICKABLE TO SWITCH MODES)                */}
      {/* ==================================================================== */}
      {state.vsMode === "training" && (
        <div
          style={{
            position: "absolute",
            left: 520,
            right: 520,
            top: 170,
            display: "flex",
            justifyContent: "center",
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              backgroundColor: "rgba(10,16,34,0.92)",
              border: "2px solid #58F2B8",
              padding: "4px 18px",
              fontFamily: FONT_MONO,
              fontWeight: 800,
              fontSize: 13,
              color: "#8EFFD4",
              boxShadow: "0 4px 0 #050712",
            }}
          >
            {t.trainingStrip(
              state.showHitboxes,
              state.trainingDummyMode,
              fighterMachine.state(f1).toUpperCase(),
              f1.attackKind,
              f1.attackFrame,
              f1.attackTotal
            )}
          </div>
        </div>
      )}

      {state.vsMode === "cpu" && (
        <div
          style={{
            position: "absolute",
            left: 520,
            right: 520,
            top: 170,
            display: "flex",
            justifyContent: "center",
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              backgroundColor: "rgba(10,16,34,0.92)",
              border: "2px solid #FFD866",
              padding: "4px 18px",
              fontFamily: FONT_MONO,
              fontWeight: 800,
              fontSize: 13,
              color: "#FFE58F",
              boxShadow: "0 4px 0 #050712",
            }}
          >
            {t.cpuStrip}
          </div>
        </div>
      )}

      {(state.vsMode === "ai" || state.vsMode === "2p") && (
        <div
          style={{
            position: "absolute",
            left: 540,
            right: 540,
            top: 170,
            display: "flex",
            justifyContent: "center",
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              backgroundColor: "rgba(10,16,34,0.84)",
              border: `2px solid ${state.vsMode === "2p" ? "#FF5E7E" : "#38E0FF"}`,
              padding: "3px 16px",
              fontFamily: FONT_MONO,
              fontWeight: 800,
              fontSize: 12,
              color: state.vsMode === "2p" ? "#FF9EB2" : "#8EEBFF",
              boxShadow: "0 4px 0 #050712",
            }}
          >
            {state.vsMode === "ai" ? t.aiStrip : t.twoPStrip}
          </div>
        </div>
      )}

      {/* Dark-Mode GROK BOT.app /swarm Deployment Drop Bar */}
      {(f1.botAppSwarmTimer > 0 || f2.botAppSwarmTimer > 0) && (
        <div
          style={{
            position: "absolute",
            left: 960 - 250,
            top: 216,
            width: 500,
            backgroundColor: "rgba(15,20,38,0.95)",
            border: "3px solid #FF7EA8",
            boxShadow: "0 6px 0 #050712, 0 0 22px rgba(82,232,255,0.45)",
            padding: "7px 16px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            pointerEvents: "none",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ width: 10, height: 10, borderRadius: "50%", backgroundColor: "#FF5C72", display: "inline-block" }} />
            <span style={{ width: 10, height: 10, borderRadius: "50%", backgroundColor: "#FFCE56", display: "inline-block" }} />
            <span style={{ width: 10, height: 10, borderRadius: "50%", backgroundColor: "#40E894", display: "inline-block" }} />
            {VFX_SPRITES.prop_grokbot_ink && (
              <Img
                src={VFX_SPRITES.prop_grokbot_ink.src}
                style={{ width: 24, height: 24, imageRendering: "pixelated", marginLeft: 4 }}
              />
            )}
            <span style={{ fontFamily: FONT_MONO, fontWeight: 900, fontSize: 15, color: "#FFFFFF" }}>
              GROK BOT.app
            </span>
          </div>
          <span style={{ fontFamily: FONT_MONO, fontWeight: 900, fontSize: 14, color: "#52E8FF", letterSpacing: 1 }}>
            /swarm DEPLOYING ✓
          </span>
        </div>
      )}

      {/* Tibo GLOBAL RESET!! Full-Arena Alert Bar */}
      {(f1.resetPulseTimer > 12 || f2.resetPulseTimer > 12) && (
        <div
          style={{
            position: "absolute",
            left: 960 - 220,
            top: 216,
            width: 440,
            backgroundColor: "rgba(22,10,24,0.96)",
            border: "3px solid #FF3B5C",
            boxShadow: "0 6px 0 #050712, 0 0 24px rgba(54,242,209,0.55)",
            padding: "6px 18px",
            textAlign: "center",
            pointerEvents: "none",
          }}
        >
          <div style={{ fontFamily: FONT_HEAD, fontWeight: 900, fontSize: 34, color: "#FF3B5C", letterSpacing: 3, lineHeight: 1 }}>
            GLOBAL RESET !!
          </div>
          <div style={{ fontFamily: FONT_MONO, fontWeight: 800, fontSize: 12, color: "#36F2D1", marginTop: 2 }}>
            QUOTA & SHIELD RESTORED · OPPONENT TRAIT WIPED
          </div>
        </div>
      )}

      {/* H03 Sam 95% STAFF SIGNED Banner */}
      {(f1.staffBannerTimer > 8 || f2.staffBannerTimer > 8) && (
        <div
          style={{
            position: "absolute",
            left: 960 - 235,
            top: 216,
            width: 470,
            backgroundColor: "rgba(10,24,30,0.96)",
            border: "3px solid #40E8B2",
            boxShadow: "0 6px 0 #050712, 0 0 22px rgba(64,232,178,0.45)",
            padding: "6px 18px",
            textAlign: "center",
            pointerEvents: "none",
          }}
        >
          <div style={{ fontFamily: FONT_HEAD, fontWeight: 900, fontSize: 32, color: "#40E8B2", letterSpacing: 2, lineHeight: 1 }}>
            95% STAFF SIGNED !!
          </div>
          <div style={{ fontFamily: FONT_MONO, fontWeight: 800, fontSize: 12, color: CREAM, marginTop: 2 }}>
            BACK IN FIVE DAYS · +2 STRAWBERRY BARS
          </div>
        </div>
      )}

      {/* H03 Sam TRUE ULTRAMAN Spacium $7T Beam Banner */}
      {(f1.spaciumBeamTimer > 6 || f2.spaciumBeamTimer > 6) && (
        <div
          style={{
            position: "absolute",
            left: 960 - 255,
            top: 216,
            width: 510,
            backgroundColor: "rgba(10,18,38,0.96)",
            border: "3px solid #54FFF0",
            boxShadow: "0 6px 0 #050712, 0 0 28px rgba(84,255,240,0.6)",
            padding: "6px 18px",
            textAlign: "center",
            pointerEvents: "none",
          }}
        >
          <div style={{ fontFamily: FONT_HEAD, fontWeight: 900, fontSize: 34, color: "#54FFF0", letterSpacing: 2, lineHeight: 1 }}>
            {t.arenas.spaciumTitle}
          </div>
          <div style={{ fontFamily: FONT_MONO, fontWeight: 800, fontSize: 12, color: GOLD, marginTop: 2 }}>
            {t.arenas.spaciumSub}
          </div>
        </div>
      )}

      {/* H04 Dario ASL-4 / H04D ASL-∞ Shutdown Banner */}
      {(f1.asl4DomainTimer > 6 || f2.asl4DomainTimer > 6) && (() => {
        const isDarkCaster = (f1.asl4DomainTimer > 6 && f1.id === "H04D") || (f2.asl4DomainTimer > 6 && f2.id === "H04D");
        return (
          <div
            style={{
              position: "absolute",
              left: 960 - 255,
              top: 216,
              width: 510,
              backgroundColor: isDarkCaster ? "rgba(18,4,14,0.96)" : "rgba(28,12,16,0.96)",
              border: `3px solid ${isDarkCaster ? "#FF2A55" : "#D97757"}`,
              boxShadow: isDarkCaster ? "0 6px 0 #050712, 0 0 32px rgba(255,42,85,0.75)" : "0 6px 0 #050712, 0 0 28px rgba(217,119,87,0.6)",
              padding: "6px 18px",
              textAlign: "center",
              pointerEvents: "none",
            }}
          >
            <div style={{ fontFamily: FONT_HEAD, fontWeight: 900, fontSize: 34, color: isDarkCaster ? "#FF2A55" : "#FF6B52", letterSpacing: 2, lineHeight: 1 }}>
              {isDarkCaster ? t.arenas.aslInfTitle : t.arenas.asl4Title}
            </div>
            <div style={{ fontFamily: FONT_MONO, fontWeight: 800, fontSize: 12, color: isDarkCaster ? "#FFD6E0" : "#FFE2B0", marginTop: 2 }}>
              {isDarkCaster ? t.arenas.aslInfSub : t.arenas.asl4Sub}
            </div>
          </div>
        );
      })()}

      {/* H05W Liang Wufeng $5.5M Compute Shatter Banner */}
      {(f1.wufengTsunamiTimer > 6 || f2.wufengTsunamiTimer > 6) && (
        <div
          style={{
            position: "absolute",
            left: 960 - 255,
            top: 216,
            width: 510,
            backgroundColor: "rgba(10,20,38,0.96)",
            border: "3px solid #38BDF8",
            boxShadow: "0 6px 0 #050712, 0 0 28px rgba(56,189,248,0.6)",
            padding: "6px 18px",
            textAlign: "center",
            pointerEvents: "none",
          }}
        >
          <div style={{ fontFamily: FONT_HEAD, fontWeight: 900, fontSize: 34, color: "#38BDF8", letterSpacing: 2, lineHeight: 1 }}>
            {t.arenas.wufengTitle}
          </div>
          <div style={{ fontFamily: FONT_MONO, fontWeight: 800, fontSize: 12, color: GOLD, marginTop: 2 }}>
            {t.arenas.wufengSub}
          </div>
        </div>
      )}

      {/* H06 Jensen Kitchen Oven & CUDA Moat Alert Banners */}
      {(f1.kitchenOvenTimer > 8 || f2.kitchenOvenTimer > 8) && (
        <div
          style={{
            position: "absolute",
            left: 960 - 235,
            top: 216,
            width: 470,
            backgroundColor: "rgba(16,28,16,0.96)",
            border: "3px solid #FACC15",
            boxShadow: "0 6px 0 #050712, 0 0 24px rgba(118,185,0,0.55)",
            padding: "6px 18px",
            textAlign: "center",
            pointerEvents: "none",
          }}
        >
          <div style={{ fontFamily: FONT_HEAD, fontWeight: 900, fontSize: 32, color: "#FACC15", letterSpacing: 2, lineHeight: 1 }}>
            {t.arenas.ovenTitle}
          </div>
          <div style={{ fontFamily: FONT_MONO, fontWeight: 800, fontSize: 12, color: "#A3E635", marginTop: 2 }}>
            {t.arenas.ovenSub}
          </div>
        </div>
      )}

      {(f1.cudaMoatTimer > 370 || f2.cudaMoatTimer > 370) && (
        <div
          style={{
            position: "absolute",
            left: 960 - 255,
            top: 216,
            width: 510,
            backgroundColor: "rgba(12,24,14,0.96)",
            border: "3px solid #76B900",
            boxShadow: "0 6px 0 #050712, 0 0 28px rgba(118,185,0,0.6)",
            padding: "6px 18px",
            textAlign: "center",
            pointerEvents: "none",
          }}
        >
          <div style={{ fontFamily: FONT_HEAD, fontWeight: 900, fontSize: 34, color: "#A3E635", letterSpacing: 2, lineHeight: 1 }}>
            {t.arenas.moatTitle}
          </div>
          <div style={{ fontFamily: FONT_MONO, fontWeight: 800, fontSize: 12, color: GOLD, marginTop: 2 }}>
            {t.arenas.moatSub}
          </div>
        </div>
      )}

      {/* H07 Lisa Su MI300X & AMD YES!! Full-Arena Alert Banners */}
      {(f1.mi300xBannerTimer > 8 || f2.mi300xBannerTimer > 8) && (
        <div
          style={{
            position: "absolute",
            left: 960 - 245,
            top: 216,
            width: 490,
            backgroundColor: "rgba(32,12,18,0.96)",
            border: "3px solid #FF4E60",
            boxShadow: "0 6px 0 #050712, 0 0 26px rgba(255,78,96,0.58)",
            padding: "6px 18px",
            textAlign: "center",
            pointerEvents: "none",
          }}
        >
          <div style={{ fontFamily: FONT_HEAD, fontWeight: 900, fontSize: 33, color: "#FF4E60", letterSpacing: 2, lineHeight: 1 }}>
            {t.arenas.mi300xTitle}
          </div>
          <div style={{ fontFamily: FONT_MONO, fontWeight: 800, fontSize: 12, color: GOLD, marginTop: 2 }}>
            {t.arenas.mi300xSub}
          </div>
        </div>
      )}

      {(f1.amdYesTimer > 370 || f2.amdYesTimer > 370) && (
        <div
          style={{
            position: "absolute",
            left: 960 - 245,
            top: 216,
            width: 490,
            backgroundColor: "rgba(34,10,16,0.96)",
            border: "3px solid #FACC15",
            boxShadow: "0 6px 0 #050712, 0 0 28px rgba(250,204,21,0.6)",
            padding: "6px 18px",
            textAlign: "center",
            pointerEvents: "none",
          }}
        >
          <div style={{ fontFamily: FONT_HEAD, fontWeight: 900, fontSize: 34, color: "#FACC15", letterSpacing: 2, lineHeight: 1 }}>
            {t.arenas.amdYesTitle}
          </div>
          <div style={{ fontFamily: FONT_MONO, fontWeight: 800, fontSize: 12, color: "#FF6B7B", marginTop: 2 }}>
            {t.arenas.amdYesSub}
          </div>
        </div>
      )}

      {/* H08 Elon Musk Cybertruck FSD & Mechazilla Starship Alert Banners */}
      {(f1.cybertruckBannerTimer > 8 || f2.cybertruckBannerTimer > 8) && (
        <div
          style={{
            position: "absolute",
            left: 960 - 245,
            top: 216,
            width: 490,
            backgroundColor: "rgba(12,18,32,0.96)",
            border: "3px solid #38E0FF",
            boxShadow: "0 6px 0 #050712, 0 0 24px rgba(56,224,255,0.58)",
            padding: "6px 18px",
            textAlign: "center",
            pointerEvents: "none",
          }}
        >
          <div style={{ fontFamily: FONT_HEAD, fontWeight: 900, fontSize: 32, color: "#38E0FF", letterSpacing: 2, lineHeight: 1 }}>
            {t.arenas.cyberTitle}
          </div>
          <div style={{ fontFamily: FONT_MONO, fontWeight: 800, fontSize: 12, color: "#FF7596", marginTop: 2 }}>
            {t.arenas.cyberSub}
          </div>
        </div>
      )}

      {(f1.mechazillaTimer > 8 || f2.mechazillaTimer > 8) && (
        <div
          style={{
            position: "absolute",
            left: 960 - 255,
            top: 216,
            width: 510,
            backgroundColor: "rgba(24,12,26,0.96)",
            border: "3px solid #FF5C80",
            boxShadow: "0 6px 0 #050712, 0 0 28px rgba(255,92,128,0.6)",
            padding: "6px 18px",
            textAlign: "center",
            pointerEvents: "none",
          }}
        >
          <div style={{ fontFamily: FONT_HEAD, fontWeight: 900, fontSize: 34, color: "#FF5C80", letterSpacing: 2, lineHeight: 1 }}>
            {t.arenas.mechaTitle}
          </div>
          <div style={{ fontFamily: FONT_MONO, fontWeight: 800, fontSize: 12, color: GOLD, marginTop: 2 }}>
            {t.arenas.mechaSub}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* DEDICATED PERSISTENT COMBO COUNTERS (LEFT & RIGHT — NEVER OVERWRITTEN) */}
      {/* ==================================================================== */}
      {f1.comboCount >= 2 && (() => {
        const tierCol = f1.comboCount >= 6 ? "#FF4E68" : f1.comboCount >= 4 ? GOLD : spec1.accent;
        const pop = f1.comboHitPop > 6 ? 1.18 : 1.0;
        return (
          <div
            style={{
              position: "absolute",
              left: 44,
              top: 206,
              transform: `scale(${pop}) skewX(-10deg)`,
              transformOrigin: "left top",
              backgroundColor: "rgba(12,16,34,0.92)",
              borderLeft: `8px solid ${tierCol}`,
              borderTop: "3px solid #FFFFFF",
              borderRight: `3px solid ${tierCol}`,
              borderBottom: `3px solid ${tierCol}`,
              padding: "8px 22px",
              boxShadow: "6px 6px 0 #050712",
              pointerEvents: "none",
            }}
          >
            <div style={{ fontFamily: FONT_HEAD, fontWeight: 900, fontSize: 54, lineHeight: 0.92, color: tierCol }}>
              {t.hitsLabel(f1.comboCount)}
            </div>
            <div style={{ fontFamily: FONT_MONO, fontWeight: 900, fontSize: 16, color: CREAM, marginTop: 4 }}>
              {t.dmgLabel(f1.comboDamage)}
            </div>
          </div>
        );
      })()}

      {f2.comboCount >= 2 && (() => {
        const tierCol = f2.comboCount >= 6 ? "#FF4E68" : f2.comboCount >= 4 ? GOLD : spec2.accent;
        const pop = f2.comboHitPop > 6 ? 1.18 : 1.0;
        return (
          <div
            style={{
              position: "absolute",
              right: 44,
              top: 206,
              transform: `scale(${pop}) skewX(10deg)`,
              transformOrigin: "right top",
              backgroundColor: "rgba(12,16,34,0.92)",
              borderRight: `8px solid ${tierCol}`,
              borderTop: "3px solid #FFFFFF",
              borderLeft: `3px solid ${tierCol}`,
              borderBottom: `3px solid ${tierCol}`,
              padding: "8px 22px",
              boxShadow: "-6px 6px 0 #050712",
              textAlign: "right",
              pointerEvents: "none",
            }}
          >
            <div style={{ fontFamily: FONT_HEAD, fontWeight: 900, fontSize: 54, lineHeight: 0.92, color: tierCol }}>
              {t.hitsLabel(f2.comboCount)}
            </div>
            <div style={{ fontFamily: FONT_MONO, fontWeight: 900, fontSize: 16, color: CREAM, marginTop: 4 }}>
              {t.dmgLabel(f2.comboDamage)}
            </div>
          </div>
        );
      })()}

      {/* ==================================================================== */}
      {/* RESTRAINED TACTICAL EVENT RIBBON (TOP 316 — ONLY HIGH-VALUE EVENTS!)  */}
      {/* ==================================================================== */}
      {p1Ribbon && (
        <div
          style={{
            position: "absolute",
            left: 44,
            top: 316,
            opacity: p1Ribbon.alpha,
            transform: `scale(${p1Ribbon.scale}) skewX(-10deg)`,
            transformOrigin: "left top",
            backgroundColor: "rgba(12,16,34,0.94)",
            borderLeft: `6px solid ${p1Ribbon.badgeColor}`,
            borderTop: "2px solid #FFFFFF",
            borderBottom: `2px solid ${p1Ribbon.badgeColor}`,
            padding: "6px 18px",
            boxShadow: "4px 4px 0 #050712",
            pointerEvents: "none",
          }}
        >
          <div style={{ fontFamily: FONT_HEAD, fontWeight: 900, fontSize: 34, lineHeight: 1, color: p1Ribbon.badgeColor }}>
            {p1Ribbon.headline}
          </div>
          <div style={{ fontFamily: FONT_BODY, fontWeight: 800, fontSize: 13, color: CREAM, marginTop: 2 }}>
            {p1Ribbon.sub}
          </div>
        </div>
      )}

      {p2Ribbon && (
        <div
          style={{
            position: "absolute",
            right: 44,
            top: 316,
            opacity: p2Ribbon.alpha,
            transform: `scale(${p2Ribbon.scale}) skewX(10deg)`,
            transformOrigin: "right top",
            backgroundColor: "rgba(12,16,34,0.94)",
            borderRight: `6px solid ${p2Ribbon.badgeColor}`,
            borderTop: "2px solid #FFFFFF",
            borderBottom: `2px solid ${p2Ribbon.badgeColor}`,
            padding: "6px 18px",
            boxShadow: "-4px 4px 0 #050712",
            textAlign: "right",
            pointerEvents: "none",
          }}
        >
          <div style={{ fontFamily: FONT_HEAD, fontWeight: 900, fontSize: 34, lineHeight: 1, color: p2Ribbon.badgeColor }}>
            {p2Ribbon.headline}
          </div>
          <div style={{ fontFamily: FONT_BODY, fontWeight: 800, fontSize: 13, color: CREAM, marginTop: 2 }}>
            {p2Ribbon.sub}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* BOTTOM 3-STOCK BEVELED SUPER GAUGE + TACTILE ARCADE KEYCAPS          */}
      {/* ==================================================================== */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 98,
          background: "linear-gradient(0deg, rgba(10,13,28,0.88) 0%, rgba(10,13,28,0) 100%)",
          pointerEvents: "none",
        }}
      >
        <div style={{ position: "absolute", left: 44, bottom: 18, width: 540 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 5 }}>
            <span
              style={{
                backgroundColor: DARK,
                border: `2px solid ${f1.meter >= 100 ? GOLD : spec1.accent}`,
                padding: "1px 10px",
                fontFamily: FONT_HEAD,
                fontWeight: 900,
                fontSize: 24,
                letterSpacing: 2,
                color: f1.meter >= MAX_METER ? GOLD : "#FFFFFF",
              }}
            >
              {f1.meter >= MAX_METER ? t.meterMax : t.meterToken(Math.floor(f1.meter / 100))}
            </span>
            <span style={{ fontFamily: FONT_BODY, fontWeight: 700, fontSize: 13, color: CREAM }}>
              {f1.meter >= 300 ? t.meterHintUlt : f1.meter >= 100 ? t.meterHintSuper : t.meterHintBuild}
            </span>
          </div>
          <div style={{ display: "flex", gap: 8, transform: "skewX(-12deg)" }}>
            {[0, 1, 2].map((seg) => {
              const fillPct = Math.max(0, Math.min(100, f1.meter - seg * 100));
              const full = fillPct >= 100;
              return (
                <div
                  key={seg}
                  style={{
                    flex: 1,
                    height: 22,
                    backgroundColor: "#141A32",
                    border: `3px solid ${full ? GOLD : "rgba(255,242,214,0.45)"}`,
                    boxShadow: "0 4px 0 #060814",
                    position: "relative",
                  }}
                >
                  <div
                    style={{
                      position: "absolute",
                      left: 0,
                      top: 0,
                      bottom: 0,
                      width: `${fillPct}%`,
                      backgroundColor: full ? spec1.accent : "#3282C8",
                    }}
                  >
                    <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 6, backgroundColor: "rgba(255,255,255,0.42)" }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Center Tactile Arcade Keycaps (Mode-Aware, Bilingual) */}
        <div
          style={{
            position: "absolute",
            left: 590,
            right: 590,
            bottom: 20,
            display: "flex",
            justifyContent: "center",
            gap: state.vsMode === "cpu" ? 16 : state.vsMode === "2p" ? 10 : lang === "en" ? 5 : 7,
          }}
        >
          {(state.vsMode === "cpu"
            ? t.battleKeycapsCpu
            : state.vsMode === "2p"
            ? t.battleKeycaps2P
            : t.battleKeycaps1P
          ).map(([k, desc]) => {
            const lit = liveInput.keys?.some((rk) => {
              const low = rk.toLowerCase();
              if (k === "K/空" || k === "K/Spc") return rk === " " || low === "space" || low === "k";
              if (k === "Shift") return low === "shift" || low === "shiftleft" || low === "shiftright";
              if (k === "WASD") {
                return (
                  low === "w" ||
                  low === "a" ||
                  low === "s" ||
                  low === "d" ||
                  rk === "ArrowUp" ||
                  rk === "ArrowLeft" ||
                  rk === "ArrowDown" ||
                  rk === "ArrowRight"
                );
              }
              return low === k.toLowerCase();
            });
            return (
              <div key={k} style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <span
                  style={{
                    padding: "2px 6px",
                    backgroundColor: lit ? GOLD : "#1A2242",
                    color: lit ? "#080C18" : k === "2P" ? "#FF9EB2" : "#FFFFFF",
                    border: `2px solid ${lit ? "#FFFFFF" : k === "2P" ? "#FF5E7E" : "#6882B8"}`,
                    boxShadow: lit ? "0 1px 0 #060814" : "0 3px 0 #060814",
                    transform: lit ? "translateY(2px)" : "none",
                    fontFamily: FONT_MONO,
                    fontWeight: 900,
                    fontSize: 11,
                  }}
                >
                  {k}
                </span>
                <span style={{ fontFamily: FONT_BODY, fontWeight: 800, fontSize: 11, color: CREAM }}>
                  {desc}
                </span>
              </div>
            );
          })}
        </div>

        <div style={{ position: "absolute", right: 44, bottom: 18, width: 540 }}>
          <div style={{ display: "flex", flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center", marginBottom: 5 }}>
            <span
              style={{
                backgroundColor: DARK,
                border: `2px solid ${f2.meter >= 100 ? GOLD : spec2.accent}`,
                padding: "1px 10px",
                fontFamily: FONT_HEAD,
                fontWeight: 900,
                fontSize: 24,
                letterSpacing: 2,
                color: f2.meter >= MAX_METER ? GOLD : "#FFFFFF",
              }}
            >
              {f2.meter >= MAX_METER ? t.meterMax : t.meterCompute(Math.floor(f2.meter / 100))}
            </span>
            <span style={{ fontFamily: FONT_BODY, fontWeight: 700, fontSize: 13, color: CREAM }}>
              {`${stageTxt.code} · ${stageTxt.name}`}
            </span>
          </div>
          <div style={{ display: "flex", flexDirection: "row-reverse", gap: 8, transform: "skewX(12deg)" }}>
            {[0, 1, 2].map((seg) => {
              const fillPct = Math.max(0, Math.min(100, f2.meter - seg * 100));
              const full = fillPct >= 100;
              return (
                <div
                  key={seg}
                  style={{
                    flex: 1,
                    height: 22,
                    backgroundColor: "#141A32",
                    border: `3px solid ${full ? GOLD : "rgba(255,242,214,0.45)"}`,
                    boxShadow: "0 4px 0 #060814",
                    position: "relative",
                  }}
                >
                  <div
                    style={{
                      position: "absolute",
                      right: 0,
                      top: 0,
                      bottom: 0,
                      width: `${fillPct}%`,
                      backgroundColor: full ? spec2.accent : "#B84E82",
                    }}
                  >
                    <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 6, backgroundColor: "rgba(255,255,255,0.42)" }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* LAYER 4: SHARP ARCADE ANNOUNCER BANNERS                              */}
      {/* ==================================================================== */}
      {phase === "intro" && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              padding: "20px 68px",
              backgroundColor: "rgba(10,14,30,0.94)",
              border: `5px solid ${state.phaseTimer < 34 ? GOLD : "#36F2D1"}`,
              boxShadow: "8px 8px 0 #050712",
              transform: "skewX(-8deg)",
              textAlign: "center",
            }}
          >
            <div
              style={{
                fontFamily: FONT_HEAD,
                fontWeight: 900,
                fontSize: 92,
                color: state.phaseTimer < 34 ? GOLD : "#FFFFFF",
                lineHeight: 0.95,
                letterSpacing: 4,
                textShadow: "0 6px 0 #050712",
              }}
            >
              {state.vsMode === "training" ? t.trainingBanner : state.phaseTimer < 34 ? t.roundLabel(state.roundNumber) : t.fightBanner}
            </div>
            <div style={{ fontFamily: FONT_BODY, fontWeight: 800, fontSize: 20, color: CREAM, marginTop: 8 }}>
              {`${ft1.name}   VS   ${ft2.name}`}
            </div>
          </div>
        </div>
      )}

      {(phase === "roundOver" || phase === "matchOver") && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: phase === "matchOver" ? "rgba(6,9,20,0.56)" : "transparent",
          }}
        >
          <div
            style={{
              padding: "26px 76px",
              backgroundColor: "rgba(10,14,30,0.96)",
              border: `6px solid ${GOLD}`,
              boxShadow: "10px 10px 0 #050712",
              transform: "skewX(-8deg)",
              textAlign: "center",
            }}
          >
            <div
              style={{
                fontFamily: FONT_HEAD,
                fontWeight: 900,
                fontSize: 108,
                color: "#FF4769",
                lineHeight: 0.92,
                letterSpacing: 5,
                textShadow: "0 6px 0 #050712, 0 0 28px #FF4769",
              }}
            >
              {state.roundFramesLeft <= 0 ? t.timeOver : t.koBanner}
            </div>
            <div style={{ fontFamily: FONT_BODY, fontWeight: 900, fontSize: 34, color: "#FFFFFF", marginTop: 12 }}>
              {state.winnerSlot === 0
                ? `${t.winnerPrefix}${state.vsMode === "cpu" ? `${t.badges.cpu1p} ` : `${t.badges.p1} `}${ft1.name} !!`
                : state.winnerSlot === 1
                ? `${t.winnerPrefix}${state.vsMode === "cpu" ? t.badges.cpu2p : state.vsMode === "ai" ? t.badges.cpu : t.badges.p2} ${ft2.name} !!`
                : t.doubleKo}
            </div>
            {phase === "matchOver" && (
              <div style={{ fontFamily: FONT_BODY, fontWeight: 800, fontSize: 18, color: "#7CE8FF", marginTop: 16 }}>
                {state.vsMode === "cpu" ? t.rematchCpu : t.rematchHuman}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
