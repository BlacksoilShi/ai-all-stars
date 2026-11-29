import React from "react";
import {
  AbsoluteFill,
  Audio,
  Composition,
  Mix,
  Sequence,
  registerRoot,
  useCurrentFrame,
  useGameEvents,
  useGameState,
  useInput,
} from "raea";

import bgmWav from "../assets/audio/bgm_arcade.wav";
import uiMoveWav from "../assets/audio/ui_move.wav";
import uiConfirmWav from "../assets/audio/ui_confirm.wav";
import whiffWav from "../assets/audio/whiff.wav";
import hitLightWav from "../assets/audio/hit_light.wav";
import hitHeavyWav from "../assets/audio/hit_heavy.wav";
import blockWav from "../assets/audio/block.wav";
import parryWav from "../assets/audio/parry.wav";
import dashWav from "../assets/audio/dash.wav";
import specialWav from "../assets/audio/special.wav";
import crushWav from "../assets/audio/crush.wav";
import break429Wav from "../assets/audio/break_429.wav";
import superFlashWav from "../assets/audio/super_flash.wav";
import koWav from "../assets/audio/ko.wav";

import { INITIAL_STATE, flowMachine, playtest as enginePlaytest, step, type GameState } from "../components/engine";
import { SelectView } from "../components/select-view";
import { BattleView } from "../components/battle-view";

export const playtest = enginePlaytest;

// Event predicates (defined once at module scope so useGameEvents caches each by identity/source!)
const evUiMove = (b: GameState, a: GameState) => a.sfx.uiMove > b.sfx.uiMove;
const evUiConfirm = (b: GameState, a: GameState) => a.sfx.uiConfirm > b.sfx.uiConfirm;
const evWhiff = (b: GameState, a: GameState) => a.sfx.whiff > b.sfx.whiff;
const evHitLight = (b: GameState, a: GameState) => a.sfx.hitLight > b.sfx.hitLight;
const evHitHeavy = (b: GameState, a: GameState) => a.sfx.hitHeavy > b.sfx.hitHeavy;
const evBlock = (b: GameState, a: GameState) => a.sfx.block > b.sfx.block;
const evParry = (b: GameState, a: GameState) => a.sfx.parry > b.sfx.parry;
const evDash = (b: GameState, a: GameState) => a.sfx.dash > b.sfx.dash;
const evSpecial = (b: GameState, a: GameState) => a.sfx.special > b.sfx.special;
const evCrush = (b: GameState, a: GameState) => a.sfx.crush > b.sfx.crush;
const evBreak429 = (b: GameState, a: GameState) => a.sfx.break429 > b.sfx.break429;
const evSuperFlash = (b: GameState, a: GameState) => a.sfx.superFlash > b.sfx.superFlash;
const evKo = (b: GameState, a: GameState) => a.sfx.ko > b.sfx.ko;

const BGM_LOOP_FRAMES = 1669; // ~27.82s seamless 16-bar 138 BPM loop @ 60fps

function activeEventFrames(frames: readonly number[], curFrame: number, dur: number): number[] {
  const out: number[] = [];
  const minStart = curFrame - dur - 2;
  const maxStart = curFrame + 2;
  for (let i = frames.length - 1; i >= 0; i--) {
    const f = frames[i];
    if (f < minStart) break;
    if (f <= maxStart) out.push(f);
  }
  return out;
}

export default function AiAllStarsGame() {
  const curFrame = useCurrentFrame();
  const state = useGameState(INITIAL_STATE, step);
  const liveInput = useInput();
  const phase = flowMachine.state(state.flow);

  const uiMoves = useGameEvents(INITIAL_STATE, step, evUiMove);
  const uiConfirms = useGameEvents(INITIAL_STATE, step, evUiConfirm);
  const whiffs = useGameEvents(INITIAL_STATE, step, evWhiff);
  const hitLights = useGameEvents(INITIAL_STATE, step, evHitLight);
  const hitHeavies = useGameEvents(INITIAL_STATE, step, evHitHeavy);
  const blocks = useGameEvents(INITIAL_STATE, step, evBlock);
  const parries = useGameEvents(INITIAL_STATE, step, evParry);
  const dashes = useGameEvents(INITIAL_STATE, step, evDash);
  const specials = useGameEvents(INITIAL_STATE, step, evSpecial);
  const crushes = useGameEvents(INITIAL_STATE, step, evCrush);
  const breaks429 = useGameEvents(INITIAL_STATE, step, evBreak429);
  const superFlashes = useGameEvents(INITIAL_STATE, step, evSuperFlash);
  const kos = useGameEvents(INITIAL_STATE, step, evKo);

  const sfxGroups: [readonly number[], string, number, string, number][] = [
    [uiMoves, uiMoveWav, -7, "ui-move", 4],
    [uiConfirms, uiConfirmWav, -4, "ui-ok", 13],
    [whiffs, whiffWav, -8, "whiff", 7],
    [hitLights, hitLightWav, -3, "hit-l", 7],
    [hitHeavies, hitHeavyWav, -1.5, "hit-h", 13],
    [blocks, blockWav, -4, "block", 8],
    [parries, parryWav, -2, "parry", 17],
    [dashes, dashWav, -5, "dash", 9],
    [specials, specialWav, -3.5, "spec", 14],
    [crushes, crushWav, -2, "crush", 19],
    [breaks429, break429Wav, -2.5, "429", 29],
    [superFlashes, superFlashWav, -2.5, "super", 35],
    [kos, koWav, -1.5, "ko", 51],
  ];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#090C18",
        fontFamily: "'PingFang SC', 'STHeiti', 'Avenir Next', 'Helvetica Neue', sans-serif",
      }}
    >
      <Mix lufs={-14} ceiling={-1.0} />

      {/* Seamless sliding-window looping 138 BPM 16-bit Arcade Fighting BGM */}
      {(() => {
        const bgmLoopIdx = Math.floor(Math.max(0, curFrame) / BGM_LOOP_FRAMES);
        const bgmLoops = bgmLoopIdx > 0 ? [bgmLoopIdx - 1, bgmLoopIdx, bgmLoopIdx + 1] : [0, 1];
        return bgmLoops.map((loopIdx) => (
          <Sequence key={`bgm-${loopIdx}`} from={loopIdx * BGM_LOOP_FRAMES} durationInFrames={BGM_LOOP_FRAMES} layout="none">
            <Audio src={bgmWav} gainDb={-3.5} />
          </Sequence>
        ));
      })()}

      {/* Frame-accurate live & replayable combat SFX (sliding O(1) active window) */}
      {sfxGroups.map(([frames, wav, gain, prefix, dur]) =>
        activeEventFrames(frames, curFrame, dur).map((f) => (
          <Sequence key={`${prefix}-${f}`} from={f} durationInFrames={dur} layout="none">
            <Audio src={wav} gainDb={gain} />
          </Sequence>
        ))
      )}

      {phase === "select" ? <SelectView state={state} /> : <BattleView state={state} liveInput={liveInput} />}
    </AbsoluteFill>
  );
}

registerRoot(() => (
  <>
    <Composition
      id="ai-all-stars"
      component={AiAllStarsGame}
      width={1920}
      height={1080}
      fps={60}
      durationInFrames={1_000_000}
    />
    <Composition
      id="gameplay-demo"
      component={AiAllStarsGame}
      width={1920}
      height={1080}
      fps={60}
      durationInFrames={600}
    />
    <Composition
      id="cpu-battle-demo"
      component={AiAllStarsGame}
      width={1920}
      height={1080}
      fps={60}
      durationInFrames={900}
    />
  </>
));
