import { keyEdges, machine, type FrameInput, type Playtest, type Snapshot } from "raea";
import { type Locale } from "./i18n";
import {
  ALL_FIGHTER_IDS,
  FIGHTERS,
  LEADER_ORDER,
  MODEL_ORDER,
  type FighterId,
  type ProjectileKind,
} from "./roster-data";

export const NATIVE_W = 640;
export const NATIVE_H = 360;
export const STAGE_LEFT = 44;
export const STAGE_RIGHT = 596;
export const FLOOR_Y = 316;
export const GRAVITY = 0.52;
export const MAX_METER = 300; // 3 Bars x 100
export const MAX_SHIELD = 100;
export const ROUND_SECONDS = 99;

export type AttackKind =
  | "jab1"
  | "jab2"
  | "jab3"
  | "antiAir"
  | "sweep"
  | "airKick"
  | "airSpec"
  | "crush"
  | "specN"
  | "specF"
  | "specD"
  | "super1"
  | "super3";

export interface WorktreeClone {
  x: number;
  y: number;
  facing: 1 | -1;
  ttl: number;
  slashTimer: number;
}

export interface Afterimage {
  x: number;
  y: number;
  facing: 1 | -1;
  ttl: number;
  tint: string;
}

export interface BufferedAction {
  action: "j" | "k" | "l" | "u" | "i" | "o";
  dir: "n" | "f" | "b" | "u" | "d";
  ttl: number;
}

export interface DustEvent {
  uid: number;
  x: number;
  y: number;
  big: boolean;
  frame: number;
  maxFrames: number;
}

export interface BoxRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FighterRuntime {
  slot: 0 | 1;
  id: FighterId;
  x: number;
  y: number; // 0 = on floor, >0 = height above floor
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  trailHp: number;
  meter: number; // 0..300
  shield: number; // 0..100 (Rate Limit Stamina)
  jumpsUsed: number;
  blockHoldFrames: number; // for 6f Just Defend window
  attackKind: AttackKind | null;
  attackFrame: number;
  attackTotal: number;
  moveHasHit: boolean;
  multiHitMask: number;
  comboQueueNext: boolean;
  inputBuffer: BufferedAction | null;
  hitShudder: number;
  knockedAir: boolean;
  wakeupInvuln: number;
  armorHits: number;
  counterActive: boolean;
  awakenedTimer: number; // >0 when 3-bar Awakening active
  stunTimer: number;
  invulnTimer: number;
  stateFrames: number;
  landingLag: number;
  guardVisual: 0 | 1 | 2; // 0 = none, 1 = stand guard, 2 = crouch guard
  lastProjGroupId: number;
  comboCount: number;
  comboDamage: number;
  comboHitPop: number;
  lastCallout: string;
  calloutTimer: number;
  afterimages: Afterimage[];
  traitValue: number; // H01: 0..300 QUOTA, H02: 0..4 GrokBot Queue, H03: 0..300 STRAWBERRY, H04: 0..100 P(doom)%, H04D: 0..3 STRIKE
  traitLockTimer: number;
  worktree: WorktreeClone | null;
  mergeStrike: boolean;
  resetPulseTimer: number;
  botAppSwarmTimer: number;
  botSpawnSeq: number;
  ultramanTimer: number; // >0 while H03 Sam is transformed into True Sam Ultraman (12s = 720f)
  silenceTimer: number; // >0 while fighter's [U] special is silenced by ACCOUNT DISABLED
  guardrailCrush: { x: number; timer: number; hitDone: boolean } | null;
  staffBannerTimer: number;
  spaciumBeamTimer: number;
  asl4DomainTimer: number;
  banNoticeTimer: number;
  politeRefusalTimer: number;
  shadowStepTimer: number;
  strikeBanTimer: number;
  banTargetX: number;
  wufengTimer: number; // >0 while H05 Liang is awakened into Sigma Liang Wufeng (12-14s)
  serverBusyTimer: number; // >0 when H05 [↓U] Server Busy counter UI pops
  wufengTsunamiTimer: number; // >0 during H05W stage-2 $5.5M tsunami ultimate
  cudaMoatTimer: number; // >0 while H06 Jensen's neon-green CUDA floor slows opponent
  kitchenOvenTimer: number; // >0 while H06's stainless-steel kitchen oven prop is visible
  waferShieldTimer: number; // >0 while H06 holds up the 12-inch Blackwell wafer shield
  amdYesTimer: number; // >0 while H07 Lisa Su is in 7s AMD YES!! Overclock state
  diamondFlashTimer: number; // >0 when H07 [↓U] Diamond Ring counter blinds attacker
  mi300xBannerTimer: number; // >0 during H07 [I] Instinct MI300X giant chip drop
  xHardcoreTimer: number; // >0 while H08 Elon is in Hardcore X overclock mode
  xTweetTimer: number; // >0 when H08 [↓U] 3AM X post status popup appears
  cybertruckBannerTimer: number; // >0 during H08 [I] FSD Cybertruck charge
  mechazillaTimer: number; // >0 during H08 [↓I] Mechazilla chopsticks catch + Starship rain
  zuckChainTimer: number; // >0 while H09 Zuck is in 7s CAGE HEAT gold-chain overdrive
  raybanFlashTimer: number; // >0 when H09 [↓U] Ray-Ban LED counter pops
  octagonCageTimer: number; // >0 during H09 [I] twin chain-link Octagon cage walls
  dragonCotTimer: number; // >0 while M01 GPT is in 7s o3 Deep Reasoning ring mode
  dragonBeamTimer: number; // >0 during M01 [I] full-screen pure-white/lavender dragon breath beam
  lazySighTimer: number; // >0 when M01 [↓U] teacup sigh counter pops
  claudeSanctuaryTimer: number; // >0 while M02 Claude is in 7s OPUS 200K chrysanthemum sanctuary
  redCardTimer: number; // >0 when M02 [↓U] crimson-gold ⊘ Red Card counter pops
  geminiUltraTimer: number;
  geminiSearchTimer: number;
  grokSpicyTimer: number;
  grokSmirkTimer: number;
  grokCycloneTimer: number;
  dafeiyuThinkTimer: number;
  dafeiyuRiceTimer: number;
  dafeiyuChompTimer: number;
  doubaoVoiceTimer: number;
  doubaoDroolTimer: number;
  qwenMaxTimer: number;
  qwenScreenTimer: number;
  kimiMoonTimer: number;
  kimiBookmarkTimer: number;
  kimiSymphonyTimer: number;
  healCooldown: number;
  sm: Snapshot;
}

export interface ProjectileEntity {
  uid: number;
  owner: 0 | 1;
  kind: ProjectileKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  shieldDmg: number;
  color: string;
  radius: number;
  pierce: boolean;
  ttl: number;
  isTrap?: boolean;
  hitsLeft?: number;
  hitCooldown?: number;
  isSuper?: boolean;
  groupId?: number;
  bouncesLeft?: number;
  gravity?: number;
  isAirdrop?: boolean;
  age?: number;
  surgeVx?: number;
  isGoldenGateNode?: boolean;
}

export interface HitSpark {
  uid: number;
  x: number;
  y: number;
  color: string;
  kind: "light" | "heavy" | "block" | "parry" | "super" | "burst";
  frame: number;
  maxFrames: number;
}

export interface SuperFreezeInfo {
  slot: 0 | 1;
  fighterId: FighterId;
  moveTitle: string;
  quote: string;
  isUltimate: boolean;
  framesLeft: number;
}

export interface SoundTriggers {
  uiMove: number;
  uiConfirm: number;
  whiff: number;
  hitLight: number;
  hitHeavy: number;
  block: number;
  parry: number;
  dash: number;
  special: number;
  crush: number;
  break429: number;
  superFlash: number;
  ko: number;
}

export interface FlowCtx {
  sm: Snapshot;
}

export interface FlowEnv {
  startMatch: boolean;
  introDone: boolean;
  roundOver: boolean;
  nextRound: boolean;
  matchOver: boolean;
  rematch: boolean;
  toSelect: boolean;
}

export const flowMachine = machine<FlowCtx, FlowEnv>()({
  id: "flow",
  initial: "select",
  states: {
    select: {
      always: { to: "intro", when: (_c, e) => e.startMatch },
    },
    intro: {
      always: [
        { to: "select", when: (_c, e) => e.toSelect },
        { to: "intro", when: (_c, e) => e.rematch },
        { to: "fight", when: (_c, e) => e.introDone },
      ],
    },
    fight: {
      always: [
        { to: "select", when: (_c, e) => e.toSelect },
        { to: "intro", when: (_c, e) => e.rematch },
        { to: "roundOver", when: (_c, e) => e.roundOver },
      ],
    },
    roundOver: {
      always: [
        { to: "select", when: (_c, e) => e.toSelect },
        { to: "intro", when: (_c, e) => e.rematch || e.nextRound },
        { to: "matchOver", when: (_c, e) => e.matchOver },
      ],
    },
    matchOver: {
      always: [
        { to: "select", when: (_c, e) => e.toSelect },
        { to: "intro", when: (_c, e) => e.rematch },
      ],
    },
  },
});

export interface FighterEnv {
  resetRound: boolean;
  koNow: boolean;
  dizzyNow: boolean;
  hitNow: boolean;
  knockdownNow: boolean;
  blockNow: boolean;
  dashNow: boolean;
  attackNow: boolean;
  jumpNow: boolean;
  crouchHold: boolean;
  walkInput: boolean;
  landed: boolean;
  doneTimer: boolean;
}

export const fighterMachine = machine<FighterRuntime, FighterEnv>()({
  id: "fighter",
  initial: "idle",
  states: {
    idle: {
      always: [
        { to: "ko", when: (_c, e) => e.koNow },
        { to: "dizzy429", when: (_c, e) => e.dizzyNow },
        { to: "hitstun", when: (_c, e) => e.hitNow },
        { to: "block", when: (_c, e) => e.blockNow },
        { to: "attack", when: (_c, e) => e.attackNow },
        { to: "dash", when: (_c, e) => e.dashNow },
        { to: "jump", when: (_c, e) => e.jumpNow },
        { to: "crouch", when: (_c, e) => e.crouchHold },
        { to: "walk", when: (_c, e) => e.walkInput },
      ],
    },
    walk: {
      always: [
        { to: "ko", when: (_c, e) => e.koNow },
        { to: "dizzy429", when: (_c, e) => e.dizzyNow },
        { to: "hitstun", when: (_c, e) => e.hitNow },
        { to: "block", when: (_c, e) => e.blockNow },
        { to: "attack", when: (_c, e) => e.attackNow },
        { to: "dash", when: (_c, e) => e.dashNow },
        { to: "jump", when: (_c, e) => e.jumpNow },
        { to: "crouch", when: (_c, e) => e.crouchHold },
        { to: "idle", when: (_c, e) => !e.walkInput },
      ],
    },
    crouch: {
      always: [
        { to: "ko", when: (_c, e) => e.koNow },
        { to: "dizzy429", when: (_c, e) => e.dizzyNow },
        { to: "hitstun", when: (_c, e) => e.hitNow },
        { to: "block", when: (_c, e) => e.blockNow },
        { to: "attack", when: (_c, e) => e.attackNow },
        { to: "dash", when: (_c, e) => e.dashNow },
        { to: "jump", when: (_c, e) => e.jumpNow },
        { to: "walk", when: (_c, e) => !e.crouchHold && e.walkInput },
        { to: "idle", when: (_c, e) => !e.crouchHold },
      ],
    },
    jump: {
      always: [
        { to: "ko", when: (_c, e) => e.koNow },
        { to: "hitstun", when: (_c, e) => e.hitNow },
        { to: "attack", when: (_c, e) => e.attackNow },
        { to: "dash", when: (_c, e) => e.dashNow },
        { to: "crouch", when: (_c, e) => e.landed && e.crouchHold },
        { to: "walk", when: (_c, e) => e.landed && e.walkInput && !e.crouchHold },
        { to: "idle", when: (_c, e) => e.landed },
      ],
    },
    dash: {
      always: [
        { to: "ko", when: (_c, e) => e.koNow },
        { to: "hitstun", when: (_c, e) => e.hitNow },
        { to: "attack", when: (_c, e) => e.attackNow },
        { to: "crouch", when: (_c, e) => e.doneTimer && e.crouchHold },
        { to: "walk", when: (_c, e) => e.doneTimer && e.walkInput && !e.crouchHold },
        { to: "idle", when: (_c, e) => e.doneTimer },
      ],
    },
    attack: {
      always: [
        { to: "ko", when: (_c, e) => e.koNow },
        { to: "dizzy429", when: (_c, e) => e.dizzyNow },
        { to: "hitstun", when: (_c, e) => e.hitNow },
        { to: "dash", when: (_c, e) => e.dashNow },
        { to: "attack", when: (_c, e) => e.attackNow },
        { to: "jump", when: (c, e) => e.doneTimer && c.y > 0 },
        { to: "crouch", when: (c, e) => e.doneTimer && c.y === 0 && e.crouchHold },
        { to: "walk", when: (c, e) => e.doneTimer && c.y === 0 && e.walkInput && !e.crouchHold },
        { to: "idle", when: (_c, e) => e.doneTimer },
      ],
    },
    block: {
      always: [
        { to: "ko", when: (_c, e) => e.koNow },
        { to: "dizzy429", when: (_c, e) => e.dizzyNow },
        { to: "hitstun", when: (_c, e) => e.hitNow },
        { to: "crouch", when: (_c, e) => e.doneTimer && e.crouchHold },
        { to: "walk", when: (_c, e) => e.doneTimer && e.walkInput && !e.crouchHold },
        { to: "idle", when: (_c, e) => e.doneTimer },
      ],
    },
    hitstun: {
      always: [
        { to: "ko", when: (_c, e) => e.koNow },
        { to: "dash", when: (_c, e) => e.dashNow }, // Context Clear Burst!
        { to: "knockdown", when: (_c, e) => e.knockdownNow },
        { to: "crouch", when: (_c, e) => e.doneTimer && e.landed && e.crouchHold },
        { to: "walk", when: (_c, e) => e.doneTimer && e.landed && e.walkInput && !e.crouchHold },
        { to: "idle", when: (_c, e) => e.doneTimer && e.landed },
      ],
    },
    knockdown: {
      always: [
        { to: "ko", when: (_c, e) => e.koNow },
        { to: "crouch", when: (_c, e) => e.doneTimer && e.crouchHold },
        { to: "walk", when: (_c, e) => e.doneTimer && e.walkInput && !e.crouchHold },
        { to: "idle", when: (_c, e) => e.doneTimer },
      ],
    },
    dizzy429: {
      always: [
        { to: "ko", when: (_c, e) => e.koNow },
        { to: "hitstun", when: (_c, e) => e.hitNow },
        { to: "idle", when: (_c, e) => e.doneTimer },
      ],
    },
    ko: {
      always: { to: "idle", when: (_c, e) => e.resetRound },
    },
  },
});

export interface GameState {
  flow: FlowCtx;
  phaseTimer: number;
  lang: Locale;
  vsMode: "ai" | "2p" | "training" | "cpu";
  trainingDummyMode: "stand" | "guard" | "ai";
  showHitboxes: boolean;
  trainingRestoreTimer: number;
  humanActive: boolean;
  stageIdx: number;
  // 18-cell select grid: 0..8 = LEADER_ORDER, 9..16 = MODEL_ORDER, 17 = RANDOM
  p1Cursor: number;
  p2Cursor: number;
  p1Locked: boolean;
  p2Locked: boolean;
  roundNumber: number;
  roundFramesLeft: number; // 99 * 60
  wins: [number, number];
  winnerSlot: 0 | 1 | -1; // -1 draw
  fighters: [FighterRuntime, FighterRuntime];
  projectiles: ProjectileEntity[];
  sparks: HitSpark[];
  dustEvents: DustEvent[];
  nextUid: number;
  hitstop: number;
  screenShake: number;
  wallResetFlash: number; // Stage 01 right-wall RESET button easter egg
  superFreeze: SuperFreezeInfo | null;
  prevKeys: string[];
  prevPointerDown: boolean;
  sfx: SoundTriggers;
}

export interface MoveFrameSpec {
  startup: number;
  active: number;
  total: number;
  damage: number;
  shieldDmg: number;
  hitstun: number;
  blockstun: number;
  pushX: number;
  launchY: number;
  reachX: number;
  hitbox: { ox: number; oy: number; w: number; h: number };
  multiHits?: number[];
  hitLow?: boolean;
  hitOverhead?: boolean;
  unblockableGrab?: boolean;
  meterGain: number;
}

export const MOVE_DATA: Record<AttackKind, MoveFrameSpec> = {
  jab1: { startup: 4, active: 4, total: 14, damage: 34, shieldDmg: 9, hitstun: 12, blockstun: 10, pushX: 2.0, launchY: 0, reachX: 58, hitbox: { ox: 12, oy: 44, w: 48, h: 36 }, meterGain: 12 },
  jab2: { startup: 5, active: 5, total: 17, damage: 44, shieldDmg: 12, hitstun: 15, blockstun: 12, pushX: 2.8, launchY: 0, reachX: 64, hitbox: { ox: 14, oy: 38, w: 54, h: 42 }, meterGain: 15 },
  jab3: { startup: 7, active: 6, total: 24, damage: 64, shieldDmg: 18, hitstun: 26, blockstun: 15, pushX: 6.0, launchY: 5.2, reachX: 72, hitbox: { ox: 14, oy: 26, w: 62, h: 58 }, meterGain: 22 },
  antiAir: { startup: 5, active: 7, total: 25, damage: 68, shieldDmg: 18, hitstun: 30, blockstun: 14, pushX: 3.2, launchY: 8.4, reachX: 62, hitbox: { ox: 8, oy: 48, w: 54, h: 68 }, meterGain: 22 },
  sweep: { startup: 7, active: 6, total: 25, damage: 56, shieldDmg: 16, hitstun: 28, blockstun: 15, pushX: 4.0, launchY: 4.2, reachX: 72, hitbox: { ox: 12, oy: 0, w: 64, h: 30 }, hitLow: true, meterGain: 18 },
  airKick: { startup: 5, active: 8, total: 20, damage: 52, shieldDmg: 15, hitstun: 22, blockstun: 13, pushX: 3.4, launchY: 0, reachX: 62, hitbox: { ox: 10, oy: 12, w: 56, h: 46 }, hitOverhead: true, meterGain: 16 },
  airSpec: { startup: 6, active: 10, total: 22, damage: 48, shieldDmg: 14, hitstun: 22, blockstun: 13, pushX: 3.2, launchY: 0, reachX: 56, hitbox: { ox: 8, oy: 4, w: 50, h: 44 }, hitOverhead: true, meterGain: 14 },
  crush: { startup: 13, active: 6, total: 32, damage: 88, shieldDmg: 48, hitstun: 40, blockstun: 22, pushX: 9.5, launchY: 6.2, reachX: 76, hitbox: { ox: 14, oy: 22, w: 66, h: 66 }, meterGain: 28 },
  specN: { startup: 9, active: 4, total: 25, damage: 0, shieldDmg: 0, hitstun: 18, blockstun: 12, pushX: 2.5, launchY: 0, reachX: 40, hitbox: { ox: 0, oy: 0, w: 0, h: 0 }, meterGain: 14 },
  specF: { startup: 7, active: 14, total: 27, damage: 30, shieldDmg: 10, hitstun: 22, blockstun: 12, pushX: 4.5, launchY: 4.8, reachX: 70, hitbox: { ox: 10, oy: 26, w: 62, h: 58 }, multiHits: [7, 13, 19], meterGain: 10 },
  specD: { startup: 4, active: 14, total: 28, damage: 66, shieldDmg: 20, hitstun: 26, blockstun: 14, pushX: 5.0, launchY: 4.5, reachX: 66, hitbox: { ox: 12, oy: 28, w: 58, h: 54 }, meterGain: 20 },
  super1: { startup: 5, active: 22, total: 38, damage: 38, shieldDmg: 16, hitstun: 28, blockstun: 16, pushX: 8.5, launchY: 7.4, reachX: 136, hitbox: { ox: 12, oy: 16, w: 136, h: 90 }, multiHits: [6, 12, 18, 25], meterGain: 0 },
  super3: { startup: 5, active: 30, total: 46, damage: 42, shieldDmg: 18, hitstun: 34, blockstun: 20, pushX: 11.0, launchY: 9.2, reachX: 166, hitbox: { ox: 12, oy: 12, w: 166, h: 98 }, multiHits: [5, 10, 15, 20, 26, 33], meterGain: 0 },
};

export function getMoveMultiHits(f: FighterRuntime, md: MoveFrameSpec): number[] | undefined {
  if (f.id === "H01" && f.attackKind === "super3") return [12, 18, 24];
  if (f.id === "H02" && f.attackKind === "super1") return [11, 18];
  if (f.id === "H02" && f.attackKind === "super3") return [10, 18];
  if (f.id === "H03" && f.attackKind === "super1") return [10, 16, 23];
  if (f.id === "H03" && f.attackKind === "super3") return [10, 15, 20, 25, 31];
  if (f.id === "H04" && f.attackKind === "super1") return [10, 16, 22];
  if (f.id === "H04" && f.attackKind === "super3") return [8, 14, 22, 28, 34];
  if (f.id === "H04D" && f.attackKind === "super1") return [10, 16, 22];
  if (f.id === "H04D" && f.attackKind === "super3") return [8, 14, 22, 28, 34];
  if (f.id === "H05" && f.attackKind === "specF") return [8];
  if (f.id === "H05" && f.attackKind === "super1") return f.wufengTimer > 0 ? [12, 21] : [12];
  if (f.id === "H05" && f.attackKind === "super3") return f.wufengTsunamiTimer > 0 ? [8, 14, 20, 26, 32] : [10, 16, 22];
  if (f.id === "H06" && f.attackKind === "specF") return [7, 14];
  if (f.id === "H06" && f.attackKind === "super1") return [8, 16];
  if (f.id === "H06" && f.attackKind === "super3") return [10, 18, 26];
  if (f.id === "H07" && f.attackKind === "specF") return [6, 11, 16];
  if (f.id === "H07" && f.attackKind === "super1") return [12, 20];
  if (f.id === "H07" && f.attackKind === "super3") return [10, 17, 24, 31];
  if (f.id === "H08" && f.attackKind === "specF") return [6, 12, 18];
  if (f.id === "H08" && f.attackKind === "super1") return [10, 18];
  if (f.id === "H08" && f.attackKind === "super3") return [10, 17, 24, 31];
  if (f.id === "H09" && f.attackKind === "super1") return [8, 14, 21];
  if (f.id === "H09" && f.attackKind === "super3") return [10, 20];
  if (f.id === "M01" && f.attackKind === "specF") return [7, 14];
  if (f.id === "M01" && f.attackKind === "super1") return [8, 14, 20, 26];
  if (f.id === "M01" && f.attackKind === "super3") return [10, 20];
  if (f.id === "M02" && f.attackKind === "specF") return [6, 12, 18];
  if (f.id === "M02" && f.attackKind === "super1") return [9, 17];
  if (f.id === "M02" && f.attackKind === "super3") return [8, 16, 24, 32];
  if (f.id === "M03" && f.attackKind === "specF") return [5, 11, 17];
  if (f.id === "M03" && f.attackKind === "super1") return [8, 15, 22];
  if (f.id === "M03" && f.attackKind === "super3") return [7, 13, 19, 25, 31];
  if (f.id === "M04" && f.attackKind === "specF") return [7, 15];
  if (f.id === "M04" && f.attackKind === "super1") return [6, 12, 18, 24];
  if (f.id === "M04" && f.attackKind === "super3") return [8, 15, 22, 29];
  if (f.id === "M05" && f.attackKind === "specF") return [7];
  if (f.id === "M05" && f.attackKind === "super1") return [8, 16];
  if (f.id === "M05" && f.attackKind === "super3") return [8, 15, 22, 29];
  if (f.id === "M06" && f.attackKind === "specF") return [6, 12, 18];
  if (f.id === "M06" && f.attackKind === "super1") return [7, 14, 21];
  if (f.id === "M06" && f.attackKind === "super3") return [7, 13, 19, 25, 31];
  if (f.id === "M07" && f.attackKind === "specF") return [6, 12, 18];
  if (f.id === "M07" && f.attackKind === "super1") return [8, 16, 24];
  if (f.id === "M07" && f.attackKind === "super3") return [8, 16, 24, 32];
  if (f.id === "M08" && f.attackKind === "specF") return [6, 12, 18];
  if (f.id === "M08" && f.attackKind === "super1") return [6, 12, 18, 24];
  if (f.id === "M08" && f.attackKind === "super3") return [8, 16, 24];
  return md.multiHits;
}

export function getHurtbox(f: FighterRuntime): BoxRect {
  const st = fighterMachine.state(f);
  if (st === "ko" || st === "knockdown") {
    return { x: f.x - 26, y: f.y, w: 52, h: 24 };
  }
  return { x: f.x - 18, y: f.y, w: 36, h: st === "crouch" ? 64 : 102 };
}

export function getActiveHitbox(f: FighterRuntime): BoxRect | null {
  const st = fighterMachine.state(f);
  if (st !== "attack" || !f.attackKind) return null;
  if ((f.id === "H02" || f.id === "H03" || f.id === "H04" || f.id === "H04D" || f.id === "H06" || f.id === "H07" || f.id === "H08" || f.id === "H09" || f.id.startsWith("M0")) && f.attackKind === "airSpec") return null;
  if ((f.id === "H04" || f.id === "H04D") && f.attackKind === "specF") return null; // Uses remote Guardrail / 403 Geo-Block clamp box!
  if (f.id === "H05" && f.attackKind === "specD") {
    if (f.wufengTimer === 0 || f.attackFrame < 7 || f.attackFrame > 14) return null;
    return { x: f.x - 68, y: 0, w: 136, h: 90 };
  }
  if (f.id === "H01" && f.attackKind === "specD") {
    if (!f.mergeStrike || f.attackFrame < 5 || f.attackFrame > 12) return null;
    const x = f.facing === 1 ? f.x - 10 : f.x - 62;
    return { x, y: f.y + 24, w: 72, h: 56 };
  }
  const md = MOVE_DATA[f.attackKind];
  if (md.hitbox.w <= 0) return null;
  const multiHits = getMoveMultiHits(f, md);
  const isAct = multiHits
    ? multiHits.some((mf) => f.attackFrame >= mf && f.attackFrame <= mf + 2)
    : f.attackFrame >= md.startup && f.attackFrame < md.startup + md.active;
  if (!isAct) return null;
  if (f.id === "H01" && f.attackKind === "super3") {
    return { x: f.x - 160, y: 0, w: 320, h: 132 };
  }
  if (f.id === "H03" && f.attackKind === "super3") {
    const x0 = f.facing === 1 ? f.x + 18 : STAGE_LEFT - 10;
    const x1 = f.facing === 1 ? STAGE_RIGHT + 10 : f.x - 18;
    return { x: Math.min(x0, x1), y: 26, w: Math.max(24, x1 - x0), h: 66 };
  }
  if (f.id === "H04" && f.attackKind === "super1") {
    return { x: f.banTargetX - 57, y: 0, w: 114, h: 155 };
  }
  if (f.id === "H04" && f.attackKind === "super3") {
    return { x: f.banTargetX - 110, y: 0, w: 220, h: 165 };
  }
  if (f.id === "H04D" && f.attackKind === "super1") {
    return { x: f.banTargetX - 68, y: 0, w: 136, h: 160 };
  }
  if (f.id === "H04D" && f.attackKind === "super3") {
    return { x: f.banTargetX - 118, y: 0, w: 236, h: 170 };
  }
  if (f.id === "H05" && f.attackKind === "super1") {
    return { x: f.banTargetX - 44, y: 0, w: 88, h: 112 };
  }
  if (f.id === "H05" && f.attackKind === "super3") {
    if (f.wufengTsunamiTimer > 0) {
      const x0 = f.facing === 1 ? f.x + 12 : STAGE_LEFT - 10;
      const x1 = f.facing === 1 ? STAGE_RIGHT + 10 : f.x - 12;
      return { x: Math.min(x0, x1), y: 12, w: Math.max(30, x1 - x0), h: 112 };
    }
    return { x: f.x - 108, y: 0, w: 216, h: 124 };
  }
  if (f.id === "H06" && f.attackKind === "super3") {
    return { x: f.x - 105, y: 0, w: 210, h: 125 };
  }
  if (f.id === "H07" && f.attackKind === "super1") {
    return { x: f.banTargetX - 48, y: 0, w: 96, h: 120 };
  }
  if (f.id === "H07" && f.attackKind === "super3") {
    return { x: f.x - 115, y: 0, w: 230, h: 130 };
  }
  if (f.id === "H08" && f.attackKind === "super3") {
    return { x: f.banTargetX - 96, y: 0, w: 192, h: 160 };
  }
  if (f.id === "H09" && f.attackKind === "super1") {
    return { x: f.banTargetX - 64, y: 0, w: 128, h: 120 };
  }
  if (f.id === "H09" && f.attackKind === "super3") {
    return { x: f.x - 100, y: 0, w: 200, h: 120 };
  }
  if (f.id === "M01" && f.attackKind === "super1") {
    const x0 = f.facing === 1 ? f.x + 18 : STAGE_LEFT - 10;
    const x1 = f.facing === 1 ? STAGE_RIGHT + 10 : f.x - 18;
    return { x: Math.min(x0, x1), y: 20, w: Math.max(24, x1 - x0), h: 72 };
  }
  if (f.id === "M01" && f.attackKind === "super3") {
    return { x: f.x - 105, y: 0, w: 210, h: 130 };
  }
  if (f.id === "M02" && f.attackKind === "super1") {
    return { x: f.banTargetX - 56, y: 0, w: 112, h: 130 };
  }
  if (f.id === "M02" && f.attackKind === "super3") {
    return { x: f.banTargetX - 110, y: 0, w: 220, h: 150 };
  }
  if (f.id === "M03" && f.attackKind === "super3") {
    return { x: f.banTargetX - 88, y: 0, w: 176, h: 120 };
  }
  if (f.id === "M04" && (f.attackKind === "super1" || f.attackKind === "super3")) {
    const rad = f.attackKind === "super3" ? 105 : 82;
    return { x: f.x - rad, y: 0, w: rad * 2, h: 118 };
  }
  if (f.id === "M05" && f.attackKind === "super3") {
    const x0 = f.facing === 1 ? f.x + 10 : STAGE_LEFT - 10;
    const x1 = f.facing === 1 ? STAGE_RIGHT + 10 : f.x - 10;
    return { x: Math.min(x0, x1), y: 8, w: Math.max(30, x1 - x0), h: 110 };
  }
  if (f.id === "M07" && f.attackKind === "super1") {
    return { x: f.facing === 1 ? f.x + 10 : f.x - 150, y: 10, w: 140, h: 110 };
  }
  if (f.id === "M07" && f.attackKind === "super3") {
    return { x: f.banTargetX - 100, y: 0, w: 200, h: 140 };
  }
  if (f.id === "M08" && (f.attackKind === "super1" || f.attackKind === "super3")) {
    const x0 = f.facing === 1 ? f.x + 18 : STAGE_LEFT - 10;
    const x1 = f.facing === 1 ? STAGE_RIGHT + 10 : f.x - 18;
    return { x: Math.min(x0, x1), y: 20, w: Math.max(24, x1 - x0), h: 72 };
  }
  const x = f.facing === 1 ? f.x + md.hitbox.ox : f.x - md.hitbox.ox - md.hitbox.w;
  return { x, y: f.y + md.hitbox.oy, w: md.hitbox.w, h: md.hitbox.h };
}

export function boxesOverlap(a: BoxRect, b: BoxRect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function cursorToFighterId(cursor: number, _seedFrame: number): FighterId {
  const safe = ((Math.floor(cursor) % ALL_FIGHTER_IDS.length) + ALL_FIGHTER_IDS.length) % ALL_FIGHTER_IDS.length;
  return ALL_FIGHTER_IDS[safe];
}

function pickRandomMatchup(seed: number, avoidA = -1, avoidB = -1): [number, number, number] {
  const n = ALL_FIGHTER_IDS.length; // 18
  const mix = (x: number) => Math.abs((Math.imul(Math.floor(x) + 137, 1103515245) + 12345) >> 16);
  let idx1 = mix(seed) % n;
  let idx2 = mix(seed + 79) % n;
  if (idx2 === idx1) idx2 = (idx1 + 1 + (mix(seed + 13) % (n - 1))) % n;
  if (idx1 === avoidA && idx2 === avoidB) {
    idx1 = (idx1 + 3) % n;
    idx2 = (idx2 + 5) % n;
    if (idx2 === idx1) idx2 = (idx1 + 1) % n;
  }
  const stIdx = mix(seed + 251) % 4;
  return [idx1, idx2, stIdx];
}

const NO_FLOW_ENV: FlowEnv = {
  startMatch: false,
  introDone: false,
  roundOver: false,
  nextRound: false,
  matchOver: false,
  rematch: false,
  toSelect: false,
};

const IDLE_FIGHTER_ENV: FighterEnv = {
  resetRound: false,
  koNow: false,
  dizzyNow: false,
  hitNow: false,
  knockdownNow: false,
  blockNow: false,
  dashNow: false,
  attackNow: false,
  jumpNow: false,
  crouchHold: false,
  walkInput: false,
  landed: true,
  doneTimer: false,
};

export function makeFighter(slot: 0 | 1, id: FighterId, carryMeter = 50): FighterRuntime {
  const spec = FIGHTERS[id];
  const f: FighterRuntime = {
    slot,
    id,
    x: slot === 0 ? 196 : 444,
    y: 0,
    vx: 0,
    vy: 0,
    facing: slot === 0 ? 1 : -1,
    hp: spec.maxHp,
    maxHp: spec.maxHp,
    trailHp: spec.maxHp,
    meter: carryMeter,
    shield: MAX_SHIELD,
    jumpsUsed: 0,
    blockHoldFrames: 0,
    attackKind: null,
    attackFrame: 0,
    attackTotal: 0,
    moveHasHit: false,
    multiHitMask: 0,
    comboQueueNext: false,
    inputBuffer: null,
    hitShudder: 0,
    knockedAir: false,
    wakeupInvuln: 0,
    armorHits: 0,
    counterActive: false,
    awakenedTimer: 0,
    stunTimer: 0,
    invulnTimer: 0,
    stateFrames: 0,
    landingLag: 0,
    guardVisual: 0,
    lastProjGroupId: 0,
    comboCount: 0,
    comboDamage: 0,
    comboHitPop: 0,
    lastCallout: "",
    calloutTimer: 0,
    afterimages: [],
    traitValue:
      id === "H01"
        ? 300
        : id === "H02"
        ? 1
        : id === "H03" || id === "H05" || id === "H07" || id === "H08" || id === "H09" || id.startsWith("M0")
        ? 100
        : id === "H06"
        ? 80
        : id === "H04"
        ? 15
        : 0,
    traitLockTimer: 0,
    worktree: null,
    mergeStrike: false,
    resetPulseTimer: 0,
    botAppSwarmTimer: 0,
    botSpawnSeq: 0,
    ultramanTimer: 0,
    silenceTimer: 0,
    guardrailCrush: null,
    staffBannerTimer: 0,
    spaciumBeamTimer: 0,
    asl4DomainTimer: 0,
    banNoticeTimer: 0,
    politeRefusalTimer: 0,
    shadowStepTimer: 0,
    strikeBanTimer: 0,
    banTargetX: slot === 0 ? 444 : 196,
    wufengTimer: 0,
    serverBusyTimer: 0,
    wufengTsunamiTimer: 0,
    cudaMoatTimer: 0,
    kitchenOvenTimer: 0,
    waferShieldTimer: 0,
    amdYesTimer: 0,
    diamondFlashTimer: 0,
    mi300xBannerTimer: 0,
    xHardcoreTimer: 0,
    xTweetTimer: 0,
    cybertruckBannerTimer: 0,
    mechazillaTimer: 0,
    zuckChainTimer: 0,
    raybanFlashTimer: 0,
    octagonCageTimer: 0,
    dragonCotTimer: 0,
    dragonBeamTimer: 0,
    lazySighTimer: 0,
    claudeSanctuaryTimer: 0,
    redCardTimer: 0,
    geminiUltraTimer: 0,
    geminiSearchTimer: 0,
    grokSpicyTimer: 0,
    grokSmirkTimer: 0,
    grokCycloneTimer: 0,
    dafeiyuThinkTimer: 0,
    dafeiyuRiceTimer: 0,
    dafeiyuChompTimer: 0,
    doubaoVoiceTimer: 0,
    doubaoDroolTimer: 0,
    qwenMaxTimer: 0,
    qwenScreenTimer: 0,
    kimiMoonTimer: 0,
    kimiBookmarkTimer: 0,
    kimiSymphonyTimer: 0,
    healCooldown: 0,
    sm: fighterMachine.start(),
  };
  return fighterMachine.step(f, IDLE_FIGHTER_ENV);
}

export const INITIAL_STATE: GameState = {
  flow: flowMachine.step({ sm: flowMachine.start() }, NO_FLOW_ENV),
  phaseTimer: 0,
  lang: "zh",
  vsMode: "cpu",
  trainingDummyMode: "stand",
  showHitboxes: false,
  trainingRestoreTimer: 0,
  humanActive: false,
  stageIdx: 0,
  p1Cursor: 4, // H04D 黑化达里奥 Dark Dario
  p2Cursor: 3, // H04 达里奥 Dario
  p1Locked: false,
  p2Locked: false,
  roundNumber: 1,
  roundFramesLeft: ROUND_SECONDS * 60,
  wins: [0, 0],
  winnerSlot: -1,
  fighters: [makeFighter(0, "H04D", 150), makeFighter(1, "H04", 150)],
  projectiles: [],
  sparks: [],
  dustEvents: [],
  nextUid: 1,
  hitstop: 0,
  screenShake: 0,
  wallResetFlash: 0,
  superFreeze: null,
  prevKeys: [],
  prevPointerDown: false,
  sfx: {
    uiMove: 0,
    uiConfirm: 0,
    whiff: 0,
    hitLight: 0,
    hitHeavy: 0,
    block: 0,
    parry: 0,
    dash: 0,
    special: 0,
    crush: 0,
    break429: 0,
    superFlash: 0,
    ko: 0,
  },
};

interface PlayerPad {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  guard: boolean;
  jEdge: boolean;
  kEdge: boolean;
  lEdge: boolean;
  uEdge: boolean;
  iEdge: boolean;
  oEdge: boolean;
}

function readHumanPad(
  slot: 0 | 1,
  vsMode: "ai" | "2p" | "training" | "cpu",
  keys: readonly string[],
  edges: readonly string[]
): PlayerPad {
  const held = (k: string) => keys.includes(k) || keys.includes(k.toUpperCase()) || keys.includes(k.toLowerCase());
  const pressed = (k: string) =>
    edges.includes("keydown:" + k) ||
    edges.includes("keydown:" + k.toUpperCase()) ||
    edges.includes("keydown:" + k.toLowerCase());

  if (slot === 0) {
    const soloCtrl = vsMode !== "2p";
    return {
      left: held("a") || (soloCtrl && keys.includes("ArrowLeft")),
      right: held("d") || (soloCtrl && keys.includes("ArrowRight")),
      up: held("w") || (soloCtrl && keys.includes("ArrowUp")),
      down: held("s") || (soloCtrl && keys.includes("ArrowDown")),
      guard: held("Shift") || held("ShiftLeft") || (soloCtrl && held("ShiftRight")),
      jEdge: pressed("j") || pressed("z"),
      kEdge: pressed("k") || pressed("x") || (soloCtrl && (pressed(" ") || pressed("Space"))),
      lEdge: pressed("l") || pressed("c"),
      uEdge: pressed("u"),
      iEdge: pressed("i"),
      oEdge: pressed("o"),
    };
  }
  return {
    left: keys.includes("ArrowLeft"),
    right: keys.includes("ArrowRight"),
    up: keys.includes("ArrowUp"),
    down: keys.includes("ArrowDown"),
    guard: keys.includes("ShiftRight") || keys.includes("0"),
    jEdge: pressed("1") || pressed(","),
    kEdge: pressed("2") || pressed("."),
    lEdge: pressed("3") || pressed("/"),
    uEdge: pressed("4") || pressed(";"),
    iEdge: pressed("5") || pressed("'"),
    oEdge: pressed("6") || pressed("]"),
  };
}

function captureBufferFromPad(
  pad: PlayerPad,
  facing: 1 | -1
): BufferedAction | null {
  const forward = (facing === 1 && pad.right) || (facing === -1 && pad.left);
  const back = (facing === 1 && pad.left) || (facing === -1 && pad.right);
  const dir: BufferedAction["dir"] = pad.down
    ? "d"
    : pad.up
    ? "u"
    : forward
    ? "f"
    : back
    ? "b"
    : "n";
  if (pad.iEdge) return { action: "i", dir, ttl: 6 };
  if (pad.oEdge) return { action: "o", dir, ttl: 6 };
  if (pad.uEdge) return { action: "u", dir, ttl: 6 };
  if (pad.lEdge) return { action: "l", dir, ttl: 6 };
  if (pad.jEdge) return { action: "j", dir, ttl: 6 };
  if (pad.kEdge) return { action: "k", dir, ttl: 6 };
  return null;
}

/** Deterministic fighting-game AI brain for CPU opponent (and Attract showcase). */
function computeAiPad(
  me: FighterRuntime,
  opp: FighterRuntime,
  projectiles: readonly ProjectileEntity[],
  frame: number,
  aggressiveness: number
): PlayerPad {
  const pad: PlayerPad = {
    left: false,
    right: false,
    up: false,
    down: false,
    guard: false,
    jEdge: false,
    kEdge: false,
    lEdge: false,
    uEdge: false,
    iEdge: false,
    oEdge: false,
  };

  const dx = opp.x - me.x;
  const dist = Math.abs(dx);
  const towardLeft = dx < 0;
  const awayLeft = dx > 0;
  const hash = (frame * 73 + me.slot * 197 + Math.floor(me.x)) % 100;
  const pulse = frame % 10 === me.slot * 5;

  // Check incoming threat projectile within 75px
  const threatProj = projectiles.find(
    (p) => p.owner !== me.slot && !p.isTrap && Math.abs(p.x - me.x) < 75 && Math.sign(p.vx) === Math.sign(me.x - p.x)
  );
  if (threatProj) {
    if (hash < 35 && me.y === 0 && pulse) {
      pad.kEdge = true; // Jump over projectile!
    } else {
      pad.left = awayLeft;
      pad.right = !awayLeft;
    }
    return pad;
  }

  // Burst out of long combo if shield full!
  if (fighterMachine.state(me) === "hitstun" && opp.comboCount >= 4 && me.shield >= 85 && pulse) {
    pad.oEdge = true;
    return pad;
  }

  // Dash-cancel out of H03 Sam's AGI IS NEAR hype stance!
  if (me.id === "H03" && me.attackKind === "specD" && me.attackFrame >= 16 && me.shield >= 35) {
    pad.lEdge = true;
    return pad;
  }

  // H04/H04D/H05/H07/H09/M01/M02/M04 Counter OR H06 Jensen Wafer Shield when attacked!
  if ((me.id === "H04" || me.id === "H04D" || me.id === "H07" || me.id === "H09" || me.id === "M01" || me.id === "M02" || me.id === "M04" || (me.id === "H05" && me.wufengTimer === 0)) && me.y === 0 && dist < 110 && opp.attackKind && opp.attackFrame < 16 && hash < 28 && pulse) {
    pad.down = true;
    pad.uEdge = true;
    return pad;
  }
  // M05 DeepSeek dry rice / M06 Doubao drool heal + shield restore when slightly hurt!
  if ((me.id === "M05" || me.id === "M06") && me.y === 0 && pulse && me.hp < me.maxHp * 0.85 && dist > 68 && hash < 36) {
    pad.down = true;
    pad.uEdge = true;
    return pad;
  }
  if (me.id === "H06" && me.y === 0 && dist < 85 && opp.attackKind && opp.attackFrame < 14 && hash < 22 && pulse) {
    pad.down = true;
    pad.uEdge = true;
    return pad;
  }

  // Block close opponent attacks sometimes
  if (dist < 78 && opp.attackKind && opp.attackFrame < 14 && hash > aggressiveness) {
    pad.left = awayLeft;
    pad.right = !awayLeft;
    if (opp.attackKind === "sweep") pad.down = true;
    return pad;
  }

  // Continue J-J-J combo or L-cancel when landing hits!
  if (me.attackKind && me.moveHasHit && pulse) {
    if (me.attackKind === "jab1" || me.attackKind === "jab2") {
      pad.jEdge = true;
      return pad;
    }
    if (me.attackKind === "jab3" && me.shield >= 45 && hash < 45) {
      pad.lEdge = true; // BVN flash-step cancel!
      return pad;
    }
  }

  // Unleash 3-bar Awakening or 1-bar Super when in range (saving up for Ultraman / Wufeng / Lv3 when close to 300)!
  const super3Range = me.id === "H03" || me.id === "H04" || me.id === "H04D" || me.id === "H05" || me.id === "H06" || me.id === "H07" || me.id === "H08" || me.id === "H09" || me.id.startsWith("M0") ? 420 : 250;
  const super1Range = me.id === "H03" || me.id === "H04" || me.id === "H04D" || me.id === "H05" || me.id === "H06" || me.id === "H07" || me.id === "H08" || me.id === "H09" || me.id.startsWith("M0") ? 360 : 250;
  const saveForLv3 =
    ((me.id === "H03" && me.ultramanTimer === 0) || (me.id === "H05" && me.wufengTimer === 0) || (me.id === "H08" && me.xHardcoreTimer === 0 && me.meter >= 155)) &&
      me.meter >= 145 ||
    me.meter >= 200;
  if (frame > 105 && pulse && me.y === 0 && fighterMachine.state(opp) !== "ko") {
    if (me.meter >= 300 && dist < super3Range && hash < 75) {
      pad.down = true;
      pad.iEdge = true;
      return pad;
    }
    if (!saveForLv3 && (me.id === "H04" || me.id === "H04D") && me.meter >= 100 && dist < super1Range && opp.silenceTimer === 0 && hash < 28) {
      pad.iEdge = true;
      return pad;
    }
    if (!saveForLv3 && me.meter >= 100 && dist < super1Range && hash < 22) {
      pad.iEdge = true;
      return pad;
    }
  }

  // Anti-air jumping opponent!
  if (opp.y > 32 && dist < 74 && me.y === 0 && pulse && hash < 68) {
    pad.up = true;
    pad.jEdge = true;
    return pad;
  }

  // Close-range mixups
  if (dist < 62) {
    if (pulse) {
      if (fighterMachine.state(opp) === "block" && hash < 38) {
        // Guard break crush or low sweep!
        if (hash < 18) pad.oEdge = true;
        else {
          pad.down = true;
          pad.jEdge = true;
        }
      } else if (hash < 58) {
        pad.jEdge = true;
      } else if (hash < 78) {
        pad.left = towardLeft;
        pad.right = !towardLeft;
        pad.uEdge = true;
      } else if (hash < 90) {
        pad.down = true;
        pad.uEdge = true;
      }
    }
    return pad;
  }

  // Fighter-specific mid-range signature specials for H03, H04 & H08
  if (me.id === "H03" && me.y === 0 && pulse && dist > 110 && me.traitValue < 200 && me.ultramanTimer === 0 && hash < 34) {
    pad.down = true;
    pad.uEdge = true;
    return pad;
  }
  if ((me.id === "H04" || me.id === "H04D") && me.y === 0 && pulse && dist >= 80 && dist < 245 && hash < 34) {
    pad.left = towardLeft;
    pad.right = !towardLeft;
    pad.uEdge = true;
    return pad;
  }
  if (me.id === "H08" && me.y === 0 && pulse && dist > 135 && me.xHardcoreTimer === 0 && hash < 28) {
    pad.down = true;
    pad.uEdge = true;
    return pad;
  }

  // Mid/Far range neutral: walk in, flash-step in, or fire projectile!
  if (dist > 150 && pulse && hash < 34) {
    pad.uEdge = true;
    return pad;
  }
  if (dist > 110 && pulse && hash >= 34 && hash < 52 && me.shield > 50) {
    pad.left = towardLeft;
    pad.right = !towardLeft;
    pad.lEdge = true;
    return pad;
  }
  if (dist > 85 && pulse && hash >= 52 && hash < 68) {
    pad.left = towardLeft;
    pad.right = !towardLeft;
    pad.uEdge = true;
    return pad;
  }

  // Default: advance toward opponent
  pad.left = towardLeft;
  pad.right = !towardLeft;
  if (frame % 45 === 0 && hash < 25) pad.kEdge = true;
  return pad;
}

function clampStageX(x: number): number {
  return Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, x));
}

/** Pure 60fps step function for `useGameState` and `Playtest`. */
export function step(s: GameState, input: FrameInput, frame: number): GameState {
  const rawKeys = input.keys ?? [];
  const edges = keyEdges(s.prevKeys, rawKeys);
  const ptr = input.pointer;
  const ptrDown = Boolean(ptr?.down);
  const ptrClicked = ptrDown && !s.prevPointerDown;
  const sfx: SoundTriggers = { ...s.sfx };
  const hasAnyLiveKey = rawKeys.length > 0;
  const humanActive = s.humanActive || hasAnyLiveKey || ptrClicked;

  const pressedAny = (ks: string[]) =>
    ks.some(
      (k) =>
        edges.includes("keydown:" + k) ||
        edges.includes("keydown:" + k.toUpperCase()) ||
        edges.includes("keydown:" + k.toLowerCase())
    );

  const phase = flowMachine.state(s.flow);
  const nextVsMode = (m: GameState["vsMode"]): GameState["vsMode"] =>
    m === "ai" ? "2p" : m === "2p" ? "training" : m === "training" ? "cpu" : "ai";

  // Check if 2P pressed any dedicated 2P key -> auto-enable 2P mode!
  const p2KeyHit = pressedAny(["1", "2", "3", "4", "5", "6", ",", ".", "/"]);
  // Auto-exit initial CPU attract showcase as soon as player navigates or locks in Select!
  const firstHumanSelectNav =
    phase === "select" &&
    !s.humanActive &&
    pressedAny(["w", "a", "s", "d", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "j", "z", "Enter"]);
  let lang: Locale = s.lang ?? "zh";
  let vsMode: GameState["vsMode"] = p2KeyHit ? "2p" : firstHumanSelectNav && s.vsMode === "cpu" ? "ai" : s.vsMode;
  let modeSwitched = false;

  if (pressedAny(["F5", "g"])) {
    lang = lang === "zh" ? "en" : "zh";
    sfx.uiMove += 1;
  }

  // Accept [M], [`], [Tab], [F4] everywhere so macOS / Bevy focus traversal swallowing Tab never blocks switching!
  if (pressedAny(["Tab", "\t", "m", "`", "~", "Backquote", "F4"])) {
    vsMode = nextVsMode(vsMode);
    modeSwitched = true;
    sfx.uiMove += 1;
  } else if (phase === "select" && pressedAny(["F3", "c"])) {
    vsMode = "cpu";
    modeSwitched = true;
    sfx.uiMove += 1;
  }

  // Clickable Top Mode Tabs (SelectView) & Language Capsule & Battle Mode Strip in 1920x1080 coords
  if (ptrClicked && ptr) {
    if (phase === "select" && ptr.y >= 26 && ptr.y <= 104) {
      if (ptr.x >= 908 && ptr.x <= 1022) {
        lang = lang === "zh" ? "en" : "zh";
        sfx.uiMove += 1;
      } else if (ptr.x >= 1028 && ptr.x <= 1180) {
        vsMode = nextVsMode(vsMode);
        modeSwitched = true;
        sfx.uiMove += 1;
      } else if (ptr.x >= 1184 && ptr.x <= 1350) {
        vsMode = "ai";
        modeSwitched = true;
        sfx.uiMove += 1;
      } else if (ptr.x >= 1352 && ptr.x <= 1518) {
        vsMode = "2p";
        modeSwitched = true;
        sfx.uiMove += 1;
      } else if (ptr.x >= 1520 && ptr.x <= 1692) {
        vsMode = "training";
        modeSwitched = true;
        sfx.uiMove += 1;
      } else if (ptr.x >= 1694 && ptr.x <= 1866) {
        vsMode = "cpu";
        modeSwitched = true;
        sfx.uiMove += 1;
      }
    } else if (phase !== "select" && ptr.x >= 520 && ptr.x <= 1400 && ptr.y >= 162 && ptr.y <= 208) {
      vsMode = nextVsMode(vsMode);
      modeSwitched = true;
      sfx.uiMove += 1;
    }
  }

  let trainingDummyMode = s.trainingDummyMode;
  let showHitboxes = vsMode === "training" ? s.showHitboxes : false;
  if (vsMode === "training" && pressedAny(["F1"])) {
    showHitboxes = !showHitboxes;
    sfx.uiMove += 1;
  }
  if (vsMode === "training" && pressedAny(["F2"])) {
    trainingDummyMode =
      trainingDummyMode === "stand" ? "guard" : trainingDummyMode === "guard" ? "ai" : "stand";
    sfx.uiMove += 1;
  }

  const escToSelect = phase !== "select" && pressedAny(["Escape", "Backspace"]);

  // ============================================================================
  // PHASE 1: 17-FIGHTER CHARACTER SELECT SCREEN
  // ============================================================================
  if (phase === "select" || escToSelect) {
    if (escToSelect) {
      sfx.uiMove += 1;
      return {
        ...s,
        flow: flowMachine.step(s.flow, {
          startMatch: false,
          introDone: false,
          roundOver: false,
          nextRound: false,
          matchOver: false,
          rematch: false,
          toSelect: true,
        }),
        phaseTimer: 0,
        humanActive,
        lang,
        vsMode,
        trainingDummyMode,
        showHitboxes,
        p1Locked: false,
        p2Locked: false,
        superFreeze: null,
        prevKeys: [...rawKeys],
        prevPointerDown: ptrDown,
        sfx,
      };
    }

    const unlockedByHumanWake = !s.humanActive && (hasAnyLiveKey || ptrClicked);
    let p1Cursor = s.p1Cursor;
    let p2Cursor = s.p2Cursor;
    let p1Locked = modeSwitched || unlockedByHumanWake ? false : s.p1Locked;
    let p2Locked = modeSwitched || unlockedByHumanWake ? false : s.p2Locked;
    let stageIdx = s.stageIdx;

    // Stage cycle Q / E, or one-key random matchup R
    if (pressedAny(["q"])) {
      stageIdx = (stageIdx + 3) % 4;
      sfx.uiMove += 1;
    } else if (pressedAny(["e"])) {
      stageIdx = (stageIdx + 1) % 4;
      sfx.uiMove += 1;
    } else if (pressedAny(["r"]) || (ptrClicked && ptr && ptr.x >= 1210 && ptr.x <= 1455 && ptr.y >= 725 && ptr.y <= 855)) {
      const [r1, r2, rSt] = pickRandomMatchup(frame * 31 + p1Cursor * 7 + p2Cursor * 13 + 5, p1Cursor, p2Cursor);
      p1Cursor = r1;
      p2Cursor = r2;
      stageIdx = rSt;
      p1Locked = false;
      p2Locked = false;
      sfx.uiMove += 1;
    }

    const moveGrid = (cur: number, dx: number, dy: number): number => {
      // 18-fighter 4-row grid:
      // Row 0: Leaders top [0..4] (5 cols), Row 1: Leaders bot [5..9] (5 cols)
      // Row 2: Models top [10..13] (4 cols), Row 3: Models bot [14..17] (4 cols)
      const rows = [
        [0, 1, 2, 3, 4],
        [5, 6, 7, 8, 9],
        [10, 11, 12, 13],
        [14, 15, 16, 17],
      ];
      let r = 0;
      let c = 0;
      for (let ri = 0; ri < rows.length; ri++) {
        const ci = rows[ri].indexOf(cur);
        if (ci >= 0) {
          r = ri;
          c = ci;
          break;
        }
      }
      if (dx !== 0) {
        const row = rows[r];
        return row[(c + dx + row.length) % row.length];
      }
      const nr = (r + dy + rows.length) % rows.length;
      const nextRow = rows[nr];
      return nextRow[Math.min(c, nextRow.length - 1)];
    };

    const soloNav = vsMode !== "2p";
    const p1Left = pressedAny(soloNav ? ["a", "ArrowLeft"] : ["a"]);
    const p1Right = pressedAny(soloNav ? ["d", "ArrowRight"] : ["d"]);
    const p1Up = pressedAny(soloNav ? ["w", "ArrowUp"] : ["w"]);
    const p1Down = pressedAny(soloNav ? ["s", "ArrowDown"] : ["s"]);

    if (!p1Locked) {
      if (p1Left) { p1Cursor = moveGrid(p1Cursor, -1, 0); sfx.uiMove += 1; }
      else if (p1Right) { p1Cursor = moveGrid(p1Cursor, 1, 0); sfx.uiMove += 1; }
      else if (p1Up) { p1Cursor = moveGrid(p1Cursor, 0, -1); sfx.uiMove += 1; }
      else if (p1Down) { p1Cursor = moveGrid(p1Cursor, 0, 1); sfx.uiMove += 1; }

      if (pressedAny(["j", "z", "Enter"])) {
        p1Locked = true;
        sfx.uiConfirm += 1;
        if (soloNav) {
          // Pre-highlight thematic rival so player can either press J immediately or browse CPU opponents!
          const rivals: Record<number, number> = {
            0: 1, 1: 0, 2: 3, 3: 4, 4: 3, 5: 6, 6: 7, 7: 8, 8: 9, 9: 8,
            10: 11, 11: 10, 12: 11, 13: 8, 14: 11, 15: 5, 16: 17, 17: 16,
          };
          p2Cursor = rivals[p1Cursor] ?? ((p1Cursor + 7) % ALL_FIGHTER_IDS.length);
        }
      }
    } else if (pressedAny(["k", "u", "Escape", "Backspace"])) {
      p1Locked = false;
      p2Locked = false;
      sfx.uiMove += 1;
    } else if (soloNav && !p2Locked) {
      // Step B in AI / Training mode: player picks CPU / dummy opponent freely!
      if (p1Left) { p2Cursor = moveGrid(p2Cursor, -1, 0); sfx.uiMove += 1; }
      else if (p1Right) { p2Cursor = moveGrid(p2Cursor, 1, 0); sfx.uiMove += 1; }
      else if (p1Up) { p2Cursor = moveGrid(p2Cursor, 0, -1); sfx.uiMove += 1; }
      else if (p1Down) { p2Cursor = moveGrid(p2Cursor, 0, 1); sfx.uiMove += 1; }

      if (pressedAny(["j", "z", "Enter"])) {
        p2Locked = true;
        sfx.uiConfirm += 1;
      }
    }

    if (vsMode === "2p" && !p2Locked) {
      if (pressedAny(["ArrowLeft"])) { p2Cursor = moveGrid(p2Cursor, -1, 0); sfx.uiMove += 1; }
      else if (pressedAny(["ArrowRight"])) { p2Cursor = moveGrid(p2Cursor, 1, 0); sfx.uiMove += 1; }
      else if (pressedAny(["ArrowUp"])) { p2Cursor = moveGrid(p2Cursor, 0, -1); sfx.uiMove += 1; }
      else if (pressedAny(["ArrowDown"])) { p2Cursor = moveGrid(p2Cursor, 0, 1); sfx.uiMove += 1; }

      if (pressedAny(["1", ","])) {
        p2Locked = true;
        sfx.uiConfirm += 1;
      }
    } else if (vsMode === "2p" && p2Locked && pressedAny(["2", "."])) {
      p2Locked = false;
      sfx.uiMove += 1;
    }

    // Idle Attract Showcase: waits 2.5 seconds (150 frames) then auto-launches M01 vs M02 CPU fight!
    const timer = modeSwitched || unlockedByHumanWake ? 0 : s.phaseTimer + 1;
    if (!humanActive) {
      if (timer === 110) {
        p1Locked = true;
        sfx.uiConfirm += 1;
      }
      if (timer === 135) {
        p2Locked = true;
        sfx.uiConfirm += 1;
      }
    }

    const startNow = p1Locked && p2Locked && (!humanActive ? timer >= 150 : true);
    if (startNow) {
      const id1 = cursorToFighterId(p1Cursor, frame + 3);
      const id2 = cursorToFighterId(p2Cursor, frame + 11);
      const startMeter = vsMode === "training" ? MAX_METER : vsMode === "cpu" ? 150 : 100;
      return {
        ...s,
        flow: flowMachine.step(s.flow, {
          startMatch: true,
          introDone: false,
          roundOver: false,
          nextRound: false,
          matchOver: false,
          rematch: false,
          toSelect: false,
        }),
        phaseTimer: 0,
        humanActive,
        lang,
        vsMode,
        trainingDummyMode,
        showHitboxes,
        trainingRestoreTimer: 0,
        stageIdx,
        p1Cursor,
        p2Cursor,
        p1Locked: false,
        p2Locked: false,
        roundNumber: 1,
        roundFramesLeft: ROUND_SECONDS * 60,
        wins: [0, 0],
        winnerSlot: -1,
        fighters: [makeFighter(0, id1, startMeter), makeFighter(1, id2, startMeter)],
        projectiles: [],
        sparks: [],
        dustEvents: [],
        hitstop: 0,
        screenShake: 0,
        wallResetFlash: 0,
        superFreeze: null,
        prevKeys: [...rawKeys],
        prevPointerDown: ptrDown,
        sfx,
      };
    }

    return {
      ...s,
      flow: flowMachine.step(s.flow, NO_FLOW_ENV),
      phaseTimer: timer,
      humanActive,
      lang,
      vsMode,
      trainingDummyMode,
      showHitboxes,
      stageIdx,
      p1Cursor,
      p2Cursor,
      p1Locked,
      p2Locked,
      prevKeys: [...rawKeys],
      prevPointerDown: ptrDown,
      sfx,
    };
  }

  // Instant Random Matchup in CPU Spectator mode [R] (from intro / fight / roundOver / matchOver)
  if (vsMode === "cpu" && pressedAny(["r"])) {
    const [r1, r2, rSt] = pickRandomMatchup(
      frame * 37 + s.fighters[0].x + s.fighters[1].x,
      ALL_FIGHTER_IDS.indexOf(s.fighters[0].id),
      ALL_FIGHTER_IDS.indexOf(s.fighters[1].id)
    );
    sfx.uiConfirm += 1;
    return {
      ...s,
      flow: flowMachine.step(s.flow, { ...NO_FLOW_ENV, rematch: true }),
      phaseTimer: 0,
      stageIdx: rSt,
      p1Cursor: r1,
      p2Cursor: r2,
      roundNumber: 1,
      roundFramesLeft: ROUND_SECONDS * 60,
      wins: [0, 0],
      winnerSlot: -1,
      fighters: [makeFighter(0, ALL_FIGHTER_IDS[r1], 150), makeFighter(1, ALL_FIGHTER_IDS[r2], 150)],
      projectiles: [],
      sparks: [],
      dustEvents: [],
      hitstop: 0,
      screenShake: 0,
      wallResetFlash: 0,
      superFreeze: null,
      humanActive,
      lang,
      vsMode,
      trainingDummyMode,
      showHitboxes,
      prevKeys: [...rawKeys],
      prevPointerDown: ptrDown,
      sfx,
    };
  }

  // ============================================================================
  // PHASE 2: ROUND INTRO BANNER ("ROUND X — FIGHT!")
  // ============================================================================
  if (phase === "intro") {
    const timer = s.phaseTimer + 1;
    const introDone = vsMode === "training" ? timer >= 18 : timer >= 56;
    if (introDone) sfx.uiConfirm += 1;
    return {
      ...s,
      flow: flowMachine.step(s.flow, {
        startMatch: false,
        introDone,
        roundOver: false,
        nextRound: false,
        matchOver: false,
        rematch: false,
        toSelect: false,
      }),
      phaseTimer: introDone ? 0 : timer,
      humanActive,
      lang,
      vsMode,
      trainingDummyMode,
      showHitboxes,
      prevKeys: [...rawKeys],
      prevPointerDown: ptrDown,
      sfx,
    };
  }

  // ============================================================================
  // PHASE 4 & 5: ROUND OVER & MATCH OVER
  // ============================================================================
  if (phase === "roundOver") {
    const timer = s.phaseTimer + 1;
    const matchDone = s.wins[0] >= 2 || s.wins[1] >= 2;
    if (timer >= 84) {
      if (matchDone) {
        return {
          ...s,
          flow: flowMachine.step(s.flow, {
            startMatch: false,
            introDone: false,
            roundOver: false,
            nextRound: false,
            matchOver: true,
            rematch: false,
            toSelect: false,
          }),
          phaseTimer: 0,
          humanActive,
          lang,
          vsMode,
          trainingDummyMode,
          showHitboxes,
          prevKeys: [...rawKeys],
          prevPointerDown: ptrDown,
          sfx,
        };
      }
      // Setup next round keeping 65% of accumulated meter + +60 bonus!
      const f0 = s.fighters[0];
      const f1 = s.fighters[1];
      return {
        ...s,
        flow: flowMachine.step(s.flow, {
          startMatch: false,
          introDone: false,
          roundOver: false,
          nextRound: true,
          matchOver: false,
          rematch: false,
          toSelect: false,
        }),
        phaseTimer: 0,
        roundNumber: s.roundNumber + 1,
        roundFramesLeft: ROUND_SECONDS * 60,
        fighters: [
          makeFighter(0, f0.id, Math.min(MAX_METER, Math.round(f0.meter * 0.65 + 60))),
          makeFighter(1, f1.id, Math.min(MAX_METER, Math.round(f1.meter * 0.65 + 60))),
        ],
        projectiles: [],
        sparks: [],
        dustEvents: [],
        hitstop: 0,
        screenShake: 0,
        superFreeze: null,
        humanActive,
        lang,
        vsMode,
        trainingDummyMode,
        showHitboxes,
        prevKeys: [...rawKeys],
        prevPointerDown: ptrDown,
        sfx,
      };
    }
    return {
      ...s,
      phaseTimer: timer,
      humanActive,
      lang,
      vsMode,
      trainingDummyMode,
      showHitboxes,
      fighters: [
        { ...s.fighters[0], trailHp: Math.max(s.fighters[0].hp, s.fighters[0].trailHp - 12) },
        { ...s.fighters[1], trailHp: Math.max(s.fighters[1].hp, s.fighters[1].trailHp - 12) },
      ],
      sparks: s.sparks.map((sp) => ({ ...sp, frame: sp.frame + 1 })).filter((sp) => sp.frame < sp.maxFrames),
      dustEvents: s.dustEvents.map((d) => ({ ...d, frame: d.frame + 1 })).filter((d) => d.frame < d.maxFrames),
      screenShake: Math.max(0, s.screenShake - 1),
      prevKeys: [...rawKeys],
      prevPointerDown: ptrDown,
      sfx,
    };
  }

  if (phase === "matchOver") {
    const timer = s.phaseTimer + 1;
    const manualRematch = pressedAny(["j", "z", "Enter"]);
    const autoTimeout = (!humanActive || vsMode === "cpu") && timer >= 150;
    const rematchHit = manualRematch || autoTimeout;
    const backSelectHit = pressedAny(["u", "k"]);
    if (backSelectHit) {
      sfx.uiMove += 1;
      return {
        ...s,
        flow: flowMachine.step(s.flow, {
          startMatch: false,
          introDone: false,
          roundOver: false,
          nextRound: false,
          matchOver: false,
          rematch: false,
          toSelect: true,
        }),
        phaseTimer: 0,
        humanActive,
        lang,
        vsMode,
        trainingDummyMode,
        showHitboxes,
        prevKeys: [...rawKeys],
        prevPointerDown: ptrDown,
        sfx,
      };
    }
    if (rematchHit) {
      sfx.uiConfirm += 1;
      let id1 = s.fighters[0].id;
      let id2 = s.fighters[1].id;
      let stIdx = s.stageIdx;
      let c1 = s.p1Cursor;
      let c2 = s.p2Cursor;
      if (vsMode === "cpu" && autoTimeout && !manualRematch) {
        const [r1, r2, rSt] = pickRandomMatchup(
          frame * 41 + s.fighters[0].x,
          ALL_FIGHTER_IDS.indexOf(id1),
          ALL_FIGHTER_IDS.indexOf(id2)
        );
        c1 = r1;
        c2 = r2;
        stIdx = rSt;
        id1 = ALL_FIGHTER_IDS[r1];
        id2 = ALL_FIGHTER_IDS[r2];
      }
      const rematchMeter = vsMode === "cpu" ? 150 : 100;
      return {
        ...s,
        flow: flowMachine.step(s.flow, {
          startMatch: false,
          introDone: false,
          roundOver: false,
          nextRound: false,
          matchOver: false,
          rematch: true,
          toSelect: false,
        }),
        phaseTimer: 0,
        stageIdx: stIdx,
        p1Cursor: c1,
        p2Cursor: c2,
        roundNumber: 1,
        roundFramesLeft: ROUND_SECONDS * 60,
        wins: [0, 0],
        winnerSlot: -1,
        fighters: [makeFighter(0, id1, rematchMeter), makeFighter(1, id2, rematchMeter)],
        projectiles: [],
        sparks: [],
        dustEvents: [],
        superFreeze: null,
        humanActive,
        lang,
        vsMode,
        trainingDummyMode,
        showHitboxes,
        prevKeys: [...rawKeys],
        prevPointerDown: ptrDown,
        sfx,
      };
    }
    return {
      ...s,
      phaseTimer: timer,
      humanActive,
      lang,
      vsMode,
      trainingDummyMode,
      showHitboxes,
      prevKeys: [...rawKeys],
      prevPointerDown: ptrDown,
      sfx,
    };
  }

  // ============================================================================
  // PHASE 3: ACTIVE 60FPS 1V1 COMBAT
  // ============================================================================
  const pads: [PlayerPad, PlayerPad] = [
    vsMode !== "cpu" && humanActive
      ? readHumanPad(0, vsMode, rawKeys, edges)
      : computeAiPad(s.fighters[0], s.fighters[1], s.projectiles, frame, vsMode === "cpu" ? 70 : 72),
    vsMode === "2p" && humanActive
      ? readHumanPad(1, vsMode, rawKeys, edges)
      : vsMode === "training" && trainingDummyMode === "stand"
      ? { left: false, right: false, up: false, down: false, guard: false, jEdge: false, kEdge: false, lEdge: false, uEdge: false, iEdge: false, oEdge: false }
      : vsMode === "training" && trainingDummyMode === "guard"
      ? {
          left: s.fighters[1].facing === 1,
          right: s.fighters[1].facing === -1,
          up: false,
          down: false,
          guard: true,
          jEdge: false,
          kEdge: false,
          lEdge: false,
          uEdge: false,
          iEdge: false,
          oEdge: false,
        }
      : computeAiPad(s.fighters[1], s.fighters[0], s.projectiles, frame + 19, vsMode === "cpu" ? 68 : 52),
  ];

  // Record buffered inputs even during Super Freeze or Hitstop so ZERO player presses are dropped!
  const sampleBuffers = (inFighters: [FighterRuntime, FighterRuntime]): [FighterRuntime, FighterRuntime] =>
    inFighters.map((fr, sl) => {
      const cap = captureBufferFromPad(pads[sl], fr.facing);
      return {
        ...fr,
        hitShudder: Math.max(0, fr.hitShudder - 1),
        inputBuffer: cap ?? (fr.inputBuffer && fr.inputBuffer.ttl > 1 ? { ...fr.inputBuffer, ttl: fr.inputBuffer.ttl - 1 } : fr.inputBuffer),
      };
    }) as [FighterRuntime, FighterRuntime];

  // Super Cut-In Freeze pause!
  if (s.superFreeze && s.superFreeze.framesLeft > 1) {
    return {
      ...s,
      superFreeze: { ...s.superFreeze, framesLeft: s.superFreeze.framesLeft - 1 },
      fighters: sampleBuffers(s.fighters),
      humanActive,
      lang,
      vsMode,
      trainingDummyMode,
      showHitboxes,
      prevKeys: [...rawKeys],
      prevPointerDown: ptrDown,
      sfx,
    };
  }

  // Hitstop freeze frames with juicy hit-shudder & captured input buffer!
  if (s.hitstop > 0) {
    return {
      ...s,
      superFreeze: null,
      hitstop: s.hitstop - 1,
      screenShake: Math.max(0, s.screenShake - 1),
      sparks: s.sparks.map((sp) => ({ ...sp, frame: sp.frame + 1 })).filter((sp) => sp.frame < sp.maxFrames),
      dustEvents: s.dustEvents.map((d) => ({ ...d, frame: d.frame + 1 })).filter((d) => d.frame < d.maxFrames),
      fighters: sampleBuffers(s.fighters),
      humanActive,
      lang,
      vsMode,
      trainingDummyMode,
      showHitboxes,
      prevKeys: [...rawKeys],
      prevPointerDown: ptrDown,
      sfx,
    };
  }

  let nextUid = s.nextUid;
  let newProjectiles: ProjectileEntity[] = [];
  let newSparks: HitSpark[] = s.sparks
    .map((sp) => ({ ...sp, frame: sp.frame + 1 }))
    .filter((sp) => sp.frame < sp.maxFrames);
  let newDust: DustEvent[] = s.dustEvents
    .map((d) => ({ ...d, frame: d.frame + 1 }))
    .filter((d) => d.frame < d.maxFrames);
  let superFreeze: SuperFreezeInfo | null = null;
  let hitstop = 0;
  let screenShake = Math.max(0, s.screenShake - 1);
  let wallResetFlash = Math.max(0, s.wallResetFlash - 1);

  // Clone fighters cleanly
  const fs: [FighterRuntime, FighterRuntime] = [
    {
      ...s.fighters[0],
      afterimages: s.fighters[0].afterimages.map((a) => ({ ...a, ttl: a.ttl - 1 })).filter((a) => a.ttl > 0),
      worktree: s.fighters[0].worktree ? { ...s.fighters[0].worktree } : null,
      guardrailCrush: s.fighters[0].guardrailCrush ? { ...s.fighters[0].guardrailCrush } : null,
    },
    {
      ...s.fighters[1],
      afterimages: s.fighters[1].afterimages.map((a) => ({ ...a, ttl: a.ttl - 1 })).filter((a) => a.ttl > 0),
      worktree: s.fighters[1].worktree ? { ...s.fighters[1].worktree } : null,
      guardrailCrush: s.fighters[1].guardrailCrush ? { ...s.fighters[1].guardrailCrush } : null,
    },
  ];
  if (modeSwitched && vsMode === "training") {
    fs[0].meter = MAX_METER;
    fs[1].meter = MAX_METER;
  }

  // Step 1: Individual fighter input, 6f input buffer, movement, state timers, and attack startup
  for (const slot of [0, 1] as const) {
    const f = fs[slot];
    const opp = fs[slot === 0 ? 1 : 0];
    const spec = FIGHTERS[f.id];
    const pad = pads[slot];
    const st = fighterMachine.state(f);

    if (f.trailHp > f.hp) {
      if (st !== "hitstun") {
        f.trailHp = Math.max(f.hp, f.trailHp - 6.5);
      } else if (f.hitShudder === 0 && f.trailHp - f.hp > 140) {
        f.trailHp = Math.max(f.hp, f.trailHp - 2.2);
      }
    }
    if (f.calloutTimer > 0) f.calloutTimer -= 1;
    if (f.invulnTimer > 0) f.invulnTimer -= 1;
    if (f.wakeupInvuln > 0) f.wakeupInvuln -= 1;
    if (f.hitShudder > 0) f.hitShudder -= 1;
    if (f.comboHitPop > 0) f.comboHitPop -= 1;
    if (f.landingLag > 0) f.landingLag -= 1;
    if (f.traitLockTimer > 0) f.traitLockTimer -= 1;
    if (f.resetPulseTimer > 0) f.resetPulseTimer -= 1;
    if (f.botAppSwarmTimer > 0) f.botAppSwarmTimer -= 1;
    if (f.silenceTimer > 0) f.silenceTimer -= 1;
    if (f.staffBannerTimer > 0) f.staffBannerTimer -= 1;
    if (f.spaciumBeamTimer > 0) f.spaciumBeamTimer -= 1;
    if (f.asl4DomainTimer > 0) f.asl4DomainTimer -= 1;
    if (f.banNoticeTimer > 0) f.banNoticeTimer -= 1;
    if (f.politeRefusalTimer > 0) f.politeRefusalTimer -= 1;
    if (f.shadowStepTimer > 0) f.shadowStepTimer -= 1;
    if (f.strikeBanTimer > 0) f.strikeBanTimer -= 1;
    if (f.serverBusyTimer > 0) f.serverBusyTimer -= 1;
    if (f.wufengTsunamiTimer > 0) f.wufengTsunamiTimer -= 1;
    if (f.cudaMoatTimer > 0) f.cudaMoatTimer -= 1;
    if (f.kitchenOvenTimer > 0) f.kitchenOvenTimer -= 1;
    if (f.waferShieldTimer > 0) f.waferShieldTimer -= 1;
    if (f.diamondFlashTimer > 0) f.diamondFlashTimer -= 1;
    if (f.mi300xBannerTimer > 0) f.mi300xBannerTimer -= 1;
    if (f.xTweetTimer > 0) f.xTweetTimer -= 1;
    if (f.cybertruckBannerTimer > 0) f.cybertruckBannerTimer -= 1;
    if (f.mechazillaTimer > 0) f.mechazillaTimer -= 1;
    if (f.raybanFlashTimer > 0) f.raybanFlashTimer -= 1;
    if (f.octagonCageTimer > 0) f.octagonCageTimer -= 1;
    if (f.dragonBeamTimer > 0) f.dragonBeamTimer -= 1;
    if (f.lazySighTimer > 0) f.lazySighTimer -= 1;
    if (f.redCardTimer > 0) f.redCardTimer -= 1;
    if (f.zuckChainTimer > 0) {
      f.zuckChainTimer -= 1;
      f.shield = Math.min(MAX_SHIELD, f.shield + 0.12);
    }
    if (f.dragonCotTimer > 0) {
      f.dragonCotTimer -= 1;
      f.shield = Math.min(MAX_SHIELD, f.shield + 0.14);
    }
    if (f.claudeSanctuaryTimer > 0) {
      f.claudeSanctuaryTimer -= 1;
      f.shield = Math.min(MAX_SHIELD, f.shield + 0.14);
    }
    if (f.geminiSearchTimer > 0) f.geminiSearchTimer -= 1;
    if (f.grokSmirkTimer > 0) f.grokSmirkTimer -= 1;
    if (f.grokCycloneTimer > 0) f.grokCycloneTimer -= 1;
    if (f.dafeiyuRiceTimer > 0) f.dafeiyuRiceTimer -= 1;
    if (f.dafeiyuChompTimer > 0) f.dafeiyuChompTimer -= 1;
    if (f.doubaoDroolTimer > 0) f.doubaoDroolTimer -= 1;
    if (f.qwenScreenTimer > 0) f.qwenScreenTimer -= 1;
    if (f.kimiBookmarkTimer > 0) f.kimiBookmarkTimer -= 1;
    if (f.kimiSymphonyTimer > 0) f.kimiSymphonyTimer -= 1;
    if (f.healCooldown > 0) f.healCooldown -= 1;
    if (f.geminiUltraTimer > 0) {
      f.geminiUltraTimer -= 1;
      f.shield = Math.min(MAX_SHIELD, f.shield + 0.12);
    }
    if (f.grokSpicyTimer > 0) {
      f.grokSpicyTimer -= 1;
      f.shield = Math.min(MAX_SHIELD, f.shield + 0.1);
    }
    if (f.dafeiyuThinkTimer > 0) {
      f.dafeiyuThinkTimer -= 1;
      f.shield = Math.min(MAX_SHIELD, f.shield + 0.14);
    }
    if (f.doubaoVoiceTimer > 0) {
      f.doubaoVoiceTimer -= 1;
      f.shield = Math.min(MAX_SHIELD, f.shield + 0.18);
    }
    if (f.qwenMaxTimer > 0) {
      f.qwenMaxTimer -= 1;
      f.shield = Math.min(MAX_SHIELD, f.shield + 0.14);
    }
    if (f.kimiMoonTimer > 0) {
      f.kimiMoonTimer -= 1;
      f.shield = Math.min(MAX_SHIELD, f.shield + 0.14);
    }
    if (f.amdYesTimer > 0) {
      f.amdYesTimer -= 1;
      f.shield = Math.min(MAX_SHIELD, f.shield + 0.14);
      if ((Math.abs(f.vx) > 2.2 || st === "attack") && frame % 4 === 0) {
        f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, ttl: 8, tint: "#FF4E60" });
      }
    }
    if (f.xHardcoreTimer > 0) {
      f.xHardcoreTimer -= 1;
      f.shield = Math.min(MAX_SHIELD, f.shield + 0.1);
    }
    if (f.ultramanTimer > 0) {
      f.ultramanTimer -= 1;
      f.shield = Math.min(MAX_SHIELD, f.shield + 0.12);
    }
    if (f.wufengTimer > 0) {
      f.wufengTimer -= 1;
      f.shield = Math.min(MAX_SHIELD, f.shield + 0.14);
    }
    if (f.awakenedTimer > 0) {
      f.awakenedTimer -= 1;
      f.shield = Math.min(MAX_SHIELD, f.shield + 0.12);
    }

    if ((f.id === "H04" || f.id === "H04D") && f.guardrailCrush) {
      f.guardrailCrush.timer -= 1;
      if (f.guardrailCrush.timer <= 0) {
        f.guardrailCrush = null;
      }
    }

    // H01 Tibo QUOTA regen & Worktree async follow-up slash tick
    if (f.id === "H01") {
      if (f.traitLockTimer === 0 && f.traitValue < 300) {
        f.traitValue = Math.min(300, f.traitValue + 0.48);
      }
      if (f.worktree) {
        f.worktree.ttl -= 1;
        if (f.worktree.slashTimer > 0) {
          f.worktree.slashTimer -= 1;
          if (f.worktree.slashTimer === 6) {
            const wtDir: 1 | -1 = opp.x >= f.worktree.x ? 1 : -1;
            newProjectiles.push({
              uid: nextUid++,
              owner: slot,
              kind: "slash",
              x: f.worktree.x + wtDir * 20,
              y: f.worktree.y + 50,
              vx: wtDir * 6.8,
              vy: 0,
              damage: 34,
              shieldDmg: 10,
              color: "#52FFD8",
              radius: 13,
              pierce: false,
              ttl: 82,
              hitsLeft: 1,
              hitCooldown: 0,
              isSuper: false,
            });
            sfx.special += 1;
          }
        }
        if (f.worktree.ttl <= 0) {
          f.worktree = null;
        }
      }
    }

    // Update 6-frame Input Buffer!
    const newlyCaptured = captureBufferFromPad(pad, f.facing);
    if (newlyCaptured) {
      f.inputBuffer = newlyCaptured;
    } else if (f.inputBuffer) {
      f.inputBuffer = f.inputBuffer.ttl > 1 ? { ...f.inputBuffer, ttl: f.inputBuffer.ttl - 1 } : null;
    }

    if (st === "idle" || st === "walk" || st === "crouch") {
      f.shield = Math.min(MAX_SHIELD, f.shield + 0.22);
      f.meter = Math.min(MAX_METER, f.meter + (pad.left || pad.right ? 0.14 : 0.04));
      f.facing = opp.x >= f.x ? 1 : -1;
    }

    const holdingBack = (f.facing === 1 && pad.left) || (f.facing === -1 && pad.right);
    const holdingForward = (f.facing === 1 && pad.right) || (f.facing === -1 && pad.left);
    const holdingGuard = pad.guard || holdingBack;
    f.blockHoldFrames = holdingGuard ? f.blockHoldFrames + 1 : 0;

    const oppState = fighterMachine.state(opp);
    const enemyThreat =
      (oppState === "attack" && Math.abs(opp.x - f.x) < 175) ||
      s.projectiles.some(
        (p) => p.owner !== slot && Math.abs(p.x - f.x) < 185 && (p.vx === 0 || (f.x - p.x) * p.vx > 0)
      );
    const guardActiveStance =
      f.y === 0 &&
      (st === "idle" || st === "walk" || st === "crouch") &&
      (pad.guard || (holdingBack && enemyThreat));
    if (guardActiveStance || st === "block") {
      f.guardVisual = pad.down ? 2 : 1;
      f.landingLag = 0;
    } else {
      f.guardVisual = 0;
    }

    let dashNow = false;
    let attackNow = false;
    let jumpNow = false;
    let knockdownNow = false;
    let doneTimer = false;

    // Resolve buffered OR live edge triggers cleanly!
    const buf = f.inputBuffer;
    const wantL = pad.lEdge || buf?.action === "l";
    const wantI = pad.iEdge || buf?.action === "i";
    const wantO = pad.oEdge || buf?.action === "o";
    const wantU = pad.uEdge || buf?.action === "u";
    const wantJ = pad.jEdge || buf?.action === "j";
    const wantK = pad.kEdge || buf?.action === "k";
    const wantDown = pad.down || buf?.dir === "d";
    const wantUp = pad.up || buf?.dir === "u";
    const wantForward = holdingForward || buf?.dir === "f";

    // Context Clear Burst (spending >=45% shield while in hitstun!)
    if (st === "hitstun" && wantO && f.shield >= 45) {
      f.shield = Math.max(0, f.shield - 45);
      f.stunTimer = 12;
      f.invulnTimer = 22;
      f.knockedAir = false;
      f.vx = -f.facing * 5.5;
      f.lastCallout = "CONTEXT CLEAR!";
      f.calloutTimer = 42;
      f.inputBuffer = null;
      dashNow = true;
      sfx.parry += 1;
      screenShake = 8;
      opp.vx = f.facing * 8.5;
      newSparks.push({ uid: nextUid++, x: f.x, y: f.y + 56, color: "#56E8FF", kind: "burst", frame: 0, maxFrames: 18 });
    }

    const canAct = st === "idle" || st === "walk" || st === "crouch" || st === "jump";
    const canHitCancel =
      st === "attack" && f.moveHasHit && f.attackKind !== "super1" && f.attackKind !== "super3";
    const canDashCancelHype =
      f.id === "H03" && st === "attack" && f.attackKind === "specD" && f.attackFrame >= 6;

    // BVN Flash-Step (`[L]`): fast invulnerable phase-through dash or hit-cancel!
    const dashCost = Math.round(18 * spec.meterCostMult);
    if ((canAct || canHitCancel || canDashCancelHype) && wantL && f.shield >= dashCost) {
      f.shield = Math.max(0, f.shield - dashCost);
      const dir = pad.left ? -1 : pad.right ? 1 : f.facing;
      f.vx = dir * (spec.dashSpeed * 1.45);
      f.vy = f.y > 0 ? 0.5 : 0;
      f.stunTimer = 10;
      f.invulnTimer = 14;
      f.landingLag = 0;
      f.guardVisual = 0;
      f.attackKind = null;
      f.multiHitMask = 0;
      f.counterActive = false;
      f.mergeStrike = false;
      f.inputBuffer = null;
      f.afterimages.push(
        { x: f.x, y: f.y, facing: f.facing, ttl: 10, tint: spec.accent },
        { x: f.x + dir * 10, y: f.y, facing: f.facing, ttl: 7, tint: spec.accent }
      );
      if (f.y === 0) {
        newDust.push({ uid: nextUid++, x: f.x, y: 0, big: false, frame: 0, maxFrames: 14 });
      }
      if (canHitCancel || canDashCancelHype) {
        f.lastCallout = "FLASH CANCEL!";
        f.calloutTimer = 30;
      }
      dashNow = true;
      sfx.dash += 1;
    }

    const startMove = (kind: AttackKind) => {
      const md = MOVE_DATA[kind];
      f.attackKind = kind;
      f.attackFrame = 0;
      f.attackTotal = md.total;
      f.moveHasHit = false;
      f.multiHitMask = 0;
      f.comboQueueNext = false;
      f.counterActive = kind === "specD" && spec.downKind === "counter" && !(f.id === "H05" && f.wufengTimer > 0);
      f.mergeStrike = false;
      f.armorHits =
        kind === "crush" ||
        (kind === "specF" && (spec.rushArmor || (f.id === "H05" && f.wufengTimer > 0))) ||
        (kind === "specD" && ((f.id === "H05" && f.wufengTimer > 0) || f.id === "H06" || f.id === "H08"))
          ? f.id === "H06" && kind === "specD"
            ? 2
            : 1
          : 0;
      f.inputBuffer = null;
      f.landingLag = 0;
      f.guardVisual = 0;
      attackNow = true;

      if (kind === "super1" || kind === "super3") {
        const isUlt = kind === "super3";
        const moveTitle =
          f.id === "H05" && isUlt
            ? f.wufengTimer > 0
              ? "武峰奥义 · $5.5M 手撕硅谷天幕"
              : "滑动变阻器拉满 · 觉醒！梁武峰！"
            : isUlt
            ? spec.moveNames.super3
            : spec.moveNames.super1;
        superFreeze = {
          slot,
          fighterId: f.id,
          moveTitle,
          quote:
            f.id === "H05" && isUlt && f.wufengTimer > 0
              ? "COMPUTE MONOPOLY BROKEN!! 🤫"
              : spec.superQuote,
          isUltimate: isUlt,
          framesLeft: isUlt ? 34 : 26,
        };
        f.invulnTimer = isUlt ? 42 : 28;
        if (f.id === "H01") f.vx = isUlt ? f.facing * 1.6 : f.facing * 5.0;
        else if (f.id === "H02") f.vx = f.facing * 2.8;
        else if (f.id === "H03") {
          f.vx = isUlt ? 0 : -f.facing * 4.5;
          if (!isUlt) {
            f.staffBannerTimer = 46;
            f.traitValue = Math.min(300, f.traitValue + 200);
            f.lastCallout = "95% STAFF SIGNED!";
            f.calloutTimer = 42;
          }
        } else if (f.id === "H04" || f.id === "H04D") {
          f.vx = 0;
          f.banTargetX = clampStageX(opp.x);
        } else if (f.id === "H05") {
          f.vx = 0;
          f.banTargetX = clampStageX(f.x + f.facing * 72);
          if (isUlt && f.wufengTimer > 0) {
            f.wufengTsunamiTimer = 46;
          }
        } else if (f.id === "H06") {
          f.vx = 0;
          if (!isUlt) {
            f.kitchenOvenTimer = 44;
            f.traitValue = Math.min(300, f.traitValue + 80);
            f.lastCallout = "FRESH FROM MY OVEN!";
            f.calloutTimer = 38;
          } else {
            f.cudaMoatTimer = 420;
            f.traitValue = 300;
            f.lastCallout = "CUDA MOAT LOCKED!";
            f.calloutTimer = 42;
          }
        } else if (f.id === "H07") {
          f.vx = 0;
          f.banTargetX = clampStageX(opp.x);
          if (!isUlt) {
            f.mi300xBannerTimer = 44;
            f.traitValue = Math.min(300, f.traitValue + 100);
            f.lastCallout = "INSTINCT MI300X!";
            f.calloutTimer = 40;
          } else {
            f.amdYesTimer = 420;
            f.traitValue = 300;
            if (f.hp < f.maxHp * 0.45) {
              f.hp = Math.min(f.maxHp, f.hp + 35);
              f.lastCallout = "AMD YES!! COMEBACK!";
            } else {
              f.lastCallout = "AMD YES!! OVERCLOCK!";
            }
            f.calloutTimer = 46;
          }
        } else if (f.id === "H08") {
          f.vx = 0;
          f.banTargetX = clampStageX(opp.x);
          if (!isUlt) {
            f.cybertruckBannerTimer = 44;
            f.traitValue = Math.min(300, f.traitValue + 80);
            f.lastCallout = "FSD CYBERTRUCK!!";
            f.calloutTimer = 40;
          } else {
            f.mechazillaTimer = 52;
            f.xHardcoreTimer = 360;
            f.traitValue = 300;
            f.lastCallout = "MECHAZILLA CATCH!!";
            f.calloutTimer = 46;
          }
        } else if (f.id === "H09") {
          f.banTargetX = clampStageX(opp.x);
          if (!isUlt) {
            f.vx = f.facing * 6.5;
            f.octagonCageTimer = 44;
            f.traitValue = Math.min(300, f.traitValue + 80);
            f.lastCallout = "OCTAGON LOCKED!!";
            f.calloutTimer = 42;
          } else {
            f.vx = 0;
            f.zuckChainTimer = 420;
            f.traitValue = 300;
            f.lastCallout = "LLAMA STAMPEDE!!";
            f.calloutTimer = 46;
          }
        } else if (f.id === "M01") {
          f.vx = 0;
          if (!isUlt) {
            f.dragonBeamTimer = 34;
            f.traitValue = Math.min(300, f.traitValue + 80);
            f.lastCallout = "PURE DRAGON BREATH!";
            f.calloutTimer = 42;
          } else {
            f.dragonCotTimer = 420;
            f.traitValue = 300;
            f.lastCallout = "o3 DEEP REASONING!!";
            f.calloutTimer = 46;
          }
        } else if (f.id === "M02") {
          f.vx = 0;
          f.banTargetX = clampStageX(opp.x);
          if (!isUlt) {
            f.traitValue = Math.min(300, f.traitValue + 80);
            f.lastCallout = "CLAUDE CODE REFACTOR!";
            f.calloutTimer = 42;
          } else {
            f.claudeSanctuaryTimer = 420;
            f.traitValue = 300;
            f.lastCallout = "OPUS 200K SANCTUARY!!";
            f.calloutTimer = 46;
          }
        } else if (f.id === "M03") {
          f.banTargetX = clampStageX(opp.x);
          f.vx = isUlt ? f.facing * 4.5 : 0;
          if (!isUlt) {
            f.traitValue = Math.min(300, f.traitValue + 80);
            f.lastCallout = "2M METEOR SHOWER!";
            f.calloutTimer = 42;
          } else {
            f.geminiUltraTimer = 420;
            f.traitValue = 300;
            f.lastCallout = "ULTRA TWIN CATS!!";
            f.calloutTimer = 46;
          }
        } else if (f.id === "M04") {
          f.vx = isUlt ? 0 : f.facing * 3.8;
          f.banTargetX = clampStageX(opp.x);
          if (!isUlt) {
            f.grokCycloneTimer = 42;
            f.traitValue = Math.min(300, f.traitValue + 80);
            f.lastCallout = "SPICY AXE CYCLONE!";
            f.calloutTimer = 42;
          } else {
            f.grokSpicyTimer = 420;
            f.traitValue = 300;
            f.lastCallout = "BLOOD MOON VAMPIRE!!";
            f.calloutTimer = 46;
          }
        } else if (f.id === "M05") {
          f.vx = isUlt ? 0 : f.facing * 5.0;
          if (!isUlt) {
            f.dafeiyuChompTimer = 44;
            f.traitValue = Math.min(300, f.traitValue + 80);
            f.lastCallout = "WHALE CHOMP BITE!!";
            f.calloutTimer = 42;
          } else {
            f.dafeiyuThinkTimer = 420;
            f.traitValue = 300;
            f.lastCallout = "R1 <think> TSUNAMI!!";
            f.calloutTimer = 46;
          }
        } else if (f.id === "M06") {
          f.vx = isUlt ? f.facing * 4.2 : 0;
          if (!isUlt) {
            f.traitValue = Math.min(300, f.traitValue + 80);
            f.lastCallout = "VOICE BUBBLE STORM!";
            f.calloutTimer = 42;
          } else {
            f.doubaoVoiceTimer = 420;
            f.traitValue = 300;
            f.lastCallout = "RED SCARF RESONANCE!!";
            f.calloutTimer = 46;
          }
        } else if (f.id === "M07") {
          f.vx = 0;
          f.banTargetX = clampStageX(opp.x);
          if (!isUlt) {
            f.traitValue = Math.min(300, f.traitValue + 80);
            f.lastCallout = "THOUSAND FAN PETALS!";
            f.calloutTimer = 42;
          } else {
            f.qwenMaxTimer = 420;
            f.traitValue = 300;
            f.lastCallout = "QWEN-MAX 72B DOME!!";
            f.calloutTimer = 46;
          }
        } else if (f.id === "M08") {
          f.vx = 0;
          if (!isUlt) {
            f.kimiSymphonyTimer = 36;
            f.traitValue = Math.min(300, f.traitValue + 80);
            f.lastCallout = "PRISM SYMPHONY BEAM!";
            f.calloutTimer = 42;
          } else {
            f.kimiMoonTimer = 420;
            f.traitValue = 300;
            f.lastCallout = "K2 FULL MOON FINALE!!";
            f.calloutTimer = 46;
          }
        }
        if (isUlt) {
          if (!f.id.startsWith("M0") && f.id !== "H03" && f.id !== "H05" && f.id !== "H06" && f.id !== "H07" && f.id !== "H08" && f.id !== "H09") {
            f.awakenedTimer = 600;
          }
          f.hp = Math.min(f.maxHp, f.hp + 75);
        }
        sfx.superFlash += 1;
      } else if (kind === "airSpec") {
        if (f.id === "H01") {
          f.vx = f.facing * 6.4;
          f.vy = -6.8;
        } else if (f.id === "H05") {
          const isWufeng = f.wufengTimer > 0;
          f.vx = f.facing * (isWufeng ? 4.8 : 5.8);
          f.vy = isWufeng ? -8.2 : -6.5;
        } else if (f.id === "M01" || f.id === "M03" || f.id === "M08") {
          f.vy = 2.6;
          f.vx *= 0.45;
        } else {
          f.vy = Math.max(f.vy, 2.0);
          f.vx *= 0.65;
        }
        sfx.special += 1;
      } else if (kind === "crush") {
        f.vx = f.facing * 4.0;
        f.lastCallout = "OVERCLOCK!";
        f.calloutTimer = 26;
        sfx.crush += 1;
      } else if (kind === "specF") {
        if (f.id === "H03" && f.ultramanTimer > 0) {
          f.vx = f.facing * 9.2;
          f.vy = 2.8;
          f.y = Math.max(2, f.y);
          f.lastCallout = "ULTRA KICK!";
          f.calloutTimer = 26;
        } else if (f.id === "H04" || f.id === "H04D") {
          f.vx = f.facing * 1.2;
        } else if (f.id === "H05") {
          f.vx = f.facing * (f.wufengTimer > 0 ? 9.6 : 9.0);
          if (f.wufengTimer > 0) {
            f.lastCallout = "WUFENG BENGSHAN!";
            f.calloutTimer = 26;
          }
        } else if (f.id === "H06") {
          f.vx = f.facing * 8.4;
          f.lastCallout = "NVLINK TACKLE!";
          f.calloutTimer = 26;
        } else if (f.id === "H07") {
          f.vx = f.facing * 9.0;
          f.afterimages.push(
            { x: f.x, y: f.y, facing: f.facing, ttl: 10, tint: "#FF4E60" },
            { x: f.x - f.facing * 10, y: f.y, facing: f.facing, ttl: 8, tint: "#FACC15" }
          );
          f.lastCallout = "3D V-CACHE BLITZ!";
          f.calloutTimer = 26;
        } else if (f.id === "H08") {
          f.vx = f.facing * 8.6;
          f.lastCallout = "DOGE CHAINSAW!!";
          f.calloutTimer = 28;
        } else if (f.id === "H09") {
          f.vx = f.facing * 8.8;
          f.lastCallout = "BJJ SHOOT!";
          f.calloutTimer = 26;
        } else if (f.id === "M01") {
          f.vx = f.facing * 8.6;
          f.lastCallout = "DRAGON TAIL SWEEP!";
          f.calloutTimer = 26;
        } else if (f.id === "M02") {
          f.vx = f.facing * 8.8;
          f.afterimages.push(
            { x: f.x, y: f.y, facing: f.facing, ttl: 10, tint: "#F97316" },
            { x: f.x - f.facing * 10, y: f.y, facing: f.facing, ttl: 8, tint: "#FACC15" }
          );
          f.lastCallout = "CLAUDE CODE!";
          f.calloutTimer = 26;
        } else if (f.id === "M03") {
          f.vx = f.facing * 9.8;
          f.invulnTimer = Math.max(f.invulnTimer, 9);
          f.afterimages.push(
            { x: f.x, y: f.y, facing: f.facing, ttl: 10, tint: "#809EFF" },
            { x: f.x - f.facing * 10, y: f.y, facing: f.facing, ttl: 7, tint: "#C4B5FD" }
          );
          f.lastCallout = "FLASH CAT BLITZ!";
          f.calloutTimer = 26;
        } else if (f.id === "M04") {
          f.vx = f.facing * 8.0;
          f.lastCallout = "SPICY AXE RUSH!";
          f.calloutTimer = 26;
        } else if (f.id === "M05") {
          f.vx = f.facing * 8.5;
          f.lastCallout = "WHALE CHOMP!";
          f.calloutTimer = 26;
        } else if (f.id === "M06") {
          f.vx = f.facing * 8.4;
          f.lastCallout = "RED SCARF LASSO!";
          f.calloutTimer = 26;
        } else if (f.id === "M07") {
          f.vx = f.facing * 8.8;
          f.lastCallout = "72B FAN THRUST!";
          f.calloutTimer = 26;
        } else if (f.id === "M08") {
          f.vx = f.facing * 9.2;
          f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, ttl: 10, tint: "#84E0FF" });
          f.lastCallout = "MOONLIGHT FLUTE SLASH!";
          f.calloutTimer = 26;
        } else {
          f.vx = f.facing * (spec.dashSpeed * 0.92);
        }
        newDust.push({ uid: nextUid++, x: f.x, y: 0, big: false, frame: 0, maxFrames: 14 });
        sfx.special += 1;
      } else if (kind === "specN" || kind === "specD") {
        if (f.id === "H06" && kind === "specD") {
          f.waferShieldTimer = 24;
        }
        sfx.special += 1;
      } else {
        if (kind === "jab1") f.vx = f.facing * 2.0;
        else if (kind === "jab2" || kind === "jab3") f.vx = f.facing * 2.4;
        if (kind === "sweep" && f.y === 0) {
          newDust.push({ uid: nextUid++, x: f.x, y: 0, big: false, frame: 0, maxFrames: 16 });
        }
        sfx.whiff += 1;
      }
    };

    // Queue J-J-J chain during current jab (with 6f buffer support!)
    if (st === "attack" && wantJ && (f.attackKind === "jab1" || f.attackKind === "jab2")) {
      f.comboQueueNext = true;
      f.inputBuffer = null;
    }

    // H01 Tibo Hot-Reload Cancel: hitting [U] after specF lands drops a Worktree shadow & cancels recovery!
    if (
      !dashNow &&
      f.id === "H01" &&
      st === "attack" &&
      f.attackKind === "specF" &&
      f.moveHasHit &&
      wantU &&
      f.traitValue >= 100 &&
      f.traitLockTimer === 0 &&
      f.silenceTimer === 0
    ) {
      f.traitValue -= 100;
      if (f.traitValue <= 0) {
        f.traitValue = 0;
        f.traitLockTimer = 72;
      }
      f.worktree = { x: clampStageX(f.x), y: 0, facing: f.facing, ttl: 300, slashTimer: 0 };
      f.afterimages.push(
        { x: f.x, y: f.y, facing: f.facing, ttl: 10, tint: "#36F2D1" },
        { x: f.x - f.facing * 8, y: f.y, facing: f.facing, ttl: 7, tint: "#52FFD8" }
      );
      f.attackKind = null;
      f.multiHitMask = 0;
      f.counterActive = false;
      f.armorHits = 0;
      f.mergeStrike = false;
      f.inputBuffer = null;
      f.lastCallout = "HOT-RELOAD!";
      f.calloutTimer = 30;
      doneTimer = true;
      sfx.special += 1;
    } else if (!dashNow && (canAct || canHitCancel)) {
      const super1Cost = Math.round(100 * spec.meterCostMult);
      if (wantI && wantDown && f.meter >= 300 && f.y === 0) {
        f.meter -= 300;
        startMove("super3");
      } else if (wantI && f.meter >= super1Cost && f.y === 0) {
        f.meter -= super1Cost;
        startMove("super1");
      } else if (canAct && wantO && f.y === 0) {
        startMove("crush");
      } else if (wantU && f.silenceTimer > 0) {
        f.inputBuffer = null;
        f.lastCallout = "BANNED [U]!";
        f.calloutTimer = 24;
        sfx.block += 1;
      } else if (wantU && f.y > 0) {
        startMove("airSpec");
      } else if (wantU && f.y === 0) {
        if (wantForward || pad.left || pad.right) startMove("specF");
        else if (wantDown) startMove("specD");
        else startMove("specN");
      } else if (canAct && wantJ) {
        if (f.y > 0) startMove("airKick");
        else if (wantUp) {
          f.vy = 6.2;
          startMove("antiAir");
        } else if (wantDown) startMove("sweep");
        else startMove("jab1");
      }
    }

    // Jump / Double Jump (`[K]` / `Space`)
    if (!dashNow && !attackNow && (canAct || st === "jump") && wantK && f.jumpsUsed < 2) {
      f.vy = spec.jumpVy * (f.jumpsUsed === 0 ? 1.0 : 0.88);
      f.vx = (pad.right ? 1 : pad.left ? -1 : 0) * (spec.walkSpeed * 1.15);
      f.jumpsUsed += 1;
      f.inputBuffer = null;
      f.landingLag = 0;
      f.guardVisual = 0;
      if (f.y === 0) {
        newDust.push({ uid: nextUid++, x: f.x, y: 0, big: false, frame: 0, maxFrames: 16 });
      }
      jumpNow = true;
      sfx.whiff += 1;
    }

    // Horizontal movement by state (preserve Frame-1 burst velocities from Dash / Jump / Attack / Burst!)
    const walkInput = (pad.left || pad.right) && !pad.down && !guardActiveStance;
    const speedMult =
      (f.id === "H05" && f.wufengTimer > 0
        ? 1.12
        : f.id === "H07" && f.amdYesTimer > 0
        ? 1.15
        : f.id === "H08" && f.xHardcoreTimer > 0
        ? 1.12
        : f.id === "H09" && f.zuckChainTimer > 0
        ? 1.12
        : f.id === "M01" && f.dragonCotTimer > 0
        ? 1.10
        : f.id === "M02" && f.claudeSanctuaryTimer > 0
        ? 1.12
        : f.id === "M03" && f.geminiUltraTimer > 0
        ? 1.16
        : f.id === "M04" && f.grokSpicyTimer > 0
        ? 1.10
        : f.id === "M05" && f.dafeiyuThinkTimer > 0
        ? 1.12
        : f.id === "M06" && f.doubaoVoiceTimer > 0
        ? 1.14
        : f.id === "M07" && f.qwenMaxTimer > 0
        ? 1.12
        : f.id === "M08" && f.kimiMoonTimer > 0
        ? 1.14
        : 1.0) * (opp.cudaMoatTimer > 0 && f.y === 0 ? 0.65 : 1.0);
    if (!dashNow && !attackNow && !jumpNow) {
      if (st === "idle" || st === "walk") {
        f.vx = !walkInput ? 0 : pad.right ? spec.walkSpeed * speedMult : -spec.walkSpeed * speedMult;
      } else if (st === "crouch") {
        f.vx = 0;
      } else if (st === "dash") {
        f.vx *= 0.92;
        if (f.stunTimer % 2 === 0) {
          f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, ttl: 10, tint: spec.accent });
        }
      } else if (st === "attack" && (f.attackKind === "super1" || f.attackKind === "super3")) {
        if (f.id === "H01" && f.attackKind === "super1" && f.attackFrame < 24) f.vx = f.facing * 4.4;
        else if (f.id === "H01" && f.attackKind === "super3") f.vx *= f.attackFrame < 6 ? 0.8 : 0.45;
        else if (f.id === "H02" && f.attackFrame < 16) f.vx = f.facing * 2.2;
        else if (f.id === "H03" && f.attackKind === "super1") {
          if (f.attackFrame < 7) f.vx = -f.facing * 4.5;
          else if (f.attackFrame <= 28) f.vx = f.facing * 7.6;
          else f.vx *= 0.6;
        } else if (f.id === "H09" && f.attackKind === "super1") {
          f.vx = f.attackFrame < 14 ? f.facing * 6.5 : 0;
        } else if (
          (f.id === "H03" && f.attackKind === "super3") ||
          f.id === "H04" ||
          f.id === "H04D" ||
          f.id === "H05" ||
          f.id === "H06" ||
          f.id === "H07" ||
          f.id === "H08" ||
          f.id === "H09" ||
          f.id === "M01" ||
          f.id === "M02" ||
          f.id === "M04" ||
          f.id === "M05" ||
          f.id === "M07" ||
          f.id === "M08"
        ) {
          f.vx =
            f.id === "H05" && f.attackKind === "super1" && f.wufengTimer > 0 && f.attackFrame >= 16 && f.attackFrame <= 23
              ? f.facing * 5.2
              : f.id === "M04" && f.attackKind === "super1" && f.attackFrame <= 24
              ? f.facing * 4.2
              : f.id === "M05" && f.attackKind === "super1" && f.attackFrame <= 22
              ? f.facing * 4.8
              : 0;
        } else f.vx *= 0.78;
      } else if ((f.id === "H04" || f.id === "H04D") && st === "attack" && f.attackKind === "specF") {
        f.vx = 0;
      } else if (st !== "jump" && f.attackKind !== "airSpec") {
        f.vx *= 0.78;
      }
    }

    // Advance active attack frame & execute special projectiles / multi-props
    if (st === "attack" && !attackNow && !dashNow && f.attackKind) {
      f.attackFrame += 1;
      if (f.attackKind === "specD" && f.attackFrame >= 16) {
        f.counterActive = false;
      }
      const md = MOVE_DATA[f.attackKind];

      if (
        f.comboQueueNext &&
        f.attackFrame >= md.startup + md.active &&
        (f.attackKind === "jab1" || f.attackKind === "jab2")
      ) {
        startMove(f.attackKind === "jab1" ? "jab2" : "jab3");
      } else if (f.attackKind === "airSpec" && f.id === "H02" && f.attackFrame === 6) {
        newProjectiles.push({
          uid: nextUid++,
          owner: slot,
          kind: "potato",
          x: f.x + f.facing * 22,
          y: Math.max(24, f.y + 34),
          vx: f.facing * 4.5,
          vy: -3.2,
          damage: 54,
          shieldDmg: Math.round(16 * spec.shieldBreakMult),
          color: spec.accent,
          radius: 13,
          pierce: false,
          ttl: 65,
          hitsLeft: 1,
          hitCooldown: 0,
          isSuper: false,
          bouncesLeft: 1,
        });
      } else if (f.attackKind === "airSpec" && f.id === "H03" && f.attackFrame === 6) {
        const isUltra = f.ultramanTimer > 0;
        newProjectiles.push({
          uid: nextUid++,
          owner: slot,
          kind: isUltra ? "ultra_slash" : "orb_beam",
          x: f.x + f.facing * 24,
          y: Math.max(26, f.y + 34),
          vx: f.facing * (isUltra ? 6.4 : 5.2),
          vy: -4.2,
          damage: isUltra ? 60 : 54,
          shieldDmg: Math.round(15 * spec.shieldBreakMult),
          color: isUltra ? "#36F2D1" : spec.accent,
          radius: 14,
          pierce: isUltra,
          ttl: 72,
          hitsLeft: isUltra ? 2 : 1,
          hitCooldown: 0,
          isSuper: false,
        });
      } else if (f.attackKind === "airSpec" && (f.id === "H04" || f.id === "H04D") && f.attackFrame === 6) {
        if (f.id === "H04D") {
          newProjectiles.push({
            uid: nextUid++,
            owner: slot,
            kind: "crimson_spark",
            x: f.x + f.facing * 22,
            y: Math.max(26, f.y + 34),
            vx: f.facing * 6.4,
            vy: -4.8,
            damage: 48,
            shieldDmg: Math.round(16 * spec.shieldBreakMult),
            color: "#FF2A55",
            radius: 15,
            pierce: false,
            ttl: 56,
            hitsLeft: 1,
            hitCooldown: 0,
            isSuper: false,
          });
        } else {
          newProjectiles.push({
            uid: nextUid++,
            owner: slot,
            kind: "claude_spark",
            x: f.x + f.facing * 22,
            y: Math.max(26, f.y + 34),
            vx: f.facing * 3.8,
            vy: -5.4,
            damage: 46,
            shieldDmg: Math.round(14 * spec.shieldBreakMult),
            color: "#E8825A",
            radius: 14,
            pierce: false,
            ttl: 60,
            hitsLeft: 1,
            hitCooldown: 0,
            isSuper: false,
            isGoldenGateNode: true,
          });
        }
      } else if (f.attackKind === "airSpec" && f.id === "H06" && f.attackFrame === 6) {
        for (const [vxM, vyV] of [
          [5.8, -4.6],
          [4.2, -5.5],
        ]) {
          newProjectiles.push({
            uid: nextUid++,
            owner: slot,
            kind: "gpu_chip",
            x: f.x + f.facing * 24,
            y: Math.max(28, f.y + 34),
            vx: f.facing * vxM,
            vy: vyV,
            damage: 42,
            shieldDmg: Math.round(14 * spec.shieldBreakMult),
            color: "#76B900",
            radius: 13,
            pierce: false,
            ttl: 64,
            hitsLeft: 1,
            hitCooldown: 0,
            isSuper: false,
          });
        }
      } else if (f.attackKind === "airSpec" && f.id === "H07" && f.attackFrame === 6) {
        newProjectiles.push({
          uid: nextUid++,
          owner: slot,
          kind: "amd_wafer",
          x: f.x + f.facing * 24,
          y: Math.max(28, f.y + 34),
          vx: f.facing * 6.0,
          vy: -5.0,
          damage: 50,
          shieldDmg: Math.round(16 * spec.shieldBreakMult),
          color: "#FF4E60",
          radius: 16,
          pierce: false,
          ttl: 64,
          hitsLeft: 1,
          hitCooldown: 0,
          isSuper: false,
        });
      } else if (f.attackKind === "airSpec" && f.id === "H08" && f.attackFrame === 6) {
        newProjectiles.push({
          uid: nextUid++,
          owner: slot,
          kind: "sink",
          x: f.x + f.facing * 22,
          y: Math.max(28, f.y + 34),
          vx: f.facing * 4.6,
          vy: -5.2,
          damage: 58,
          shieldDmg: Math.round(20 * spec.shieldBreakMult),
          color: "#FF5C80",
          radius: 19,
          pierce: false,
          ttl: 72,
          hitsLeft: 1,
          hitCooldown: 0,
          isSuper: false,
          bouncesLeft: 1,
        });
      } else if (f.attackKind === "airSpec" && f.id === "H09" && f.attackFrame === 6) {
        newProjectiles.push({
          uid: nextUid++,
          owner: slot,
          kind: "llama_wave",
          x: f.x + f.facing * 22,
          y: Math.max(28, f.y + 34),
          vx: f.facing * 5.8,
          vy: -4.8,
          damage: 52,
          shieldDmg: Math.round(16 * spec.shieldBreakMult),
          color: "#3B82F6",
          radius: 16,
          pierce: false,
          ttl: 66,
          hitsLeft: 1,
          hitCooldown: 0,
          isSuper: false,
        });
      } else if (f.attackKind === "airSpec" && f.id === "M01" && f.attackFrame === 6) {
        newProjectiles.push({
          uid: nextUid++,
          owner: slot,
          kind: "dragon_crystal",
          x: f.x + f.facing * 22,
          y: Math.max(28, f.y + 34),
          vx: f.facing * 5.8,
          vy: -4.6,
          damage: 52,
          shieldDmg: Math.round(15 * spec.shieldBreakMult),
          color: "#C4B5FD",
          radius: 15,
          pierce: false,
          ttl: 66,
          hitsLeft: 1,
          hitCooldown: 0,
          isSuper: false,
        });
      } else if (f.attackKind === "airSpec" && f.id === "M02" && f.attackFrame === 6) {
        for (const [vxM, vyV] of [
          [5.8, -4.4],
          [4.4, -5.4],
        ]) {
          newProjectiles.push({
            uid: nextUid++,
            owner: slot,
            kind: "tome_page",
            x: f.x + f.facing * 24,
            y: Math.max(28, f.y + 34),
            vx: f.facing * vxM,
            vy: vyV,
            damage: 40,
            shieldDmg: Math.round(14 * spec.shieldBreakMult),
            color: "#F97316",
            radius: 14,
            pierce: false,
            ttl: 64,
            hitsLeft: 1,
            hitCooldown: 0,
            isSuper: false,
          });
        }
      } else if (f.attackKind === "airSpec" && (f.id === "M03" || f.id === "M04" || f.id === "M05" || f.id === "M06" || f.id === "M07" || f.id === "M08") && f.attackFrame === 6) {
        newProjectiles.push({
          uid: nextUid++,
          owner: slot,
          kind: spec.projKind,
          x: f.x + f.facing * 22,
          y: Math.max(28, f.y + 34),
          vx: f.facing * (spec.projSpeed * 0.92),
          vy: -4.4,
          damage: Math.round(spec.projDamage * 0.85),
          shieldDmg: Math.round(15 * spec.shieldBreakMult),
          color: spec.accent,
          radius: 15,
          pierce: false,
          ttl: 66,
          hitsLeft: 1,
          hitCooldown: 0,
          isSuper: false,
        });
      } else if (f.attackKind === "specN" && f.attackFrame === md.startup) {
        const px = f.x + f.facing * 32;
        const py = f.y + 52;
        const dmgBoost =
          f.awakenedTimer > 0 || f.wufengTimer > 0
            ? 1.22
            : f.ultramanTimer > 0 || (f.id === "H07" && f.amdYesTimer > 0) || (f.id === "M01" && f.dragonCotTimer > 0) || (f.id === "M02" && f.claudeSanctuaryTimer > 0)
            ? 1.16
            : (f.id === "H08" && f.xHardcoreTimer > 0) ||
              (f.id === "H09" && f.zuckChainTimer > 0) ||
              (f.id === "M03" && f.geminiUltraTimer > 0) ||
              (f.id === "M04" && f.grokSpicyTimer > 0) ||
              (f.id === "M05" && f.dafeiyuThinkTimer > 0) ||
              (f.id === "M06" && f.doubaoVoiceTimer > 0) ||
              (f.id === "M07" && f.qwenMaxTimer > 0) ||
              (f.id === "M08" && f.kimiMoonTimer > 0)
            ? 1.14
            : 1.0;
        const isPot = f.id === "H02";
        const isTibo = f.id === "H01";
        if (f.id === "H03") {
          const isUltra = f.ultramanTimer > 0;
          newProjectiles.push({
            uid: nextUid++,
            owner: slot,
            kind: isUltra ? "ultra_slash" : "orb_beam",
            x: px,
            y: py,
            vx: f.facing * (isUltra ? 8.6 : 7.4),
            vy: 0,
            damage: Math.round((isUltra ? 60 : 58) * dmgBoost),
            shieldDmg: Math.round(18 * spec.shieldBreakMult),
            color: isUltra ? "#36F2D1" : spec.accent,
            radius: 14,
            pierce: isUltra,
            ttl: 95,
            hitsLeft: isUltra ? 2 : 1,
            hitCooldown: 0,
            isSuper: false,
          });
        } else if (f.id === "H04") {
          newProjectiles.push({
            uid: nextUid++,
            owner: slot,
            kind: "claude_spark",
            x: px,
            y: py,
            vx: f.facing * 5.6,
            surgeVx: f.facing * 9.4,
            age: 0,
            vy: 0,
            damage: Math.round((58 + f.traitValue * 0.2) * dmgBoost),
            shieldDmg: Math.round(18 * spec.shieldBreakMult),
            color: "#E8825A",
            radius: 15,
            pierce: false,
            ttl: 96,
            hitsLeft: 1,
            hitCooldown: 0,
            isSuper: false,
          });
        } else if (f.id === "H04D") {
          newProjectiles.push({
            uid: nextUid++,
            owner: slot,
            kind: "crimson_spark",
            x: px,
            y: py,
            vx: f.facing * 8.4,
            vy: 0,
            damage: Math.round(56 * dmgBoost),
            shieldDmg: Math.round(20 * spec.shieldBreakMult),
            color: "#FF2A55",
            radius: 15,
            pierce: false,
            ttl: 92,
            hitsLeft: 1,
            hitCooldown: 0,
            isSuper: false,
          });
        } else if (f.id === "H05") {
          const isWufeng = f.wufengTimer > 0;
          if (isWufeng) {
            newProjectiles.push({
              uid: nextUid++,
              owner: slot,
              kind: "whale_wave",
              x: px + f.facing * 6,
              y: py,
              vx: f.facing * 7.8,
              vy: 0,
              damage: 72,
              shieldDmg: 26,
              color: "#38BDF8",
              radius: 20,
              pierce: true,
              ttl: 95,
              hitsLeft: 2,
              hitCooldown: 0,
              isSuper: false,
            });
          } else {
            newProjectiles.push({
              uid: nextUid++,
              owner: slot,
              kind: "kline",
              x: px,
              y: py,
              vx: f.facing * 6.4,
              vy: 0,
              damage: 56,
              shieldDmg: Math.round(18 * spec.shieldBreakMult),
              color: "#38BDF8",
              radius: 14,
              pierce: false,
              ttl: 95,
              hitsLeft: 1,
              hitCooldown: 0,
              isSuper: false,
              age: 0,
            });
            if (f.traitValue >= 100) {
              f.traitValue = Math.max(0, f.traitValue - 40);
              f.lastCallout = "CoT K-LINE x2!";
              f.calloutTimer = 24;
              newProjectiles.push({
                uid: nextUid++,
                owner: slot,
                kind: "kline",
                x: px - f.facing * 12,
                y: py + 16,
                vx: f.facing * 5.8,
                vy: 0,
                damage: 34,
                shieldDmg: 10,
                color: "#7DD3FC",
                radius: 12,
                pierce: false,
                ttl: 88,
                hitsLeft: 1,
                hitCooldown: 0,
                isSuper: false,
                age: 0,
              });
            }
          }
        } else if (f.id === "H06") {
          const cudaLv = f.traitValue >= 200 ? 3 : f.traitValue >= 100 ? 2 : 1;
          const vyFan = cudaLv === 3 ? [-0.45, 0, 0.45] : cudaLv === 2 ? [-0.25, 0.35] : [0];
          if (cudaLv === 3) {
            f.traitValue = Math.max(0, f.traitValue - 40);
            f.lastCallout = "RTX Ti-SUPER x3!";
            f.calloutTimer = 26;
          }
          for (const vyChip of vyFan) {
            newProjectiles.push({
              uid: nextUid++,
              owner: slot,
              kind: "gpu_chip",
              x: px,
              y: py + vyChip * 8,
              vx: f.facing * (cudaLv === 3 ? 7.6 : spec.projSpeed),
              vy: vyChip,
              damage: cudaLv === 3 ? 44 : cudaLv === 2 ? 48 : 62,
              shieldDmg: Math.round((cudaLv === 3 ? 12 : 15) * spec.shieldBreakMult),
              color: "#76B900",
              radius: 13,
              pierce: false,
              ttl: 92,
              hitsLeft: 1,
              hitCooldown: 0,
              isSuper: false,
            });
          }
        } else if (f.id === "H07") {
          newProjectiles.push({
            uid: nextUid++,
            owner: slot,
            kind: "amd_wafer",
            x: px,
            y: py,
            vx: f.facing * 6.8,
            vy: 0,
            damage: Math.round(54 * dmgBoost),
            shieldDmg: Math.round(20 * spec.shieldBreakMult),
            color: "#FF4E60",
            radius: 18,
            pierce: false,
            ttl: 88,
            hitsLeft: 1,
            hitCooldown: 0,
            isSuper: false,
            age: 0,
          });
          if (f.traitValue >= 150) {
            f.traitValue = Math.max(0, f.traitValue - 50);
            f.lastCallout = "CHIPLET DUAL WAFER!";
            f.calloutTimer = 26;
            newProjectiles.push({
              uid: nextUid++,
              owner: slot,
              kind: "amd_wafer",
              x: px - f.facing * 10,
              y: py + 18,
              vx: f.facing * 6.2,
              vy: 0,
              damage: Math.round(36 * dmgBoost),
              shieldDmg: 14,
              color: "#FACC15",
              radius: 15,
              pierce: false,
              ttl: 84,
              hitsLeft: 1,
              hitCooldown: 0,
              isSuper: false,
              age: 0,
            });
          }
        } else if (f.id === "H08") {
          newProjectiles.push({
            uid: nextUid++,
            owner: slot,
            kind: "sink",
            x: px,
            y: py,
            vx: f.facing * 5.4,
            vy: 2.8,
            damage: Math.round(74 * dmgBoost),
            shieldDmg: Math.round(26 * spec.shieldBreakMult),
            color: "#FF5C80",
            radius: 20,
            pierce: false,
            ttl: 96,
            hitsLeft: 1,
            hitCooldown: 0,
            isSuper: false,
            bouncesLeft: 2,
          });
          if (f.traitValue >= 150) {
            f.traitValue = Math.max(0, f.traitValue - 50);
            f.lastCallout = "LET THAT SINK IN x2!";
            f.calloutTimer = 26;
            newProjectiles.push({
              uid: nextUid++,
              owner: slot,
              kind: "sink",
              x: px - f.facing * 12,
              y: py + 10,
              vx: f.facing * 6.8,
              vy: 4.2,
              damage: Math.round(42 * dmgBoost),
              shieldDmg: 16,
              color: "#38E0FF",
              radius: 17,
              pierce: false,
              ttl: 92,
              hitsLeft: 1,
              hitCooldown: 0,
              isSuper: false,
              bouncesLeft: 2,
            });
          }
        } else if (f.id === "H09") {
          newProjectiles.push({
            uid: nextUid++,
            owner: slot,
            kind: "llama_wave",
            x: px,
            y: py,
            vx: f.facing * 6.6,
            vy: 0,
            damage: Math.round(60 * dmgBoost),
            shieldDmg: Math.round(18 * spec.shieldBreakMult),
            color: "#3B82F6",
            radius: 17,
            pierce: false,
            ttl: 90,
            hitsLeft: 1,
            hitCooldown: 0,
            isSuper: false,
          });
          if (f.traitValue >= 150) {
            f.traitValue = Math.max(0, f.traitValue - 50);
            f.lastCallout = "OPEN WEIGHTS x2!";
            f.calloutTimer = 26;
            newProjectiles.push({
              uid: nextUid++,
              owner: slot,
              kind: "llama_wave",
              x: px - f.facing * 12,
              y: py + 18,
              vx: f.facing * 6.0,
              vy: 0,
              damage: Math.round(36 * dmgBoost),
              shieldDmg: 12,
              color: "#FACC15",
              radius: 15,
              pierce: false,
              ttl: 86,
              hitsLeft: 1,
              hitCooldown: 0,
              isSuper: false,
            });
          }
        } else if (f.id === "M01") {
          newProjectiles.push({
            uid: nextUid++,
            owner: slot,
            kind: "dragon_crystal",
            x: px,
            y: py,
            vx: f.facing * 6.5,
            vy: 0,
            damage: Math.round(58 * dmgBoost),
            shieldDmg: Math.round(17 * spec.shieldBreakMult),
            color: "#C4B5FD",
            radius: 15,
            pierce: false,
            ttl: 92,
            hitsLeft: 1,
            hitCooldown: 0,
            isSuper: false,
          });
          if (f.traitValue >= 150 || f.dragonCotTimer > 0) {
            if (f.dragonCotTimer === 0) f.traitValue = Math.max(0, f.traitValue - 45);
            f.lastCallout = "o3 DUAL CRYSTAL!";
            f.calloutTimer = 26;
            newProjectiles.push({
              uid: nextUid++,
              owner: slot,
              kind: "dragon_crystal",
              x: px - f.facing * 10,
              y: py + 10,
              vx: f.facing * 6.0,
              vy: 0.9,
              damage: Math.round(34 * dmgBoost),
              shieldDmg: 12,
              color: "#E9D5FF",
              radius: 14,
              pierce: false,
              ttl: 88,
              hitsLeft: 1,
              hitCooldown: 0,
              isSuper: false,
            });
          }
        } else if (f.id === "M02") {
          newProjectiles.push({
            uid: nextUid++,
            owner: slot,
            kind: "tome_page",
            x: px,
            y: py,
            vx: f.facing * 6.8,
            vy: 0,
            damage: Math.round(58 * dmgBoost),
            shieldDmg: Math.round(17 * spec.shieldBreakMult),
            color: "#F97316",
            radius: 15,
            pierce: false,
            ttl: 92,
            hitsLeft: 1,
            hitCooldown: 0,
            isSuper: false,
          });
          if (f.traitValue >= 150) {
            f.traitValue = Math.max(0, f.traitValue - 45);
            f.lastCallout = "ARTIFACT PAGES x2!";
            f.calloutTimer = 26;
            newProjectiles.push({
              uid: nextUid++,
              owner: slot,
              kind: "tome_page",
              x: px - f.facing * 10,
              y: py + 16,
              vx: f.facing * 6.2,
              vy: 0,
              damage: Math.round(34 * dmgBoost),
              shieldDmg: 12,
              color: "#FACC15",
              radius: 14,
              pierce: false,
              ttl: 88,
              hitsLeft: 1,
              hitCooldown: 0,
              isSuper: false,
            });
          }
        } else if (f.id === "M03") {
          for (const [offY, vyVal] of [
            [44, 0.08],
            [62, -0.08],
          ]) {
            newProjectiles.push({
              uid: nextUid++,
              owner: slot,
              kind: spec.projKind,
              x: px,
              y: offY,
              vx: f.facing * spec.projSpeed,
              vy: vyVal,
              damage: Math.round(spec.projDamage * dmgBoost),
              shieldDmg: Math.round(14 * spec.shieldBreakMult),
              color: spec.accent,
              radius: 14,
              pierce: f.geminiUltraTimer > 0 || f.awakenedTimer > 0,
              ttl: 90,
              hitsLeft: f.geminiUltraTimer > 0 ? 2 : 1,
              hitCooldown: 0,
              isSuper: false,
            });
          }
        } else {
          newProjectiles.push({
            uid: nextUid++,
            owner: slot,
            kind: spec.projKind,
            x: px,
            y: py,
            vx: f.facing * (isPot ? 5.0 : spec.projSpeed),
            vy: isPot ? 3.0 : spec.projKind === "sink" ? 2.6 : 0,
            damage: Math.round((isTibo ? 64 : isPot ? 66 : spec.projDamage) * dmgBoost),
            shieldDmg: Math.round(18 * spec.shieldBreakMult),
            color: spec.accent,
            radius: spec.projKind === "sink" || spec.projKind === "amd_wafer" ? 20 : 14,
            pierce: isTibo || isPot ? false : f.awakenedTimer > 0,
            ttl: isPot ? 90 : 95,
            hitsLeft: isTibo || isPot ? 1 : f.awakenedTimer > 0 ? 2 : 1,
            hitCooldown: 0,
            isSuper: false,
            bouncesLeft: isPot ? 2 : undefined,
          });
        }
        if (isTibo && f.worktree) {
          f.worktree.slashTimer = 14;
        }
      } else if (f.attackKind === "specF" && (f.id === "H04" || f.id === "H04D") && f.attackFrame === 6) {
        f.guardrailCrush = { x: clampStageX(opp.x), timer: 28, hitDone: false };
        f.lastCallout = f.id === "H04D" ? "403 GEO-BLOCK!" : "GUARDRAIL CRUSH!";
        f.calloutTimer = 30;
        sfx.special += 1;
      } else if (f.attackKind === "specF" && f.id === "H02" && f.attackFrame === 10 && f.traitValue >= 1) {
        f.traitValue -= 1;
        const grokVariants: readonly [ProjectileKind, string][] = [
          ["grokbot_cyan", "#38B6FF"],
          ["grokbot_egg", "#FF8438"],
          ["grokbot_pink", "#FF5C94"],
          ["grokbot_mint", "#28DF84"],
          ["grokbot_purple", "#9B6BFF"],
          ["grokbot_ink", "#D8E4FF"],
        ];
        const [gk, gCol] = grokVariants[f.botSpawnSeq % grokVariants.length];
        f.botSpawnSeq += 1;
        newProjectiles.push({
          uid: nextUid++,
          owner: slot,
          kind: gk,
          x: f.x + f.facing * 30,
          y: 58,
          vx: f.facing * 7.6,
          vy: 0,
          damage: 44,
          shieldDmg: 16,
          color: gCol,
          radius: 14,
          pierce: false,
          ttl: 72,
          hitsLeft: 1,
          hitCooldown: 0,
          isSuper: false,
        });
      } else if (f.id === "H01" && f.attackKind === "super1" && f.attackFrame === 6 && f.worktree) {
        f.worktree.slashTimer = 14;
      } else if (f.id === "H01" && f.attackKind === "super3" && f.attackFrame === 10) {
        // Tibo 3-Bar Ultimate: GLOBAL RESET!!
        f.resetPulseTimer = 36;
        wallResetFlash = Math.max(wallResetFlash, 36);
        screenShake = Math.max(screenShake, 14);
        hitstop = Math.max(hitstop, 6);
        sfx.break429 += 1;
        f.lastCallout = "GLOBAL RESET!!";
        f.calloutTimer = 46;
        f.traitValue = 300;
        f.traitLockTimer = 0;
        f.shield = MAX_SHIELD;
        opp.traitValue = 0;
        opp.traitLockTimer = opp.id === "H01" ? 72 : 0;
        opp.awakenedTimer = 0;
        opp.ultramanTimer = 0;
        opp.wufengTimer = 0;
        opp.cudaMoatTimer = 0;
        opp.waferShieldTimer = 0;
        opp.amdYesTimer = 0;
        opp.xHardcoreTimer = 0;
        opp.zuckChainTimer = 0;
        opp.dragonCotTimer = 0;
        opp.claudeSanctuaryTimer = 0;
        opp.silenceTimer = 0;
        opp.shadowStepTimer = 0;
        opp.strikeBanTimer = 0;
        opp.shield = Math.max(8, opp.shield - 40);
        newSparks.push({
          uid: nextUid++,
          x: clampStageX(f.x + f.facing * 26),
          y: 28,
          color: "#FF3B5C",
          kind: "burst",
          frame: 0,
          maxFrames: 24,
        });
      } else if (f.id === "H03" && f.attackKind === "super3" && f.attackFrame === 10) {
        f.ultramanTimer = 720; // 12 seconds of True Sam Ultraman!
        f.spaciumBeamTimer = 36;
        screenShake = Math.max(screenShake, 14);
        hitstop = Math.max(hitstop, 5);
        sfx.superFlash += 1;
        f.lastCallout = "SPACIUM $7T BEAM!";
        f.calloutTimer = 46;
      } else if (f.id === "H03" && f.attackKind === "super3" && f.attackFrame === 34) {
        f.traitValue = 0;
      } else if (f.id === "H04" && f.attackKind === "super3" && f.attackFrame === 6) {
        f.asl4DomainTimer = 46;
        f.traitValue = 100;
        screenShake = Math.max(screenShake, 14);
        sfx.superFlash += 1;
        f.lastCallout = "ASL-4 · P(doom)=100%!";
        f.calloutTimer = 46;
      } else if (f.id === "H04" && f.attackKind === "super3" && f.attackFrame === f.attackTotal - 1) {
        f.traitValue = 20;
      } else if (f.id === "H04D" && f.attackKind === "super3" && f.attackFrame === 6) {
        f.asl4DomainTimer = 46;
        screenShake = Math.max(screenShake, 15);
        sfx.superFlash += 1;
        f.lastCallout = "ASL-∞ · PULL THE PLUG!";
        f.calloutTimer = 46;
        opp.meter = Math.max(0, opp.meter - 50);
      } else if (f.id === "H04D" && f.attackKind === "super3" && f.attackFrame === f.attackTotal - 1) {
        f.traitValue = 0;
      } else if (f.id === "H05" && f.attackKind === "super1" && f.attackFrame === 8) {
        f.traitValue = Math.min(300, f.traitValue + 120);
        f.lastCallout = f.wufengTimer > 0 ? "R1-671B SHATTER!" : "MIT R1 OPEN-SOURCE!";
        f.calloutTimer = 40;
        newProjectiles.push({
          uid: nextUid++,
          owner: slot,
          kind: "mit_monolith",
          x: f.banTargetX,
          y: 215,
          vx: 0,
          vy: -4.8,
          gravity: 0.36,
          isAirdrop: true,
          damage: 64,
          shieldDmg: 28,
          color: "#38BDF8",
          radius: 22,
          pierce: false,
          ttl: 70,
          hitsLeft: 1,
          hitCooldown: 0,
          isSuper: true,
        });
      } else if (f.id === "H05" && f.attackKind === "super1" && f.wufengTimer > 0 && f.attackFrame === 18) {
        for (const [kvy, kvx] of [
          [0, 8.2],
          [1.8, 7.6],
          [-1.2, 7.8],
        ]) {
          newProjectiles.push({
            uid: nextUid++,
            owner: slot,
            kind: "kline",
            x: f.banTargetX,
            y: 36,
            vx: f.facing * kvx,
            vy: kvy,
            damage: 32,
            shieldDmg: 14,
            color: "#38BDF8",
            radius: 14,
            pierce: false,
            ttl: 82,
            hitsLeft: 1,
            hitCooldown: 0,
            isSuper: true,
          });
        }
        screenShake = Math.max(screenShake, 8);
        sfx.crush += 1;
      } else if (f.id === "H05" && f.attackKind === "super3" && f.wufengTsunamiTimer === 0 && f.attackFrame === 10) {
        f.wufengTimer = f.traitValue >= 300 ? 840 : 720; // 12-14s of Awakened Sigma Liang Wufeng!
        f.traitValue = 300;
        f.shield = MAX_SHIELD;
        screenShake = Math.max(screenShake, 12);
        hitstop = Math.max(hitstop, 5);
        sfx.superFlash += 1;
        f.lastCallout = "WUFENG AWAKENED! 🤫";
        f.calloutTimer = 46;
      } else if (f.id === "H05" && f.attackKind === "super3" && f.wufengTsunamiTimer > 0 && (f.attackFrame === 10 || f.attackFrame === 22)) {
        newProjectiles.push({
          uid: nextUid++,
          owner: slot,
          kind: "whale_wave",
          x: f.x + f.facing * 32,
          y: f.attackFrame === 10 ? 54 : 84,
          vx: f.facing * 9.2,
          vy: 0,
          damage: 44,
          shieldDmg: 22,
          color: "#38BDF8",
          radius: 24,
          pierce: true,
          ttl: 88,
          hitsLeft: 2,
          hitCooldown: 0,
          isSuper: true,
        });
        f.lastCallout = "$5.5M SHATTER!";
        f.calloutTimer = 46;
        screenShake = Math.max(screenShake, 12);
      } else if (f.id === "H06" && f.attackKind === "super1" && f.attackFrame === 10) {
        newProjectiles.push({
          uid: nextUid++,
          owner: slot,
          kind: "dgx_pan",
          x: f.x + f.facing * 34,
          y: 52,
          vx: f.facing * 7.8,
          vy: 0,
          damage: 44,
          shieldDmg: 16,
          color: "#FACC15",
          radius: 19,
          pierce: true,
          ttl: 88,
          hitsLeft: 3,
          hitCooldown: 0,
          isSuper: true,
        });
        screenShake = Math.max(screenShake, 8);
        sfx.crush += 1;
      } else if (
        f.id === "H06" &&
        f.attackKind === "super3" &&
        (f.attackFrame === 8 || f.attackFrame === 20)
      ) {
        const waveId = nextUid++;
        const baseOff = f.attackFrame === 8 ? -56 : -40;
        for (let i = 0; i < 3; i++) {
          const tx = clampStageX(opp.x + baseOff + i * 54);
          newProjectiles.push({
            uid: nextUid++,
            owner: slot,
            kind: "blackwell_nuke",
            x: tx,
            y: 258 + (i % 2) * 20,
            vx: f.facing * 1.1,
            vy: -4.8,
            gravity: 0.24,
            isAirdrop: true,
            damage: 48,
            shieldDmg: 18,
            color: "#76B900",
            radius: 24,
            pierce: false,
            ttl: 72,
            hitsLeft: 1,
            hitCooldown: 0,
            isSuper: true,
            groupId: waveId,
          });
        }
        f.lastCallout = "MOORE'S LAW IS DEAD!!";
        f.calloutTimer = 46;
        screenShake = Math.max(screenShake, 12);
      } else if (f.id === "H07" && f.attackKind === "super1" && f.attackFrame === 8) {
        newProjectiles.push({
          uid: nextUid++,
          owner: slot,
          kind: "mi300x_chip",
          x: f.banTargetX,
          y: 230,
          vx: 0,
          vy: -5.2,
          gravity: 0.34,
          isAirdrop: true,
          damage: 60,
          shieldDmg: 32,
          color: "#FF4E60",
          radius: 24,
          pierce: false,
          ttl: 72,
          hitsLeft: 1,
          hitCooldown: 0,
          isSuper: true,
        });
        screenShake = Math.max(screenShake, 9);
        sfx.crush += 1;
      } else if (
        f.id === "H07" &&
        f.attackKind === "super3" &&
        (f.attackFrame === 8 || f.attackFrame === 20)
      ) {
        const dxOff = f.attackFrame === 8 ? -42 : 42;
        newProjectiles.push({
          uid: nextUid++,
          owner: slot,
          kind: "mi300x_chip",
          x: clampStageX(opp.x + dxOff),
          y: 245,
          vx: 0,
          vy: -5.4,
          gravity: 0.32,
          isAirdrop: true,
          damage: 46,
          shieldDmg: 22,
          color: "#FACC15",
          radius: 24,
          pierce: false,
          ttl: 74,
          hitsLeft: 1,
          hitCooldown: 0,
          isSuper: true,
        });
        newProjectiles.push({
          uid: nextUid++,
          owner: slot,
          kind: "amd_wafer",
          x: f.x + f.facing * 28,
          y: f.attackFrame === 8 ? 50 : 78,
          vx: f.facing * 8.6,
          vy: 0,
          damage: 38,
          shieldDmg: 16,
          color: "#FF4E60",
          radius: 18,
          pierce: true,
          ttl: 82,
          hitsLeft: 2,
          hitCooldown: 0,
          isSuper: true,
        });
        screenShake = Math.max(screenShake, 11);
      } else if (f.id === "H08" && f.attackKind === "super1" && f.attackFrame === 9) {
        newProjectiles.push({
          uid: nextUid++,
          owner: slot,
          kind: "cybertruck",
          x: f.x + f.facing * 36,
          y: 26,
          vx: f.facing * 9.6,
          vy: 0,
          damage: 48,
          shieldDmg: 20,
          color: "#38E0FF",
          radius: 28,
          pierce: true,
          ttl: 85,
          hitsLeft: 3,
          hitCooldown: 0,
          isSuper: true,
        });
        screenShake = Math.max(screenShake, 10);
        sfx.crush += 1;
      } else if (
        f.id === "H08" &&
        f.attackKind === "super3" &&
        (f.attackFrame === 8 || f.attackFrame === 18)
      ) {
        const waveId = nextUid++;
        const baseOff = f.attackFrame === 8 ? -75 : -45;
        for (let i = 0; i < 2; i++) {
          newProjectiles.push({
            uid: nextUid++,
            owner: slot,
            kind: "starship",
            x: clampStageX(opp.x + baseOff + i * 95),
            y: 260 + i * 18,
            vx: f.facing * 0.8,
            vy: -5.6,
            gravity: 0.28,
            isAirdrop: true,
            damage: 42,
            shieldDmg: 20,
            color: "#FF5C80",
            radius: 22,
            pierce: false,
            ttl: 76,
            hitsLeft: 1,
            hitCooldown: 0,
            isSuper: true,
            groupId: waveId,
          });
        }
        f.lastCallout = "OCCUPY MARS!!";
        f.calloutTimer = 46;
        screenShake = Math.max(screenShake, 12);
      } else if (
        f.id === "H09" &&
        f.attackKind === "super3" &&
        (f.attackFrame === 8 || f.attackFrame === 20)
      ) {
        const waveId = nextUid++;
        for (const [yy, dOff] of [
          [28, 0],
          [58, -14],
        ]) {
          newProjectiles.push({
            uid: nextUid++,
            owner: slot,
            kind: "llama_herd",
            x: f.x + f.facing * (34 + dOff),
            y: yy,
            vx: f.facing * 9.4,
            vy: 0,
            damage: 34,
            shieldDmg: 20,
            color: "#3B82F6",
            radius: 24,
            pierce: true,
            ttl: 82,
            hitsLeft: 2,
            hitCooldown: 0,
            isSuper: true,
            groupId: waveId,
          });
        }
        screenShake = Math.max(screenShake, 10);
        sfx.crush += 1;
      } else if (
        f.id === "M01" &&
        f.attackKind === "super3" &&
        (f.attackFrame === 8 || f.attackFrame === 20)
      ) {
        const waveId = nextUid++;
        const baseOff = f.attackFrame === 8 ? -75 : -50;
        for (let i = 0; i < 3; i++) {
          newProjectiles.push({
            uid: nextUid++,
            owner: slot,
            kind: "dragon_pillar",
            x: clampStageX(opp.x + baseOff + i * 68),
            y: 255 + (i % 2) * 18,
            vx: f.facing * 0.6,
            vy: -5.6,
            gravity: 0.30,
            isAirdrop: true,
            damage: 38,
            shieldDmg: 18,
            color: "#C4B5FD",
            radius: 20,
            pierce: false,
            ttl: 74,
            hitsLeft: 1,
            hitCooldown: 0,
            isSuper: true,
            groupId: waveId,
          });
        }
        screenShake = Math.max(screenShake, 10);
        sfx.crush += 1;
      } else if (f.id === "M02" && f.attackKind === "super1" && f.attackFrame === 8) {
        for (const [pyOff, vyOff] of [
          [38, -1.0],
          [56, 0],
          [74, 1.0],
        ]) {
          newProjectiles.push({
            uid: nextUid++,
            owner: slot,
            kind: "tome_page",
            x: f.x + f.facing * 30,
            y: pyOff,
            vx: f.facing * 8.4,
            vy: vyOff,
            damage: 30,
            shieldDmg: 14,
            color: "#F97316",
            radius: 16,
            pierce: true,
            ttl: 82,
            hitsLeft: 2,
            hitCooldown: 0,
            isSuper: true,
          });
        }
        screenShake = Math.max(screenShake, 8);
      } else if (f.id === "M02" && f.attackKind === "super1" && f.attackFrame === 14) {
        newProjectiles.push({
          uid: nextUid++,
          owner: slot,
          kind: "giant_tome",
          x: f.banTargetX,
          y: 225,
          vx: 0,
          vy: -5.4,
          gravity: 0.34,
          isAirdrop: true,
          damage: 56,
          shieldDmg: 28,
          color: "#FACC15",
          radius: 24,
          pierce: false,
          ttl: 72,
          hitsLeft: 1,
          hitCooldown: 0,
          isSuper: true,
        });
        sfx.crush += 1;
      } else if (
        f.id === "M02" &&
        f.attackKind === "super3" &&
        (f.attackFrame === 8 || f.attackFrame === 20)
      ) {
        if (f.attackFrame === 8) {
          opp.shield = Math.max(6, opp.shield - 30);
        }
        const tx = clampStageX(opp.x + (f.attackFrame === 8 ? -36 : 36));
        newProjectiles.push({
          uid: nextUid++,
          owner: slot,
          kind: "giant_tome",
          x: tx,
          y: 250,
          vx: 0,
          vy: -5.6,
          gravity: 0.34,
          isAirdrop: true,
          damage: 38,
          shieldDmg: 24,
          color: "#F97316",
          radius: 24,
          pierce: false,
          ttl: 74,
          hitsLeft: 1,
          hitCooldown: 0,
          isSuper: true,
        });
        screenShake = Math.max(screenShake, 11);
        sfx.crush += 1;
      } else if (
        f.id === "H02" &&
        (f.attackKind === "super1" || f.attackKind === "super3") &&
        (f.attackFrame === 8 || (f.attackKind === "super3" && f.attackFrame === 22))
      ) {
        const isUlt = f.attackKind === "super3";
        f.botAppSwarmTimer = Math.max(f.botAppSwarmTimer, isUlt ? 64 : 46);
        const grokVariants: readonly [ProjectileKind, string][] = [
          ["grokbot_cyan", "#38B6FF"],
          ["grokbot_egg", "#FF8438"],
          ["grokbot_pink", "#FF5C94"],
          ["grokbot_mint", "#28DF84"],
          ["grokbot_purple", "#9B6BFF"],
          ["grokbot_ink", "#D8E4FF"],
        ];
        if (!isUlt) {
          // 1-Bar Super: GROKBOT RAID · Multi-shape colorful GrokBot airdrop squad!
          const boost = Math.min(2, Math.floor(f.traitValue));
          f.traitValue = Math.max(0, f.traitValue - boost);
          const count = 4 + boost;
          const waveId = nextUid++;
          for (let i = 0; i < count; i++) {
            const tx = clampStageX(opp.x - 84 + i * 32);
            const [gk, gCol] = grokVariants[i % grokVariants.length];
            newProjectiles.push({
              uid: nextUid++,
              owner: slot,
              kind: gk,
              x: tx,
              y: 235 + (i % 3) * 16,
              vx: f.facing * 2.0,
              vy: -4.2,
              gravity: 0.16,
              isAirdrop: true,
              damage: 28 + boost * 4,
              shieldDmg: 12,
              color: gCol,
              radius: 14,
              pierce: false,
              ttl: 70,
              hitsLeft: 1,
              hitCooldown: 0,
              isSuper: true,
              groupId: waveId,
            });
          }
          f.lastCallout = boost > 0 ? `GROKBOT RAID x${count}!` : "GROKBOT RAID!";
          f.calloutTimer = 38;
        } else if (f.attackFrame === 8) {
          // 3-Bar Ultimate Wave 1: All 5 vibrant multi-shape white-eyed GrokBots
          const boost = Math.floor(f.traitValue);
          f.traitValue = 0;
          const waveId1 = nextUid++;
          for (let i = 0; i < 5; i++) {
            const tx = clampStageX(opp.x - 88 + i * 44);
            const [gk, gCol] = grokVariants[i];
            newProjectiles.push({
              uid: nextUid++,
              owner: slot,
              kind: gk,
              x: tx,
              y: 255 + (i % 3) * 14,
              vx: f.facing * 2.2,
              vy: -4.6,
              gravity: 0.17,
              isAirdrop: true,
              damage: 28 + boost * 3,
              shieldDmg: 14,
              color: gCol,
              radius: 14,
              pierce: false,
              ttl: 70,
              hitsLeft: 1,
              hitCooldown: 0,
              isSuper: true,
              groupId: waveId1,
            });
          }
          f.lastCallout = "GROKBOT APOCALYPSE!";
          f.calloutTimer = 44;
        } else {
          // 3-Bar Ultimate Wave 2: 3 Dark-Mode GrokBot App Windows + Flagship Ink-Black Orb!
          const wave2Specs: readonly [ProjectileKind, string][] = [
            ["grokbot_app", "#38B6FF"],
            ["grokbot_ink", "#D8E4FF"],
            ["grokbot_app", "#FF5C94"],
            ["grokbot_app", "#28DF84"],
          ];
          const waveId2 = nextUid++;
          for (let i = 0; i < wave2Specs.length; i++) {
            const tx = clampStageX(opp.x - 75 + i * 50);
            const [gk, gCol] = wave2Specs[i];
            newProjectiles.push({
              uid: nextUid++,
              owner: slot,
              kind: gk,
              x: tx,
              y: 265 + (i % 2) * 18,
              vx: f.facing * 0.9,
              vy: -5.4,
              gravity: 0.2,
              isAirdrop: true,
              damage: 34,
              shieldDmg: 16,
              color: gCol,
              radius: gk === "grokbot_app" ? 18 : 15,
              pierce: false,
              ttl: 70,
              hitsLeft: 1,
              hitCooldown: 0,
              isSuper: true,
              groupId: waveId2,
            });
          }
        }
      } else if (
        f.id === "M03" &&
        (f.attackKind === "super1" || f.attackKind === "super3") &&
        (f.attackFrame === 8 || (f.attackKind === "super3" && f.attackFrame === 18))
      ) {
        const isUlt = f.attackKind === "super3";
        if (f.attackFrame === 8) {
          f.geminiUltraTimer = Math.max(f.geminiUltraTimer, isUlt ? 240 : 150);
          f.traitValue = Math.min(300, f.traitValue + (isUlt ? 120 : 70));
          f.lastCallout = isUlt ? "🌌 DUALITY METEOR!" : "✦ GEMINI ULTRA!";
          f.calloutTimer = 42;
        }
        for (const [pyOff, vxMult, vyVal] of [
          [82, 0.95, -1.0],
          [58, 1.08, -0.2],
          [38, 1.18, 0.0],
        ]) {
          newProjectiles.push({
            uid: nextUid++,
            owner: slot,
            kind: isUlt ? "gemini_meteor" : "star4",
            x: f.x + f.facing * 26,
            y: pyOff,
            vx: f.facing * (7.2 * vxMult),
            vy: vyVal,
            damage: isUlt ? 42 : 30,
            shieldDmg: 14,
            color: isUlt ? "#38BDF8" : "#A78BFA",
            radius: isUlt ? 20 : 15,
            pierce: true,
            ttl: 90,
            hitsLeft: 2,
            hitCooldown: 0,
            isSuper: true,
          });
        }
      } else if (
        f.id === "M04" &&
        (f.attackKind === "super1" || f.attackKind === "super3") &&
        (f.attackFrame === 8 || (f.attackKind === "super3" && f.attackFrame === 18))
      ) {
        const isUlt = f.attackKind === "super3";
        if (f.attackFrame === 8) {
          f.grokCycloneTimer = isUlt ? 48 : 30;
          f.grokSpicyTimer = Math.max(f.grokSpicyTimer, isUlt ? 240 : 160);
          f.lastCallout = isUlt ? "🌑 BLOOD MOON CLEAVE!" : "🔥 AXE CYCLONE!";
          f.calloutTimer = 42;
        }
        newProjectiles.push({
          uid: nextUid++,
          owner: slot,
          kind: isUlt ? "blood_moon" : "bat",
          x: clampStageX(opp.x),
          y: isUlt ? 148 : 70,
          vx: isUlt ? 0 : f.facing * 7.6,
          vy: isUlt ? -3.4 : 0,
          damage: isUlt ? 38 : 26,
          shieldDmg: 18,
          color: "#FF1E56",
          radius: isUlt ? 24 : 16,
          pierce: true,
          ttl: 85,
          hitsLeft: 2,
          hitCooldown: 0,
          isSuper: true,
        });
      } else if (
        f.id === "M05" &&
        (f.attackKind === "super1" || f.attackKind === "super3") &&
        (f.attackFrame === 8 || (f.attackKind === "super3" && f.attackFrame === 18))
      ) {
        const isUlt = f.attackKind === "super3";
        if (f.attackFrame === 8) {
          f.dafeiyuChompTimer = isUlt ? 48 : 30;
          f.dafeiyuThinkTimer = Math.max(f.dafeiyuThinkTimer, isUlt ? 240 : 160);
          f.lastCallout = isUlt ? "🐋 R1 WHALE TSUNAMI!" : "🐳 GIANT WHALE JAW!";
          f.calloutTimer = 42;
        }
        newProjectiles.push({
          uid: nextUid++,
          owner: slot,
          kind: isUlt ? "giant_whale_jaw" : "spinner",
          x: f.x + f.facing * 28,
          y: isUlt ? 48 : 58,
          vx: f.facing * (isUlt ? 6.4 : 8.2),
          vy: 0,
          damage: isUlt ? 46 : 26,
          shieldDmg: 20,
          color: "#3B82F6",
          radius: isUlt ? 26 : 16,
          pierce: true,
          ttl: 85,
          hitsLeft: 2,
          hitCooldown: 0,
          isSuper: true,
        });
      } else if (
        f.id === "M06" &&
        (f.attackKind === "super1" || f.attackKind === "super3") &&
        (f.attackFrame === 8 || (f.attackKind === "super3" && f.attackFrame === 18))
      ) {
        const isUlt = f.attackKind === "super3";
        if (f.attackFrame === 8) {
          f.doubaoVoiceTimer = Math.max(f.doubaoVoiceTimer, isUlt ? 240 : 160);
          f.lastCallout = isUlt ? "🧣 VOICE RESONANCE!" : "💬 CHAT ECHO STORM!";
          f.calloutTimer = 40;
        }
        for (const [pyOff, spdMult] of [
          [42, 1.05],
          [68, 1.2],
          [92, 0.95],
        ]) {
          newProjectiles.push({
            uid: nextUid++,
            owner: slot,
            kind: "chat_bubble",
            x: f.x + f.facing * 28,
            y: pyOff,
            vx: f.facing * (6.8 * spdMult),
            vy: 0,
            damage: isUlt ? 32 : 24,
            shieldDmg: 14,
            color: "#EF4444",
            radius: 16,
            pierce: isUlt,
            ttl: 85,
            hitsLeft: isUlt ? 2 : 1,
            hitCooldown: 0,
            isSuper: true,
          });
        }
      } else if (
        f.id === "M07" &&
        (f.attackKind === "super1" || f.attackKind === "super3") &&
        (f.attackFrame === 8 || (f.attackKind === "super3" && f.attackFrame === 18))
      ) {
        const isUlt = f.attackKind === "super3";
        if (f.attackFrame === 8) {
          f.qwenMaxTimer = Math.max(f.qwenMaxTimer, isUlt ? 240 : 160);
          f.traitValue = Math.min(300, f.traitValue + (isUlt ? 120 : 80));
          f.lastCallout = isUlt ? "🪷 QWEN-72B MAX LOTUS!" : "🌬️ 100B FAN GALE!";
          f.calloutTimer = 42;
        }
        for (const [pyOff, kindVal] of [
          [46, "fan" as ProjectileKind],
          [78, isUlt ? ("qwen_hex" as ProjectileKind) : ("fan" as ProjectileKind)],
        ]) {
          newProjectiles.push({
            uid: nextUid++,
            owner: slot,
            kind: kindVal,
            x: f.x + f.facing * 26,
            y: pyOff,
            vx: f.facing * 7.2,
            vy: 0,
            damage: isUlt ? 42 : 32,
            shieldDmg: 16,
            color: "#818CF8",
            radius: 18,
            pierce: true,
            ttl: 85,
            hitsLeft: 2,
            hitCooldown: 0,
            isSuper: true,
          });
        }
      } else if (
        f.id === "M08" &&
        (f.attackKind === "super1" || f.attackKind === "super3") &&
        (f.attackFrame === 8 || (f.attackKind === "super3" && f.attackFrame === 18))
      ) {
        const isUlt = f.attackKind === "super3";
        if (f.attackFrame === 8) {
          f.kimiSymphonyTimer = isUlt ? 48 : 30;
          f.kimiMoonTimer = Math.max(f.kimiMoonTimer, isUlt ? 240 : 160);
          f.lastCallout = isUlt ? "🌙 2M MOON SYMPHONY!" : "🎵 LUNAR PRISM RAY!";
          f.calloutTimer = 42;
        }
        for (const [pyOff, kindVal] of [
          [44, "prism" as ProjectileKind],
          [76, isUlt ? ("kimi_moon" as ProjectileKind) : ("prism" as ProjectileKind)],
        ]) {
          newProjectiles.push({
            uid: nextUid++,
            owner: slot,
            kind: kindVal,
            x: f.x + f.facing * 26,
            y: pyOff,
            vx: f.facing * 7.5,
            vy: 0,
            damage: isUlt ? 44 : 32,
            shieldDmg: 16,
            color: "#38BDF8",
            radius: 18,
            pierce: true,
            ttl: 88,
            hitsLeft: 2,
            hitCooldown: 0,
            isSuper: true,
          });
        }
      } else if (
        f.id !== "H01" &&
        f.id !== "H02" &&
        f.id !== "H03" &&
        f.id !== "H04" &&
        f.id !== "H05" &&
        f.id !== "H06" &&
        f.id !== "H07" &&
        f.id !== "H08" &&
        f.id !== "H09" &&
        f.id !== "M01" &&
        f.id !== "M02" &&
        (f.attackKind === "super1" || f.attackKind === "super3") &&
        (f.attackFrame === 8 || (f.attackKind === "super3" && f.attackFrame === 20))
      ) {
        const isUlt = f.attackKind === "super3";
        // Ranged fighters unleash themed 3-way pixel projectile barrages
        for (const [pyOff, spdMult] of [
          [38, 1.08],
          [62, 1.2],
          [86, 0.96],
        ]) {
          newProjectiles.push({
            uid: nextUid++,
            owner: slot,
            kind: spec.projKind,
            x: f.x + f.facing * 30,
            y: pyOff,
            vx: f.facing * (Math.max(6.2, spec.projSpeed) * spdMult),
            vy: spec.projKind === "sink" ? 2.4 : 0,
            damage: isUlt ? 32 : 24,
            shieldDmg: 12,
            color: spec.accent,
            radius: 16,
            pierce: false,
            ttl: 85,
            hitsLeft: 1,
            hitCooldown: 0,
            isSuper: true,
          });
        }
      } else if (f.attackKind === "specD" && f.id === "H01" && f.attackFrame === 4) {
        if (f.worktree) {
          // GIT MERGE! Free instant teleport to Worktree shadow + merge slash!
          f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, ttl: 12, tint: "#36F2D1" });
          f.x = clampStageX(f.worktree.x);
          f.y = 0;
          f.vx = 0;
          f.vy = 0;
          f.facing = opp.x >= f.x ? 1 : -1;
          f.worktree = null;
          f.mergeStrike = true;
          f.lastCallout = "GIT MERGE!";
          f.calloutTimer = 32;
          newSparks.push({ uid: nextUid++, x: f.x, y: 54, color: "#36F2D1", kind: "parry", frame: 0, maxFrames: 14 });
        } else if (f.traitValue >= 100 && f.traitLockTimer === 0) {
          f.traitValue -= 100;
          if (f.traitValue <= 0) {
            f.traitValue = 0;
            f.traitLockTimer = 72;
          }
          f.worktree = { x: clampStageX(f.x), y: 0, facing: f.facing, ttl: 300, slashTimer: 0 };
          f.vx = -f.facing * 5.0;
          f.vy = 3.0;
          f.y = Math.max(2, f.y);
          f.lastCallout = "WORKTREE!";
          f.calloutTimer = 30;
          newSparks.push({ uid: nextUid++, x: f.worktree.x, y: 52, color: "#52FFD8", kind: "light", frame: 0, maxFrames: 12 });
        } else {
          f.vx = -f.facing * 4.2;
          f.vy = 2.4;
          f.y = Math.max(2, f.y);
          f.lastCallout = "429 QUOTA!";
          f.calloutTimer = 28;
        }
      } else if (f.attackKind === "specD" && f.id === "M06" && f.attackFrame === 6) {
        const fullHeal = f.healCooldown === 0;
        if (fullHeal) f.healCooldown = 150;
        f.hp = Math.min(f.maxHp, f.hp + (fullHeal ? 52 : 16));
        f.shield = Math.min(MAX_SHIELD, f.shield + (fullHeal ? 28 : 10));
        f.meter = Math.min(MAX_METER, f.meter + (fullHeal ? 26 : 10));
        f.doubaoDroolTimer = 54;
        f.doubaoVoiceTimer = Math.max(f.doubaoVoiceTimer, 110);
        f.traitValue = Math.min(300, f.traitValue + 45);
        f.lastCallout = fullHeal ? "🤤 嘴馋流口水·吸溜 +HP!" : "🤤 吸溜回盾!";
        f.calloutTimer = 42;
        newSparks.push({ uid: nextUid++, x: f.x, y: f.y + 62, color: "#38E0FF", kind: "parry", frame: 0, maxFrames: 18 });
      } else if (f.attackKind === "specD" && f.id === "M06" && f.attackFrame === 10) {
        newProjectiles.push({
          uid: nextUid++,
          owner: slot,
          kind: "drool_drop",
          x: f.x + f.facing * 20,
          y: f.y + 52,
          vx: f.facing * 5.2,
          vy: -0.6,
          damage: 28,
          shieldDmg: 16,
          color: "#38E0FF",
          radius: 14,
          pierce: false,
          ttl: 28,
          hitsLeft: 1,
          hitCooldown: 0,
          isSuper: false,
        });
      } else if (f.attackKind === "specD" && f.id !== "H01" && f.attackFrame === 6) {
        if (spec.downKind === "heal_rice") {
          const fullHeal = f.healCooldown === 0;
          if (fullHeal && f.id === "M05") f.healCooldown = 150;
          f.hp = Math.min(f.maxHp, f.hp + (f.id === "M05" ? (fullHeal ? 65 : 18) : 35));
          f.shield = Math.min(MAX_SHIELD, f.shield + (fullHeal ? 24 : 10));
          f.meter = Math.min(MAX_METER, f.meter + (fullHeal ? 22 : 10));
          if (f.id === "M05") {
            f.dafeiyuRiceTimer = 42;
            f.dafeiyuThinkTimer = Math.max(f.dafeiyuThinkTimer, 120);
            f.traitValue = Math.min(300, f.traitValue + 45);
          }
          f.lastCallout = f.id === "M05" ? (fullHeal ? "🍚 干白饭 +65HP!" : "🍚 续杯回盾!") : "暖心回复!";
          f.calloutTimer = 36;
          newSparks.push({ uid: nextUid++, x: f.x, y: f.y + 62, color: "#7CFF9B", kind: "parry", frame: 0, maxFrames: 16 });
        } else if (f.id === "H05" && f.attackKind === "specD") {
          if (f.wufengTimer > 0 && f.attackFrame === 7) {
            f.shield = Math.min(MAX_SHIELD, f.shield + 25);
            f.traitValue = Math.min(300, f.traitValue + 45);
            f.lastCallout = "OPEN SOURCE SHOCK!";
            f.calloutTimer = 32;
            newSparks.push({ uid: nextUid++, x: f.x, y: 48, color: "#38BDF8", kind: "parry", frame: 0, maxFrames: 16 });
          }
        } else if (spec.downKind === "charge") {
          f.meter = Math.min(MAX_METER, f.meter + (f.id === "H03" ? 36 : f.id === "H06" ? 24 : 42));
          if (f.id === "H03") {
            f.traitValue = Math.min(300, f.traitValue + 100);
            f.lastCallout = "AGI IS NEAR 🍓!";
          } else if (f.id === "H06") {
            f.traitValue = Math.min(300, f.traitValue + 35);
            f.armorHits = 2;
            f.waferShieldTimer = 20;
            f.lastCallout = "BLACKWELL SHIELD!";
          } else if (f.id === "H08") {
            f.traitValue = Math.min(300, f.traitValue + 90);
            f.armorHits = 1;
            f.xTweetTimer = 54;
            f.xHardcoreTimer = 240;
            f.lastCallout = "3AM 𝕏 POSTED!";
          } else {
            f.armorHits = 1;
            f.lastCallout = "3AM TWEET!";
          }
          f.calloutTimer = 36;
          newSparks.push({ uid: nextUid++, x: f.x, y: f.y + 54, color: spec.accent, kind: "parry", frame: 0, maxFrames: 16 });
        } else if (spec.downKind === "seal_trap") {
          newProjectiles.push({
            uid: nextUid++,
            owner: slot,
            kind: f.id === "M07" ? "qwen_hex" : spec.projKind,
            x: clampStageX(f.x + f.facing * 72),
            y: 12,
            vx: 0,
            vy: 0,
            damage: f.id === "M07" ? 78 : 68,
            shieldDmg: 28,
            color: spec.accent,
            radius: f.id === "M07" ? 30 : 22,
            pierce: false,
            ttl: 180,
            isTrap: true,
            hitsLeft: 1,
            hitCooldown: 0,
            isSuper: false,
          });
          if (f.id === "M07") {
            f.qwenScreenTimer = 42;
            f.qwenMaxTimer = Math.max(f.qwenMaxTimer, 110);
            f.traitValue = Math.min(300, f.traitValue + 45);
          }
          f.lastCallout = f.id === "H04" ? "封号印·禁!" : f.id === "M07" ? "🌸 青莲封印阵!" : "阵法布设!";
          f.calloutTimer = 32;
        } else if (spec.downKind === "feint_hop") {
          f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, ttl: 12, tint: spec.accent });
          if (f.id === "M08") {
            f.invulnTimer = Math.max(f.invulnTimer, 16);
            f.kimiBookmarkTimer = 38;
            f.kimiMoonTimer = Math.max(f.kimiMoonTimer, 120);
            f.traitValue = Math.min(300, f.traitValue + 50);
          } else if (f.id === "M03") {
            f.geminiSearchTimer = 38;
            f.traitValue = Math.min(300, f.traitValue + 40);
          }
          f.x = clampStageX(opp.x - opp.facing * 48);
          f.y = 42;
          f.vy = -1.5;
          f.facing = opp.x >= f.x ? 1 : -1;
          if (f.id === "M03" || f.id === "M08") {
            newProjectiles.push({
              uid: nextUid++,
              owner: slot,
              kind: f.id === "M03" ? "star4" : "prism",
              x: f.x + f.facing * 18,
              y: f.y + 38,
              vx: f.facing * 6.8,
              vy: -1.4,
              damage: 42,
              shieldDmg: 16,
              color: spec.accent,
              radius: 14,
              pierce: false,
              ttl: 65,
              hitsLeft: 1,
              hitCooldown: 0,
              isSuper: false,
            });
          }
          f.lastCallout = f.id === "M08" ? "🔖 2M BOOKMARK WARP!" : f.id === "M03" ? "🔍 GOOGLE SEARCH CROSS-UP!" : "CROSS-UP!";
          f.calloutTimer = 32;
        }
      }

      if (f.attackFrame >= f.attackTotal) {
        f.attackKind = null;
        f.multiHitMask = 0;
        f.counterActive = false;
        f.mergeStrike = false;
        f.armorHits = 0;
        doneTimer = true;
      }
    } else if (st === "dash" || st === "block" || st === "hitstun" || st === "knockdown" || st === "dizzy429") {
      f.stunTimer -= 1;
      if (f.stunTimer <= 0) {
        doneTimer = true;
        if (st === "hitstun" && f.y === 0) {
          opp.comboCount = 0;
          opp.comboDamage = 0;
        }
        if (st === "knockdown") {
          f.wakeupInvuln = 18; // Wake-up invulnerability!
        }
        if (st === "dizzy429") f.shield = MAX_SHIELD;
      }
    }

    // Apply physics (x, y, gravity) & ground landing / knockdown bounce!
    const wasAir = f.y > 0;
    f.x = clampStageX(f.x + f.vx);
    if (f.y > 0 || f.vy !== 0) {
      f.y += f.vy;
      f.vy -= GRAVITY;
      if (f.y <= 0) {
        f.y = 0;
        f.vy = 0;
        f.jumpsUsed = 0;
        if (wasAir) {
          if (st === "hitstun" && f.knockedAir) {
            f.knockedAir = false;
            f.stunTimer = 16;
            opp.comboCount = 0;
            opp.comboDamage = 0;
            knockdownNow = true;
            if (f.id === "H03") {
              f.traitValue = Math.max(0, f.traitValue - 100);
              f.lastCallout = "BOARD FIRED!";
              f.calloutTimer = 36;
            }
            screenShake = Math.max(screenShake, 5);
            sfx.block += 1;
            newDust.push({ uid: nextUid++, x: f.x, y: 0, big: true, frame: 0, maxFrames: 20 });
          } else if (st === "attack" && (f.attackKind === "airKick" || f.attackKind === "airSpec")) {
            const wasWufengDive = f.id === "H05" && f.attackKind === "airSpec" && f.wufengTimer > 0;
            f.attackKind = null;
            f.multiHitMask = 0;
            f.counterActive = false;
            f.mergeStrike = false;
            f.armorHits = 0;
            doneTimer = true;
            f.landingLag = 4;
            newDust.push({ uid: nextUid++, x: f.x, y: 0, big: wasWufengDive, frame: 0, maxFrames: wasWufengDive ? 20 : 14 });
            if (wasWufengDive) {
              for (const dirSign of [-1, 1] as const) {
                newProjectiles.push({
                  uid: nextUid++,
                  owner: slot,
                  kind: "kline",
                  x: clampStageX(f.x + dirSign * 18),
                  y: 26,
                  vx: dirSign * 6.4,
                  vy: 0,
                  damage: 36,
                  shieldDmg: 14,
                  color: "#38BDF8",
                  radius: 14,
                  pierce: false,
                  ttl: 44,
                  hitsLeft: 1,
                  hitCooldown: 0,
                  isSuper: false,
                });
              }
              screenShake = Math.max(screenShake, 7);
              sfx.crush += 1;
            }
          } else {
            if (st !== "ko" && st !== "hitstun") f.landingLag = 4;
            newDust.push({ uid: nextUid++, x: f.x, y: 0, big: false, frame: 0, maxFrames: 14 });
          }
        }
      }
    }

    const landed = f.y === 0;
    const nextF = fighterMachine.step(f, {
      resetRound: false,
      koNow: f.hp <= 0,
      dizzyNow: false,
      hitNow: false,
      knockdownNow,
      blockNow: false,
      dashNow,
      attackNow,
      jumpNow,
      crouchHold: pad.down && landed,
      walkInput: walkInput && landed,
      landed,
      doneTimer,
    });
    const nextSt = fighterMachine.state(nextF);
    nextF.stateFrames = nextSt === st && !attackNow ? f.stateFrames + 1 : 0;
    fs[slot] = nextF;
  }

  // Push-box separation (allow Flash-Step dashes to phase cleanly past opponents!)
  const dashingAny = fighterMachine.state(fs[0]) === "dash" || fighterMachine.state(fs[1]) === "dash";
  const sepDist = 34;
  const gap = fs[1].x - fs[0].x;
  if (!dashingAny && Math.abs(gap) < sepDist && Math.abs(fs[0].y - fs[1].y) < 48) {
    const push = (sepDist - Math.abs(gap)) * 0.5;
    const sign = gap >= 0 ? 1 : -1;
    fs[0].x = clampStageX(fs[0].x - sign * push);
    fs[1].x = clampStageX(fs[1].x + sign * push);
  }

  const triggerH04DStrike = (atk: FighterRuntime, def: FighterRuntime, amount: number, blocked: boolean) => {
    if (atk.id !== "H04D" || amount <= 0) return;
    if (atk.traitValue >= 3) {
      const extraHp = blocked ? 24 : 55;
      def.hp = blocked ? Math.max(1, def.hp - extraHp) : Math.max(0, def.hp - extraHp);
      def.shield = Math.max(0, def.shield - 28);
      def.meter = Math.max(0, def.meter - 40);
      atk.meter = Math.min(MAX_METER, atk.meter + 20);
      def.banNoticeTimer = Math.max(def.banNoticeTimer, 54);
      atk.strikeBanTimer = 46;
      atk.traitValue = 0;
      atk.lastCallout = "ACCOUNT SUSPENDED!";
      atk.calloutTimer = 46;
      sfx.break429 += 1;
      screenShake = Math.max(screenShake, 10);
      newSparks.push({ uid: nextUid++, x: def.x, y: def.y + 60, color: "#FF2A55", kind: "burst", frame: 0, maxFrames: 22 });
    } else {
      atk.traitValue = Math.min(3, atk.traitValue + amount);
      atk.lastCallout = atk.traitValue >= 3 ? "STRIKE 3/3 BAN!" : "STRIKE +1!";
      atk.calloutTimer = 26;
    }
  };

  // Helper to apply hit/block resolution onto defender
  const resolveHit = (
    atkSlot: 0 | 1,
    rawDmg: number,
    shieldDmg: number,
    hitstunF: number,
    blockstunF: number,
    pushX: number,
    launchY: number,
    opts: { low?: boolean; overhead?: boolean; grab?: boolean; isSuper?: boolean; isCrush?: boolean; keepInCombo?: boolean; strikeGain?: number }
  ) => {
    const atk = fs[atkSlot];
    const defSlot = atkSlot === 0 ? 1 : 0;
    const def = fs[defSlot];
    const atkSpec = FIGHTERS[atk.id];
    const defSpec = FIGHTERS[def.id];
    const defState = fighterMachine.state(def);

    if (def.invulnTimer > 0 || def.wakeupInvuln > 0 || defState === "ko" || defState === "knockdown") return false;

    // Defender Counter Stance (`[↓U]` counter parry / H02 Guardrail Verify / H04 Polite Refusal)!
    if (def.counterActive) {
      def.counterActive = false;
      def.invulnTimer = 18;
      def.meter = Math.min(MAX_METER, def.meter + 35);
      if (def.id === "H02") {
        def.traitValue = Math.min(4, def.traitValue + 2);
        const healAmt = Math.round(Math.max(0, def.trailHp - def.hp) * 0.4);
        def.hp = Math.min(def.maxHp, def.hp + healAmt);
        def.lastCallout = "VERIFIED ✓ +2 BOT!";
      } else if (def.id === "H04") {
        def.traitValue = Math.min(100, def.traitValue + 25);
        def.politeRefusalTimer = 54;
        def.lastCallout = "I APOLOGIZE! P(doom)+25%";
      } else if (def.id === "H04D") {
        def.shadowStepTimer = 48;
        def.lastCallout = "NO MORE APOLOGIES!";
      } else if (def.id === "H05") {
        def.traitValue = Math.min(300, def.traitValue + 100);
        def.serverBusyTimer = 60;
        def.lastCallout = "SERVER BUSY! +100";
      } else if (def.id === "H07") {
        def.traitValue = Math.min(300, def.traitValue + 65);
        def.diamondFlashTimer = 48;
        def.lastCallout = "💍 DIAMOND BLIND!";
      } else if (def.id === "H09") {
        def.traitValue = Math.min(300, def.traitValue + 65);
        def.raybanFlashTimer = 48;
        def.lastCallout = "🕶 HEY META, CLIP THAT!";
      } else if (def.id === "M01") {
        def.traitValue = Math.min(300, def.traitValue + 80);
        def.lazySighTimer = 50;
        def.lastCallout = "🍵 LAZY SIGH!";
      } else if (def.id === "M02") {
        def.traitValue = Math.min(300, def.traitValue + 65);
        def.redCardTimer = 52;
        def.lastCallout = "⊘ RED CARD!";
      } else if (def.id === "M04") {
        def.traitValue = Math.min(300, def.traitValue + 65);
        def.grokSmirkTimer = 50;
        def.grokSpicyTimer = Math.max(def.grokSpicyTimer, 110);
        def.lastCallout = "🦇 SPICY COUNTER!";
      } else {
        def.lastCallout = "COUNTER!";
      }
      def.calloutTimer = 42;
      if (def.id === "H05" || def.id === "H07" || def.id === "H09" || def.id === "M02") {
        const cDmg = def.id === "H09" ? 54 : def.id === "H07" ? 52 : def.id === "M02" ? 38 : 55;
        atk.hp = Math.max(0, atk.hp - cDmg);
        atk.stunTimer = def.id === "M02" ? 32 : def.id === "H09" ? 30 : def.id === "H07" ? 30 : 40;
        atk.knockedAir = false;
        atk.vx = -atk.facing * (def.id === "H07" ? 3.0 : def.id === "H09" ? 2.8 : def.id === "M02" ? 2.0 : 2.2);
        atk.vy = 0;
        if (def.id === "M02") {
          newProjectiles.push({
            uid: nextUid++,
            owner: defSlot,
            kind: "giant_tome",
            x: clampStageX(atk.x),
            y: 210,
            vx: 0,
            vy: -5.2,
            gravity: 0.36,
            isAirdrop: true,
            damage: 34,
            shieldDmg: 22,
            color: "#F97316",
            radius: 22,
            pierce: false,
            ttl: 70,
            hitsLeft: 1,
            hitCooldown: 0,
            isSuper: false,
          });
        }
      } else {
        if (def.id === "M04" || def.id === "H04D") {
          if (def.id === "H04D") {
            def.afterimages.push(
              { x: def.x, y: def.y, facing: def.facing, ttl: 12, tint: "#FF2A55" },
              { x: clampStageX((def.x + atk.x) * 0.5), y: def.y, facing: def.facing, ttl: 10, tint: "#9E1038" }
            );
          }
          def.x = clampStageX(atk.x - atk.facing * 44);
          def.facing = atk.x >= def.x ? 1 : -1;
          if (def.id === "H04D") {
            def.afterimages.push({ x: def.x, y: def.y, facing: def.facing, ttl: 12, tint: "#FF2A55" });
          }
        }
        atk.hp = Math.max(0, atk.hp - (def.id === "H04" ? 65 : def.id === "M01" ? 64 : def.id === "M04" ? 58 : 72));
        if (def.id === "H04D") {
          atk.meter = Math.max(0, atk.meter - 30);
          atk.banNoticeTimer = Math.max(atk.banNoticeTimer, 42);
          if (def.traitValue >= 3) {
            atk.hp = Math.max(0, atk.hp - 55);
            atk.shield = Math.max(0, atk.shield - 28);
            atk.meter = Math.max(0, atk.meter - 40);
            def.meter = Math.min(MAX_METER, def.meter + 20);
            def.strikeBanTimer = 46;
            def.traitValue = 0;
            def.lastCallout = "ACCOUNT SUSPENDED!";
            def.calloutTimer = 46;
            sfx.break429 += 1;
          } else {
            def.traitValue = Math.min(3, def.traitValue + 1);
          }
        }
        atk.stunTimer = 32;
        atk.knockedAir = true;
        atk.vx = -atk.facing * (def.id === "M01" || def.id === "M04" ? 8.0 : 7.5);
        atk.vy = 5.6;
        atk.y = Math.max(2, atk.y);
      }
      atk.attackKind = null;
      atk.hitShudder = 8;
      fs[atkSlot] = fighterMachine.step(atk, {
        resetRound: false, koNow: atk.hp <= 0, dizzyNow: false, hitNow: atk.hp > 0, knockdownNow: false,
        blockNow: false, dashNow: false, attackNow: false, jumpNow: false,
        crouchHold: false, walkInput: false, landed: false, doneTimer: false,
      });
      sfx.parry += 1;
      hitstop = Math.max(hitstop, 10);
      screenShake = 9;
      newSparks.push({ uid: nextUid++, x: def.x + def.facing * 20, y: def.y + 58, color: defSpec.accent, kind: "parry", frame: 0, maxFrames: 18 });
      return true;
    }

    // H06 Jensen 12-inch Blackwell Wafer Shield absorb ("Buy More, Save More!")
    if (def.id === "H06" && def.waferShieldTimer > 0 && !opts.grab) {
      def.waferShieldTimer = Math.max(0, def.waferShieldTimer - 6);
      def.armorHits = Math.max(0, def.armorHits - 1);
      def.hp = Math.max(1, def.hp - Math.round(rawDmg * 0.2));
      def.meter = Math.min(MAX_METER, def.meter + 28);
      def.traitValue = Math.min(300, def.traitValue + 100);
      def.lastCallout = "BUY MORE SAVE MORE!";
      def.calloutTimer = 38;
      if (Math.abs(atk.x - def.x) < 95) {
        atk.vx = -atk.facing * 4.5;
      }
      sfx.parry += 1;
      hitstop = Math.max(hitstop, 5);
      newSparks.push({ uid: nextUid++, x: def.x + def.facing * 18, y: def.y + 56, color: "#76B900", kind: "parry", frame: 0, maxFrames: 14 });
      return true;
    }

    // Can defender block (`Shift` dedicated Guard OR Hold-Back; `S + Guard` crouches)?
    const defPad = pads[defSlot];
    const holdingBack = (def.facing === 1 && defPad.left) || (def.facing === -1 && defPad.right);
    const wantGuard = defPad.guard || holdingBack;
    const isCrouchGuard = defState === "crouch" || (defPad.down && def.y === 0);
    const canBlockState = defState === "idle" || defState === "walk" || defState === "crouch" || defState === "block";
    const guardValid =
      !opts.grab &&
      canBlockState &&
      wantGuard &&
      !(opts.low && !isCrouchGuard) &&
      !(opts.overhead && isCrouchGuard);

    if (guardValid) {
      if ((atk.id === "H04" || atk.id === "H04D") && atk.attackKind === "super1") {
        def.silenceTimer = Math.max(def.silenceTimer, atk.id === "H04D" ? 150 : 120);
        def.banNoticeTimer = 54;
        if (atk.id === "H04") {
          atk.traitValue = Math.min(100, atk.traitValue + 8);
        }
      }
      if ((opts.strikeGain ?? 0) > 0) {
        triggerH04DStrike(atk, def, opts.strikeGain!, true);
      }
      if (def.blockHoldFrames <= 6) {
        def.meter = Math.min(MAX_METER, def.meter + 24);
        def.shield = Math.min(MAX_SHIELD, def.shield + 12);
        if (def.id === "H02") {
          def.traitValue = Math.min(4, def.traitValue + 1);
        } else if (def.id === "H04") {
          def.traitValue = Math.min(100, def.traitValue + 6);
        } else if (def.id === "H05") {
          def.traitValue = Math.min(300, def.traitValue + 20);
        } else if (def.id === "H06") {
          def.traitValue = Math.min(300, def.traitValue + 25);
        }
        def.stunTimer = 6;
        def.lastCallout = "JUST DEFEND!";
        def.calloutTimer = 36;
        sfx.parry += 1;
        hitstop = Math.max(hitstop, 7);
        newSparks.push({ uid: nextUid++, x: def.x + def.facing * 18, y: def.y + 56, color: "#68F0FF", kind: "parry", frame: 0, maxFrames: 16 });
      } else {
        const isH5PtxBypass = atk.id === "H05" && atk.attackKind === "specF" && atk.wufengTimer === 0;
        const isH5WufengCrush = atk.id === "H05" && atk.attackKind === "specF" && atk.wufengTimer > 0;
        const chip = isH5PtxBypass ? Math.round(rawDmg * 0.35) : opts.isSuper ? Math.round(rawDmg * 0.14) : 3;
        def.hp = Math.max(1, def.hp - chip);
        def.shield = isH5WufengCrush ? 0 : def.shield - (isH5PtxBypass ? Math.round(shieldDmg * 1.4) : shieldDmg);
        def.vx = atk.facing * (pushX * 0.65);
        if (isH5PtxBypass) {
          atk.lastCallout = "PTX BYPASS!";
          atk.calloutTimer = 28;
        }
        if (def.id === "H04") {
          def.traitValue = Math.min(100, def.traitValue + 6);
        } else if (def.id === "H06") {
          def.traitValue = Math.min(300, def.traitValue + 12);
        }

        if (def.shield <= 0) {
          def.shield = 0;
          def.stunTimer = 86;
          def.lastCallout = isH5WufengCrush ? "$5.5M GUARD CRUSH!" : "429 BREAK!";
          def.calloutTimer = 86;
          fs[defSlot] = fighterMachine.step(def, {
            resetRound: false, koNow: false, dizzyNow: true, hitNow: false, knockdownNow: false,
            blockNow: false, dashNow: false, attackNow: false, jumpNow: false,
            crouchHold: false, walkInput: false, landed: true, doneTimer: false,
          });
          sfx.break429 += 1;
          hitstop = Math.max(hitstop, 12);
          screenShake = 11;
          newSparks.push({ uid: nextUid++, x: def.x, y: def.y + 62, color: "#FF4258", kind: "burst", frame: 0, maxFrames: 22 });
          return true;
        }

        def.stunTimer = blockstunF;
        def.guardVisual = isCrouchGuard ? 2 : 1;
        def.stateFrames = 0;
        fs[defSlot] = fighterMachine.step(def, {
          resetRound: false, koNow: false, dizzyNow: false, hitNow: false, knockdownNow: false,
          blockNow: true, dashNow: false, attackNow: false, jumpNow: false,
          crouchHold: false, walkInput: false, landed: true, doneTimer: false,
        });
        sfx.block += 1;
        hitstop = Math.max(hitstop, 4);
        newSparks.push({ uid: nextUid++, x: def.x + def.facing * 16, y: def.y + 54, color: "#8EC8FF", kind: "block", frame: 0, maxFrames: 12 });
      }
      return true;
    }

    // Super-armor absorb check
    if (def.armorHits > 0 && !opts.isSuper && !opts.grab) {
      def.armorHits -= 1;
      def.hp = Math.max(1, def.hp - Math.round(rawDmg * 0.45));
      def.lastCallout = "ARMOR!";
      def.calloutTimer = 24;
      sfx.block += 1;
      hitstop = Math.max(hitstop, 5);
      newSparks.push({ uid: nextUid++, x: def.x, y: def.y + 56, color: "#FFD458", kind: "parry", frame: 0, maxFrames: 12 });
      return true;
    }

    // Clean HIT! (Damage Proration + Hitstun Decay + Anti-Infinite Blowback)
    const comboScale = Math.max(0.28, 1.0 - atk.comboCount * 0.1);
    const superScale = Math.max(0.45, 0.92 - atk.comboCount * 0.06);
    const awakenMult =
      atk.awakenedTimer > 0 || atk.wufengTimer > 0
        ? 1.22
        : atk.ultramanTimer > 0 ||
          (atk.id === "H07" && atk.amdYesTimer > 0) ||
          (atk.id === "M01" && atk.dragonCotTimer > 0) ||
          (atk.id === "M02" && atk.claudeSanctuaryTimer > 0) ||
          (atk.id === "M03" && atk.geminiUltraTimer > 0) ||
          (atk.id === "M04" && atk.grokSpicyTimer > 0) ||
          (atk.id === "M05" && atk.dafeiyuThinkTimer > 0) ||
          (atk.id === "M06" && atk.doubaoVoiceTimer > 0) ||
          (atk.id === "M07" && atk.qwenMaxTimer > 0) ||
          (atk.id === "M08" && atk.kimiMoonTimer > 0)
        ? 1.18
        : (atk.id === "H08" && atk.xHardcoreTimer > 0) || (atk.id === "H09" && atk.zuckChainTimer > 0)
        ? 1.12
        : 1.0;
    const h3BerryBonus =
      atk.id === "H03" && atk.attackKind === "super3" ? Math.floor(atk.traitValue / 100) * 8 : 0;
    const h4AslBonus =
      atk.id === "H04" && atk.attackKind === "super3"
        ? Math.round(atk.traitValue * 0.12)
        : atk.id === "H04D" && atk.attackKind === "super3"
        ? Math.round(atk.traitValue * 12)
        : 0;
    const h7UltBonus = atk.id === "H07" && atk.attackKind === "super3" ? 5 : 0;
    const h5PtxDmg = atk.id === "H05" && atk.attackKind === "specF" ? (atk.wufengTimer > 0 ? 88 : 68) : rawDmg;
    const finalDmg = Math.max(
      6,
      Math.round((h5PtxDmg + h3BerryBonus + h4AslBonus + h7UltBonus) * atkSpec.atkMult * awakenMult * (opts.isSuper ? superScale : comboScale))
    );

    def.hp = Math.max(0, def.hp - finalDmg);
    if (atk.id === "M04" && atk.grokSpicyTimer > 0) {
      atk.hp = Math.min(atk.maxHp, atk.hp + Math.round(finalDmg * 0.16));
    }
    if ((opts.strikeGain ?? 0) > 0) {
      triggerH04DStrike(atk, def, opts.strikeGain!, false);
    }
    const isKo = def.hp <= 0;
    const interruptedSamHype = def.id === "H03" && def.attackKind === "specD";
    def.attackKind = null;
    def.multiHitMask = 0;
    def.counterActive = false;
    if (interruptedSamHype) {
      def.traitValue = Math.max(0, def.traitValue - 100);
      def.lastCallout = "BOARD FIRED!";
      def.calloutTimer = 36;
    }
    if ((atk.id === "H04" || atk.id === "H04D") && atk.attackKind === "super1") {
      def.silenceTimer = Math.max(def.silenceTimer, atk.id === "H04D" ? 150 : 180);
      def.banNoticeTimer = 54;
      if (atk.id === "H04") {
        atk.traitValue = Math.min(100, atk.traitValue + 12);
        def.lastCallout = "ACCOUNT DISABLED!";
      } else {
        def.lastCallout = "REGION BLOCKED!";
      }
      def.calloutTimer = 40;
    }

    const effectiveHitstun = Math.max(6, Math.round(hitstunF * Math.max(0.42, 1.0 - atk.comboCount * 0.09)));
    const effectivePush = pushX * (1 + Math.min(0.9, atk.comboCount * 0.08));
    const comboLimit = opts.isSuper ? 9 : 6;
    const forceBlowback = !isKo && atk.comboCount >= comboLimit;

    if (forceBlowback) {
      def.knockedAir = true;
      def.vx = atk.facing * Math.max(7.4, effectivePush);
      def.vy = 5.4;
      def.y = Math.max(4, def.y);
      def.stunTimer = 18;
      def.invulnTimer = 28;
    } else {
      def.stunTimer = effectiveHitstun;
      def.vx = atk.facing * effectivePush;

      if (!opts.keepInCombo && (launchY > 0 || def.y > 0)) {
        def.knockedAir = launchY >= 3.6;
        def.vy = launchY > 0 ? launchY : 3.2;
        def.y = Math.max(2, def.y);
      } else if (opts.keepInCombo && def.y > 0) {
        def.vy = Math.max(def.vy, 2.2);
      }

      // Wall-splat bonus on Overclock Crush near stage edges!
      const nearWall = def.x <= STAGE_LEFT + 32 || def.x >= STAGE_RIGHT - 32;
      if (opts.isCrush && nearWall) {
        def.vy = 7.6;
        def.y = Math.max(4, def.y);
        def.knockedAir = true;
        def.stunTimer = 48;
        atk.lastCallout = "WALL CRUSH!";
        atk.calloutTimer = 38;
        if (s.stageIdx === 0 && def.x >= STAGE_RIGHT - 40) {
          wallResetFlash = 36;
        }
      }
    }

    atk.comboCount += 1;
    atk.comboDamage += finalDmg;
    atk.comboHitPop = 12;
    atk.meter = Math.min(MAX_METER, atk.meter + (opts.isSuper ? 0 : 18));
    if (atk.id === "H01" && !opts.isSuper && atk.traitLockTimer === 0) {
      atk.traitValue = Math.min(300, atk.traitValue + 18);
    }
    if (atk.id === "H02" && (atk.attackKind === "specF" || atk.attackKind === "crush")) {
      atk.traitValue = Math.min(4, atk.traitValue + 1);
    }
    if (atk.id === "H05" && !opts.isSuper) {
      atk.traitValue = Math.min(300, atk.traitValue + 16);
    }
    if ((atk.id === "H06" || atk.id === "H07" || atk.id === "H08" || atk.id === "M01" || atk.id === "M02") && atk.attackKind === "specF") {
      atk.traitValue = Math.min(300, atk.traitValue + 22);
    }
    if (atk.id === "H09" && atk.attackKind === "specF") {
      atk.traitValue = Math.min(300, atk.traitValue + 35);
    }
    if (atk.id === "M06" && atk.attackKind === "specF") {
      def.x = clampStageX(def.x - atk.facing * 12);
    }
    if ((atk.id === "M03" || atk.id === "M04" || atk.id === "M05" || atk.id === "M06" || atk.id === "M07" || atk.id === "M08") && !opts.isSuper) {
      atk.traitValue = Math.min(300, atk.traitValue + 18);
    }
    def.meter = Math.min(MAX_METER, def.meter + 10);
    if (def.id === "H06") def.meter = Math.min(MAX_METER, def.meter + 6);

    const hsF = isKo ? 18 : opts.isSuper || rawDmg >= 62 ? 8 : 4;
    def.hitShudder = hsF;

    fs[defSlot] = fighterMachine.step(def, {
      resetRound: false,
      koNow: isKo,
      dizzyNow: false,
      hitNow: !isKo,
      knockdownNow: false,
      blockNow: false,
      dashNow: false,
      attackNow: false,
      jumpNow: false,
      crouchHold: false,
      walkInput: false,
      landed: def.y === 0,
      doneTimer: false,
    });

    if (isKo) {
      sfx.ko += 1;
      hitstop = 18;
      screenShake = 14;
      newSparks.push({ uid: nextUid++, x: def.x, y: def.y + 56, color: "#FF5268", kind: "super", frame: 0, maxFrames: 26 });
    } else if (opts.isSuper || rawDmg >= 62) {
      sfx.hitHeavy += 1;
      hitstop = Math.max(hitstop, opts.isSuper ? 7 : 7);
      screenShake = Math.max(screenShake, opts.isSuper ? 10 : 6);
      newSparks.push({
        uid: nextUid++,
        x: (atk.x + def.x) * 0.5,
        y: def.y + 56,
        color: atkSpec.accent,
        kind: opts.isSuper ? "super" : "heavy",
        frame: 0,
        maxFrames: opts.isSuper ? 18 : 14,
      });
    } else {
      sfx.hitLight += 1;
      hitstop = Math.max(hitstop, 4);
      screenShake = Math.max(screenShake, 3);
      newSparks.push({
        uid: nextUid++,
        x: (atk.x + def.x) * 0.5,
        y: def.y + 52,
        color: atkSpec.accent,
        kind: "light",
        frame: 0,
        maxFrames: 10,
      });
    }
    return true;
  };

  // Step 2: Exact Hitbox vs Hurtbox Collisions (with multi-hit cadence!)
  for (const slot of [0, 1] as const) {
    const atk = fs[slot];
    const def = fs[slot === 0 ? 1 : 0];
    if (fighterMachine.state(atk) !== "attack" || !atk.attackKind) continue;
    const allowMergeSlash = atk.id === "H01" && atk.attackKind === "specD" && atk.mergeStrike;
    if (atk.attackKind === "specN" || (atk.attackKind === "specD" && !allowMergeSlash)) continue;

    const md = MOVE_DATA[atk.attackKind];
    const spec = FIGHTERS[atk.id];
    const isGrab = atk.attackKind === "specF" && Boolean(spec.rushIsGrab);
    const moveMultiHits = getMoveMultiHits(atk, md);

    let hitSlotBit = 0;
    let isFinalMulti = true;
    if (moveMultiHits && !isGrab) {
      const mIdx = moveMultiHits.findIndex((mf) => atk.attackFrame >= mf && atk.attackFrame <= mf + 2);
      if (mIdx < 0) continue;
      hitSlotBit = 1 << mIdx;
      if ((atk.multiHitMask & hitSlotBit) !== 0) continue;
      isFinalMulti = mIdx === moveMultiHits.length - 1;
    } else {
      if (atk.moveHasHit) continue;
    }

    const activeHb = getActiveHitbox(atk);
    const defHurt = getHurtbox(def);
    if (!activeHb || !boxesOverlap(activeHb, defHurt)) continue;

    const keepInCombo = Boolean(moveMultiHits && !isGrab && !isFinalMulti);
    const hit = resolveHit(
      slot,
      isGrab ? 86 : md.damage,
      Math.round(md.shieldDmg * spec.shieldBreakMult),
      keepInCombo ? 24 : md.hitstun,
      md.blockstun,
      keepInCombo ? 1.8 : md.pushX,
      keepInCombo ? 0 : md.launchY,
      {
        low: md.hitLow || (atk.id === "M01" && atk.attackKind === "specF"),
        overhead: md.hitOverhead,
        grab: isGrab,
        isSuper: atk.attackKind === "super1" || atk.attackKind === "super3",
        isCrush: atk.attackKind === "crush",
        keepInCombo,
        strikeGain:
          atk.id === "H04D"
            ? atk.attackKind === "super1" && !atk.moveHasHit
              ? 2
              : atk.attackKind === "jab3" || atk.attackKind === "crush" || atk.attackKind === "sweep" || atk.attackKind === "antiAir"
              ? 1
              : 0
            : 0,
      }
    );
    if (hit) {
      atk.moveHasHit = true;
      if (hitSlotBit) atk.multiHitMask |= hitSlotBit;
      if (isGrab) {
        atk.lastCallout = atk.id === "H09" ? "TAKEDOWN!" : "BITE CRUNCH!";
        atk.calloutTimer = 34;
      }
    }
  }

  // H04 Dario Guardrail Crush / H04D 403 Geo-Block twin closing energy walls resolution!
  for (const slot of [0, 1] as const) {
    const atk = fs[slot];
    const def = fs[slot === 0 ? 1 : 0];
    if ((atk.id === "H04" || atk.id === "H04D") && atk.guardrailCrush && !atk.guardrailCrush.hitDone && atk.guardrailCrush.timer <= 14) {
      atk.guardrailCrush.hitDone = true;
      const isDark = atk.id === "H04D";
      const gcBox: BoxRect = { x: atk.guardrailCrush.x - (isDark ? 44 : 42), y: 0, w: isDark ? 88 : 84, h: isDark ? 124 : 120 };
      if (boxesOverlap(gcBox, getHurtbox(def))) {
        const landedGc = resolveHit(
          slot,
          isDark ? 66 : 64 + Math.round(atk.traitValue * 0.25),
          isDark ? 26 : 22,
          26,
          14,
          2.0,
          isDark ? 5.2 : 4.8,
          { strikeGain: isDark ? 1 : 0 }
        );
        if (landedGc) {
          if (isDark) {
            def.banNoticeTimer = Math.max(def.banNoticeTimer, 42);
          } else {
            atk.traitValue = Math.min(100, atk.traitValue + 10);
          }
        }
      }
    }
  }

  // Step 3: Projectile Movement, Projectile-vs-Projectile Clash & Hit Resolution
  const movedProjs: ProjectileEntity[] = [];
  for (const p of [...s.projectiles, ...newProjectiles]) {
    const age = (p.age ?? 0) + 1;
    let nvx = p.vx;
    let curStepVx = p.vx;
    if (p.kind === "claude_spark" && !p.isGoldenGateNode) {
      if (age >= 10 && age <= 19) {
        curStepVx = p.vx * 0.14;
      } else if (age === 20) {
        nvx = p.surgeVx ?? p.vx;
        curStepVx = nvx;
      }
    }
    if (p.kind === "kline" && !p.isSuper && age === 16) {
      nvx = Math.sign(p.vx || 1) * 5.2;
      curStepVx = nvx;
    }
    if (p.kind === "amd_wafer" && !p.isSuper && age === 20) {
      nvx = -Math.sign(p.vx || 1) * 6.4;
      curStepVx = nvx;
      newSparks.push({ uid: nextUid++, x: clampStageX(p.x), y: p.y, color: "#FACC15", kind: "parry", frame: 0, maxFrames: 12 });
      sfx.whiff += 1;
    }
    const nx = p.x + curStepVx;
    let ny = p.y + p.vy;
    let nvy =
      p.kind === "kline" && !p.isSuper && age === 16
        ? 4.2
        : p.kind === "amd_wafer" && !p.isSuper && age === 20
        ? 0.25
        : p.vy;
    let nextBounces = p.bouncesLeft;
    if (p.isGoldenGateNode && ny <= 16) {
      movedProjs.push({
        uid: p.uid,
        owner: p.owner,
        kind: "golden_gate",
        x: clampStageX(nx),
        y: 22,
        vx: 0,
        vy: 0,
        damage: 78 + Math.round(fs[p.owner].traitValue * 0.2),
        shieldDmg: 22,
        color: "#F05228",
        radius: 30,
        pierce: false,
        ttl: 24,
        hitsLeft: 1,
        hitCooldown: 0,
        isSuper: false,
        age: 0,
        isGoldenGateNode: false,
      });
      newDust.push({ uid: nextUid++, x: clampStageX(nx), y: 0, big: true, frame: 0, maxFrames: 18 });
      newSparks.push({ uid: nextUid++, x: clampStageX(nx), y: 22, color: "#E8825A", kind: "heavy", frame: 0, maxFrames: 14 });
      sfx.crush += 1;
      continue;
    } else if (p.isAirdrop) {
      nvy -= p.gravity ?? 0.17;
      if (ny <= 14) {
        const isSplashBombs =
          p.kind === "blackwell_nuke" ||
          p.kind === "mit_monolith" ||
          p.kind === "mi300x_chip" ||
          p.kind === "starship" ||
          p.kind === "dragon_pillar" ||
          p.kind === "giant_tome";
        if (isSplashBombs) {
          const defSlot = p.owner === 0 ? 1 : 0;
          const def = fs[defSlot];
          if (Math.abs(def.x - nx) < 44 && def.y < 38 && fighterMachine.state(def) !== "ko") {
            resolveHit(p.owner, p.damage, p.shieldDmg, 20, 14, 3.6, p.kind === "mit_monolith" ? 5.6 : 4.2, {
              isSuper: Boolean(p.isSuper),
            });
          }
          screenShake = Math.max(screenShake, 6);
          sfx.crush += 1;
        }
        newSparks.push({
          uid: nextUid++,
          x: clampStageX(nx),
          y: 16,
          color: p.color,
          kind: isSplashBombs ? "heavy" : "light",
          frame: 0,
          maxFrames: isSplashBombs ? 16 : 10,
        });
        newDust.push({
          uid: nextUid++,
          x: clampStageX(nx),
          y: 0,
          big: p.kind === "grokbot_app" || isSplashBombs,
          frame: 0,
          maxFrames: isSplashBombs ? 18 : 14,
        });
        continue;
      }
    } else if (p.kind === "potato" || p.kind === "sink") {
      nvy -= 0.34;
      if (ny <= 16) {
        if (nextBounces !== undefined) {
          if (nextBounces <= 0) continue;
          nextBounces -= 1;
        }
        ny = 16;
        nvy = p.kind === "potato" ? 4.2 : 2.2;
        if (p.kind === "sink") {
          newSparks.push({ uid: nextUid++, x: clampStageX(nx), y: 12, color: "#38E0FF", kind: "light", frame: 0, maxFrames: 12 });
          newDust.push({ uid: nextUid++, x: clampStageX(nx), y: 0, big: false, frame: 0, maxFrames: 12 });
        }
      }
    }
    const nt = p.ttl - 1;
    if (nt <= 0 || nx < STAGE_LEFT - 40 || nx > STAGE_RIGHT + 40) continue;
    movedProjs.push({
      ...p,
      x: nx,
      y: ny,
      vx: nvx,
      vy: nvy,
      age,
      ttl: nt,
      bouncesLeft: nextBounces,
      hitCooldown: Math.max(0, (p.hitCooldown ?? 0) - 1),
    });
  }

  // Check opposing projectile clashes!
  const canceledProjUids = new Set<number>();
  for (let i = 0; i < movedProjs.length; i++) {
    const a = movedProjs[i];
    if (a.isTrap || canceledProjUids.has(a.uid)) continue;
    for (let j = i + 1; j < movedProjs.length; j++) {
      const b = movedProjs[j];
      if (b.isTrap || a.owner === b.owner || canceledProjUids.has(b.uid)) continue;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (dist < a.radius + b.radius + 4) {
        if (!a.pierce || b.pierce) canceledProjUids.add(a.uid);
        if (!b.pierce || a.pierce) canceledProjUids.add(b.uid);
        sfx.parry += 1;
        newSparks.push({
          uid: nextUid++,
          x: (a.x + b.x) * 0.5,
          y: (a.y + b.y) * 0.5,
          color: "#FFD466",
          kind: "parry",
          frame: 0,
          maxFrames: 16,
        });
      }
    }
  }

  const activeProjs: ProjectileEntity[] = [];
  for (const p of movedProjs) {
    if (canceledProjUids.has(p.uid)) continue;
    const defSlot = p.owner === 0 ? 1 : 0;
    const def = fs[defSlot];
    const defHurt = getHurtbox(def);
    const pBox: BoxRect = { x: p.x - p.radius, y: p.y - p.radius, w: p.radius * 2, h: p.radius * 2 };
    if ((p.hitCooldown ?? 0) === 0 && boxesOverlap(pBox, defHurt) && fighterMachine.state(def) !== "ko") {
      if (p.groupId && def.lastProjGroupId === p.groupId) {
        newSparks.push({ uid: nextUid++, x: p.x, y: p.y, color: p.color, kind: "light", frame: 0, maxFrames: 8 });
        continue;
      }
      const consumed = resolveHit(p.owner, p.damage, p.shieldDmg, 19, 13, 3.8, p.isTrap || p.kind === "golden_gate" ? 6.0 : 0, {
        isSuper: Boolean(p.isSuper),
        strikeGain: p.kind === "crimson_spark" ? 1 : 0,
      });
      if (consumed) {
        if (p.groupId) def.lastProjGroupId = p.groupId;
        if (fs[p.owner].id === "H02" && p.kind === "potato") {
          fs[p.owner].traitValue = Math.min(4, fs[p.owner].traitValue + 1);
        } else if (fs[p.owner].id === "H03" && (p.kind === "orb_beam" || p.kind === "ultra_slash")) {
          fs[p.owner].traitValue = Math.min(300, fs[p.owner].traitValue + 55);
        } else if (fs[p.owner].id === "H04" && (p.kind === "claude_spark" || p.kind === "golden_gate")) {
          fs[p.owner].traitValue = Math.min(100, fs[p.owner].traitValue + 10);
        } else if (fs[p.owner].id === "H05" && (p.kind === "kline" || p.kind === "whale_wave" || p.kind === "mit_monolith")) {
          fs[p.owner].traitValue = Math.min(300, fs[p.owner].traitValue + 24);
        } else if (fs[p.owner].id === "H06" && (p.kind === "gpu_chip" || p.kind === "dgx_pan" || p.kind === "blackwell_nuke")) {
          fs[p.owner].traitValue = Math.min(300, fs[p.owner].traitValue + 30);
        } else if (fs[p.owner].id === "H07" && (p.kind === "amd_wafer" || p.kind === "mi300x_chip")) {
          fs[p.owner].traitValue = Math.min(300, fs[p.owner].traitValue + 28);
        } else if (fs[p.owner].id === "H08" && (p.kind === "sink" || p.kind === "cybertruck" || p.kind === "starship")) {
          fs[p.owner].traitValue = Math.min(300, fs[p.owner].traitValue + 28);
        } else if (fs[p.owner].id === "H09" && (p.kind === "llama_wave" || p.kind === "llama_herd")) {
          fs[p.owner].traitValue = Math.min(300, fs[p.owner].traitValue + 28);
        } else if (fs[p.owner].id === "M01" && (p.kind === "dragon_crystal" || p.kind === "dragon_pillar")) {
          fs[p.owner].traitValue = Math.min(300, fs[p.owner].traitValue + 28);
        } else if (fs[p.owner].id === "M02" && (p.kind === "tome_page" || p.kind === "giant_tome")) {
          fs[p.owner].traitValue = Math.min(300, fs[p.owner].traitValue + 28);
        } else if (fs[p.owner].id === "M03" && (p.kind === "star4" || p.kind === "gemini_meteor")) {
          fs[p.owner].traitValue = Math.min(300, fs[p.owner].traitValue + 28);
        } else if (fs[p.owner].id === "M04" && (p.kind === "bat" || p.kind === "blood_moon")) {
          fs[p.owner].traitValue = Math.min(300, fs[p.owner].traitValue + 28);
        } else if (fs[p.owner].id === "M05" && (p.kind === "spinner" || p.kind === "giant_whale_jaw")) {
          fs[p.owner].traitValue = Math.min(300, fs[p.owner].traitValue + 28);
        } else if (fs[p.owner].id === "M06" && (p.kind === "chat_bubble" || p.kind === "drool_drop")) {
          fs[p.owner].traitValue = Math.min(300, fs[p.owner].traitValue + 28);
        } else if (fs[p.owner].id === "M07" && (p.kind === "fan" || p.kind === "qwen_hex")) {
          fs[p.owner].traitValue = Math.min(300, fs[p.owner].traitValue + 28);
        } else if (fs[p.owner].id === "M08" && (p.kind === "prism" || p.kind === "kimi_moon")) {
          fs[p.owner].traitValue = Math.min(300, fs[p.owner].traitValue + 28);
        }
        const rem = (p.hitsLeft ?? 1) - 1;
        if (rem <= 0) continue;
        activeProjs.push({ ...p, hitsLeft: rem, hitCooldown: 12 });
        continue;
      }
    }
    activeProjs.push(p);
  }

  // Check Worktree Shadow collision -> MERGE CONFLICT (destroys shadow & locks Tibo quota briefly!)
  const remainingProjs: ProjectileEntity[] = [];
  for (const p of activeProjs) {
    let hitWt = false;
    for (const slot of [0, 1] as const) {
      const ownerF = fs[slot];
      if (!ownerF.worktree || p.owner === slot) continue;
      const wtBox: BoxRect = { x: ownerF.worktree.x - 16, y: ownerF.worktree.y, w: 32, h: 96 };
      const pBox: BoxRect = { x: p.x - p.radius, y: p.y - p.radius, w: p.radius * 2, h: p.radius * 2 };
      if (boxesOverlap(wtBox, pBox)) {
        newSparks.push({ uid: nextUid++, x: ownerF.worktree.x, y: 54, color: "#FF4E68", kind: "parry", frame: 0, maxFrames: 14 });
        ownerF.worktree = null;
        ownerF.traitLockTimer = 90;
        ownerF.lastCallout = "MERGE CONFLICT!";
        ownerF.calloutTimer = 42;
        sfx.block += 1;
        if ((p.hitsLeft ?? 1) <= 1) hitWt = true;
      }
    }
    if (!hitWt) remainingProjs.push(p);
  }
  for (const slot of [0, 1] as const) {
    const ownerF = fs[slot];
    const oppF = fs[slot === 0 ? 1 : 0];
    if (!ownerF.worktree) continue;
    const wtBox: BoxRect = { x: ownerF.worktree.x - 16, y: ownerF.worktree.y, w: 32, h: 96 };
    const oppHb = getActiveHitbox(oppF);
    if (oppHb && boxesOverlap(wtBox, oppHb)) {
      newSparks.push({ uid: nextUid++, x: ownerF.worktree.x, y: 54, color: "#FF4E68", kind: "parry", frame: 0, maxFrames: 14 });
      ownerF.worktree = null;
      ownerF.traitLockTimer = 90;
      ownerF.lastCallout = "MERGE CONFLICT!";
      ownerF.calloutTimer = 42;
      sfx.block += 1;
    }
  }

  // Step 4: Training Mode Auto-Refill OR Round Timer & KO / Time-Over Check
  let trainingRestoreTimer = s.trainingRestoreTimer;
  if (vsMode === "training") {
    const s0 = fighterMachine.state(fs[0]);
    const s1 = fighterMachine.state(fs[1]);
    const idleBoth =
      s0 !== "attack" &&
      s1 !== "attack" &&
      s0 !== "hitstun" &&
      s1 !== "hitstun" &&
      s1 !== "knockdown" &&
      fs[0].resetPulseTimer === 0 &&
      fs[1].resetPulseTimer === 0 &&
      fs[0].botAppSwarmTimer === 0 &&
      fs[1].botAppSwarmTimer === 0 &&
      fs[0].spaciumBeamTimer === 0 &&
      fs[1].spaciumBeamTimer === 0 &&
      fs[0].asl4DomainTimer === 0 &&
      fs[1].asl4DomainTimer === 0 &&
      fs[0].wufengTsunamiTimer === 0 &&
      fs[1].wufengTsunamiTimer === 0 &&
      fs[0].kitchenOvenTimer === 0 &&
      fs[1].kitchenOvenTimer === 0 &&
      fs[0].mi300xBannerTimer === 0 &&
      fs[1].mi300xBannerTimer === 0 &&
      fs[0].cybertruckBannerTimer === 0 &&
      fs[1].cybertruckBannerTimer === 0 &&
      fs[0].mechazillaTimer === 0 &&
      fs[1].mechazillaTimer === 0 &&
      fs[0].octagonCageTimer === 0 &&
      fs[1].octagonCageTimer === 0 &&
      fs[0].dragonBeamTimer === 0 &&
      fs[1].dragonBeamTimer === 0 &&
      fs[0].grokCycloneTimer === 0 &&
      fs[1].grokCycloneTimer === 0 &&
      fs[0].dafeiyuChompTimer === 0 &&
      fs[1].dafeiyuChompTimer === 0 &&
      fs[0].kimiSymphonyTimer === 0 &&
      fs[1].kimiSymphonyTimer === 0 &&
      !fs[0].guardrailCrush &&
      !fs[1].guardrailCrush;
    trainingRestoreTimer = idleBoth ? trainingRestoreTimer + 1 : 0;
    if (trainingRestoreTimer >= 28 || fs[0].hp <= 0 || fs[1].hp <= 0) {
      trainingRestoreTimer = 0;
      fs[0].hp = fs[0].maxHp;
      fs[0].trailHp = fs[0].maxHp;
      fs[1].hp = fs[1].maxHp;
      fs[1].trailHp = fs[1].maxHp;
      fs[0].meter = MAX_METER;
      fs[1].meter = MAX_METER;
      fs[0].shield = MAX_SHIELD;
      fs[1].shield = MAX_SHIELD;
      for (const fr of fs) {
        fr.silenceTimer = 0;
        fr.healCooldown = 0;
        if (fr.id === "H01") {
          fr.traitValue = 300;
          fr.traitLockTimer = 0;
        } else if (fr.id === "H02") {
          fr.traitValue = 4;
        } else if (fr.id === "H03" || fr.id === "H05" || fr.id === "H06" || fr.id === "H07" || fr.id === "H08" || fr.id === "H09" || fr.id.startsWith("M0")) {
          fr.traitValue = 200;
        } else if (fr.id === "H04") {
          fr.traitValue = 50;
        } else if (fr.id === "H04D") {
          fr.traitValue = 0;
          fr.shadowStepTimer = 0;
          fr.strikeBanTimer = 0;
        }
      }
      if (fighterMachine.state(fs[1]) === "ko") {
        fs[1] = makeFighter(1, fs[1].id, MAX_METER);
        if (fs[1].id === "H02") fs[1].traitValue = 4;
      }
    }
    return {
      ...s,
      phaseTimer: s.phaseTimer + 1,
      roundFramesLeft: ROUND_SECONDS * 60,
      trainingRestoreTimer,
      fighters: fs,
      projectiles: remainingProjs,
      sparks: newSparks,
      dustEvents: newDust,
      nextUid,
      hitstop,
      screenShake,
      wallResetFlash,
      superFreeze,
      humanActive,
      lang,
      vsMode,
      trainingDummyMode,
      showHitboxes,
      prevKeys: [...rawKeys],
      prevPointerDown: ptrDown,
      sfx,
    };
  }

  const roundFramesLeft = Math.max(0, s.roundFramesLeft - 1);
  const p1Dead = fs[0].hp <= 0;
  const p2Dead = fs[1].hp <= 0;
  const timeUp = roundFramesLeft <= 0;

  if (p1Dead || p2Dead || timeUp) {
    let winnerSlot: 0 | 1 | -1 = -1;
    const wins: [number, number] = [s.wins[0], s.wins[1]];
    if (p1Dead && !p2Dead) {
      winnerSlot = 1;
      wins[1] += 1;
    } else if (p2Dead && !p1Dead) {
      winnerSlot = 0;
      wins[0] += 1;
    } else if (fs[0].hp > fs[1].hp) {
      winnerSlot = 0;
      wins[0] += 1;
    } else if (fs[1].hp > fs[0].hp) {
      winnerSlot = 1;
      wins[1] += 1;
    } else {
      wins[0] += 1;
      wins[1] += 1;
    }

    return {
      ...s,
      flow: flowMachine.step(s.flow, {
        startMatch: false,
        introDone: false,
        roundOver: true,
        nextRound: false,
        matchOver: false,
        rematch: false,
        toSelect: false,
      }),
      phaseTimer: 0,
      roundFramesLeft,
      wins,
      winnerSlot,
      fighters: fs,
      projectiles: remainingProjs,
      sparks: newSparks,
      dustEvents: newDust,
      nextUid,
      hitstop,
      screenShake,
      wallResetFlash,
      superFreeze: null,
      humanActive,
      lang,
      vsMode,
      trainingDummyMode,
      showHitboxes,
      prevKeys: [...rawKeys],
      prevPointerDown: ptrDown,
      sfx,
    };
  }

  return {
    ...s,
    phaseTimer: s.phaseTimer + 1,
    roundFramesLeft,
    fighters: fs,
    projectiles: remainingProjs,
    sparks: newSparks,
    dustEvents: newDust,
    nextUid,
    hitstop,
    screenShake,
    wallResetFlash,
    superFreeze,
    humanActive,
    lang,
    vsMode,
    trainingDummyMode,
    showHitboxes,
    prevKeys: [...rawKeys],
    prevPointerDown: ptrDown,
    sfx,
  };
}

export const playtest: Playtest<GameState> = {
  initial: INITIAL_STATE,
  step,
  actions: [
    [],
    ["j"],
    ["d", "j"],
    ["a"],
    ["d"],
    ["w", "j"],
    ["s", "j"],
    ["k"],
    ["d", "l"],
    ["u"],
    ["d", "u"],
    ["s", "u"],
    ["o"],
    ["i"],
    ["s", "i"],
    ["Enter"],
  ],
  observe: (s) => ({
    phase: flowMachine.state(s.flow),
    round: s.roundNumber,
    wins: s.wins,
    p1: { id: s.fighters[0].id, x: Math.round(s.fighters[0].x), y: Math.round(s.fighters[0].y), hp: s.fighters[0].hp, meter: Math.round(s.fighters[0].meter), shield: Math.round(s.fighters[0].shield), trait: Math.round(s.fighters[0].traitValue), wt: Boolean(s.fighters[0].worktree), ultra: s.fighters[0].ultramanTimer, sil: s.fighters[0].silenceTimer, state: fighterMachine.state(s.fighters[0]) },
    p2: { id: s.fighters[1].id, x: Math.round(s.fighters[1].x), y: Math.round(s.fighters[1].y), hp: s.fighters[1].hp, meter: Math.round(s.fighters[1].meter), shield: Math.round(s.fighters[1].shield), trait: Math.round(s.fighters[1].traitValue), ultra: s.fighters[1].ultramanTimer, sil: s.fighters[1].silenceTimer, state: fighterMachine.state(s.fighters[1]) },
  }),
  progress: (s) => {
    const ph = flowMachine.state(s.flow);
    if (ph === "select") return 0.05;
    const roundBase = s.wins[0] * 0.45;
    const dmgFrac = 1 - s.fighters[1].hp / Math.max(1, s.fighters[1].maxHp);
    return Math.min(1, 0.1 + roundBase + dmgFrac * 0.45);
  },
  outcome: (s) => {
    if (flowMachine.state(s.flow) !== "matchOver") return null;
    return s.wins[0] >= s.wins[1] ? "won" : "lost";
  },
  events: {
    hitLight: (b, a) => a.sfx.hitLight > b.sfx.hitLight,
    hitHeavy: (b, a) => a.sfx.hitHeavy > b.sfx.hitHeavy,
    superFlash: (b, a) => a.sfx.superFlash > b.sfx.superFlash,
    ko: (b, a) => a.sfx.ko > b.sfx.ko,
  },
  machines: (s) => ({
    flow: flowMachine.watch(s.flow),
    p1: fighterMachine.watch(s.fighters[0]),
    p2: fighterMachine.watch(s.fighters[1]),
  }),
};
