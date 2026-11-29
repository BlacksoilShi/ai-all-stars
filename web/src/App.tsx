import React, { useEffect, useRef, useState } from "react";
import { INITIAL_STATE, flowMachine, step, type GameState } from "../../components/engine";
import { CUTIN_H05W, CUTIN_SPRITES, POSE_SPRITES, VFX_SPRITES } from "../../components/roster-data";
import { SelectView } from "../../components/select-view";
import { BattleView } from "../../components/battle-view";
import { FrameContext, type FrameInput } from "./raea-shim";
import { audioEngine } from "./audio-engine";
import { OFFICIAL_URL, isAuthorizedHost } from "./domain-guard";

const STAGE_W = 1920;
const STAGE_H = 1080;
const FRAME_MS = 1000 / 60;

const PREVENT_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  " ",
  "Tab",
  "F1",
  "F2",
  "F5",
]);

function mapEventTokens(e: KeyboardEvent): string[] {
  if (e.code === "Space" || e.key === " ") return [" ", "Space"];
  if (e.code === "ShiftLeft") return ["Shift", "ShiftLeft"];
  if (e.code === "ShiftRight") return ["Shift", "ShiftRight"];
  if (/^Key([A-Z])$/.test(e.code)) return [e.code.slice(3).toLowerCase()];
  if (/^Digit([0-9])$/.test(e.code)) return [e.code.slice(5)];
  return [e.key];
}

export function App() {
  const authorized = isAuthorizedHost();

  const [snapshot, setSnapshot] = useState<{ state: GameState; frame: number }>({
    state: INITIAL_STATE,
    frame: 0,
  });
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== "undefined" ? window.innerWidth : STAGE_W,
    h: typeof window !== "undefined" ? window.innerHeight : STAGE_H,
  }));
  const [muted, setMuted] = useState(false);
  const [audioReady, setAudioReady] = useState(false);

  const stateRef = useRef<GameState>(INITIAL_STATE);
  const frameRef = useRef(0);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const codeTokensRef = useRef(new Map<string, string[]>());
  const heldTokensRef = useRef(new Set<string>());
  const tapQueueRef = useRef(new Set<string>());
  const pointerRef = useRef<{ x: number; y: number; down: boolean }>({ x: 960, y: 540, down: false });
  const clickPulseRef = useRef(false);
  const liveInputRef = useRef<FrameInput>({ keys: [] });

  useEffect(() => {
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Warm up combat/VFX sprite cache gently in the background so rapid pose swaps never flash or abort
  useEffect(() => {
    if (!authorized) return;
    let cancelled = false;
    const urls = Array.from(
      new Set([
        ...Object.values(POSE_SPRITES).map((m) => m.src),
        ...Object.values(VFX_SPRITES).map((m) => m.src),
        ...Object.values(CUTIN_SPRITES),
        CUTIN_H05W,
      ])
    );
    let idx = 0;
    const pump = () => {
      if (cancelled || idx >= urls.length) return;
      const end = Math.min(idx + 12, urls.length);
      for (; idx < end; idx++) {
        const im = new Image();
        im.decoding = "async";
        im.src = urls[idx];
      }
      if (idx < urls.length) setTimeout(pump, 40);
    };
    const timer = setTimeout(pump, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [authorized]);

  useEffect(() => {
    if (!authorized) return;

    const tryUnlockAudio = async () => {
      const ok = await audioEngine.unlock();
      if (ok) setAudioReady(true);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (PREVENT_KEYS.has(e.key) || PREVENT_KEYS.has(e.code)) {
        e.preventDefault();
      }
      void tryUnlockAudio();

      const tokens = mapEventTokens(e);
      if (!e.repeat) {
        codeTokensRef.current.set(e.code, tokens);
        for (const tok of tokens) {
          if (!heldTokensRef.current.has(tok)) {
            tapQueueRef.current.add(tok);
          }
          heldTokensRef.current.add(tok);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const prevTokens = codeTokensRef.current.get(e.code) ?? mapEventTokens(e);
      codeTokensRef.current.delete(e.code);
      for (const tok of prevTokens) {
        heldTokensRef.current.delete(tok);
      }
    };

    const clearAllKeys = () => {
      codeTokensRef.current.clear();
      heldTokensRef.current.clear();
      pointerRef.current.down = false;
    };

    const toStageCoords = (clientX: number, clientY: number) => {
      const el = stageRef.current;
      if (!el) return { x: 960, y: 540 };
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return { x: 960, y: 540 };
      const x = Math.max(0, Math.min(STAGE_W, ((clientX - rect.left) / rect.width) * STAGE_W));
      const y = Math.max(0, Math.min(STAGE_H, ((clientY - rect.top) / rect.height) * STAGE_H));
      return { x, y };
    };

    const onPointerDown = (e: PointerEvent) => {
      void tryUnlockAudio();
      const target = e.target as HTMLElement | null;
      if (target && target.closest("[data-web-hud='1']")) return;
      const pt = toStageCoords(e.clientX, e.clientY);
      pointerRef.current = { x: pt.x, y: pt.y, down: true };
      clickPulseRef.current = true;
    };

    const onPointerMove = (e: PointerEvent) => {
      const pt = toStageCoords(e.clientX, e.clientY);
      pointerRef.current.x = pt.x;
      pointerRef.current.y = pt.y;
    };

    const onPointerUp = () => {
      pointerRef.current.down = false;
    };

    const onVisibilityChange = () => {
      if (document.hidden) clearAllKeys();
    };

    window.addEventListener("keydown", onKeyDown, { passive: false });
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearAllKeys);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearAllKeys);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [authorized]);

  useEffect(() => {
    if (!authorized) return;

    let rafId = 0;
    let lastTs = performance.now();
    let acc = 0;

    const tick = (now: number) => {
      const dt = Math.min(50, Math.max(0, now - lastTs));
      lastTs = now;
      acc += dt;

      let stepped = false;
      let loops = 0;
      while (acc >= FRAME_MS && loops < 2) {
        acc -= FRAME_MS;
        loops++;

        const combined = new Set<string>(heldTokensRef.current);
        if (tapQueueRef.current.size > 0) {
          for (const t of tapQueueRef.current) combined.add(t);
          tapQueueRef.current.clear();
        }

        const ptrDown = pointerRef.current.down || clickPulseRef.current;
        clickPulseRef.current = false;

        const input: FrameInput = {
          keys: Array.from(combined),
          pointer: { x: pointerRef.current.x, y: pointerRef.current.y, down: ptrDown },
        };
        liveInputRef.current = input;

        const prev = stateRef.current;
        const nextFrame = frameRef.current + 1;
        const next = step(prev, input, nextFrame);
        audioEngine.syncSfx(prev.sfx, next.sfx);

        stateRef.current = next;
        frameRef.current = nextFrame;
        stepped = true;
      }

      if (stepped) {
        setSnapshot({ state: stateRef.current, frame: frameRef.current });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [authorized]);

  if (!authorized) {
    return (
      <div
        style={{
          width: "100vw",
          height: "100vh",
          background: "#090C18",
          color: "#F5F8FF",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 16,
          padding: 24,
          textAlign: "center",
        }}
      >
        <div style={{ fontSize: 28, fontWeight: 900, color: "#38E0FF" }}>AI 全明星大乱斗 · AI ALL-STARS</div>
        <div style={{ fontSize: 16, color: "#9FB4DB" }}>请访问官方正版试玩地址：</div>
        <a
          href={OFFICIAL_URL}
          style={{
            padding: "10px 22px",
            borderRadius: 10,
            background: "#38E0FF",
            color: "#090C18",
            fontWeight: 800,
            textDecoration: "none",
          }}
        >
          {OFFICIAL_URL}
        </a>
      </div>
    );
  }

  const scale = Math.min(viewport.w / STAGE_W, viewport.h / STAGE_H);
  const { state: gameState, frame } = snapshot;
  const phase = flowMachine.state(gameState.flow);
  const isEn = gameState.lang === "en";

  const toggleMute = async () => {
    await audioEngine.unlock();
    setAudioReady(audioEngine.isUnlocked());
    const next = !muted;
    audioEngine.setMuted(next);
    setMuted(next);
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  };

  return (
    <div
      style={{
        width: "100vw",
        height: "100vh",
        backgroundColor: "#090C18",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        position: "relative",
      }}
    >
      {/* Scaled 1920x1080 Pixel Arcade Stage */}
      <div
        ref={stageRef}
        style={{
          width: STAGE_W,
          height: STAGE_H,
          transform: `scale(${scale})`,
          transformOrigin: "center center",
          flexShrink: 0,
          position: "relative",
          boxShadow: "0 0 60px rgba(0,0,0,0.85)",
        }}
      >
        <FrameContext.Provider value={frame}>
          {phase === "select" ? (
            <SelectView state={gameState} />
          ) : (
            <BattleView state={gameState} liveInput={liveInputRef.current} />
          )}
        </FrameContext.Provider>
      </div>

      {/* Unobtrusive Top-Right Web Audio / Fullscreen Strip */}
      <div
        data-web-hud="1"
        style={{
          position: "fixed",
          right: 12,
          bottom: 10,
          display: "flex",
          alignItems: "center",
          gap: 8,
          zIndex: 50,
        }}
      >
        {!audioReady && (
          <button
            type="button"
            onClick={async () => {
              const ok = await audioEngine.unlock();
              if (ok) setAudioReady(true);
            }}
            style={{
              padding: "5px 11px",
              borderRadius: 7,
              background: "rgba(56,224,255,0.18)",
              border: "1px solid #38E0FF",
              color: "#8EEBFF",
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {isEn ? "🔊 Enable Audio" : "🔊 点此开启音效"}
          </button>
        )}
        <button
          type="button"
          onClick={toggleMute}
          title={isEn ? "Mute / Unmute" : "静音 / 开启声音"}
          style={{
            padding: "5px 10px",
            borderRadius: 7,
            background: "rgba(12,18,36,0.85)",
            border: "1px solid rgba(130,160,220,0.4)",
            color: muted ? "#FF5E7E" : "#D8E6FF",
            fontSize: 12,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          {muted ? (isEn ? "🔇 Muted" : "🔇 静音") : isEn ? "🔊 Audio" : "🔊 音效"}
        </button>
        <button
          type="button"
          onClick={toggleFullscreen}
          title={isEn ? "Fullscreen" : "全屏切换"}
          style={{
            padding: "5px 10px",
            borderRadius: 7,
            background: "rgba(12,18,36,0.85)",
            border: "1px solid rgba(130,160,220,0.4)",
            color: "#D8E6FF",
            fontSize: 12,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          ⛶
        </button>
      </div>
    </div>
  );
}
