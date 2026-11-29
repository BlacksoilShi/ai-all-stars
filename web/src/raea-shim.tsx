import React, { createContext, useContext, type CSSProperties, type ImgHTMLAttributes } from "react";

export interface FrameInput {
  keys: string[];
  pointer?: { x: number; y: number; down: boolean };
  buttons?: string[];
  wheel?: { x: number; y: number };
  gamepads?: { buttons: string[]; axes: Record<string, number> }[];
  touches?: { id: number; x: number; y: number }[];
}

export interface Snapshot<N extends string = string> {
  state: N;
  steps: number;
}

export interface Playtest<S> {
  determinism?: boolean;
  steps?: number;
  inputs?: (frame: number, s: S) => Partial<FrameInput> | undefined;
  assert?: (states: readonly S[]) => void;
  reach?: (s: S) => Record<string, unknown>;
}

export function keyEdges(
  prev: readonly string[] | undefined,
  now: readonly string[] | undefined
): string[] {
  const out: string[] = [];
  const p = prev ?? [];
  const q = now ?? [];
  for (let i = 0; i < q.length; i++) {
    if (p.indexOf(q[i]) < 0) out.push("keydown:" + q[i]);
  }
  for (let i = 0; i < p.length; i++) {
    if (q.indexOf(p[i]) < 0) out.push("keyup:" + p[i]);
  }
  return out;
}

interface TransitionSpec<C, E, N extends string> {
  to: N;
  when?: (ctx: C, env: E) => boolean;
}

interface StateSpec<C, E, N extends string> {
  always?: TransitionSpec<C, E, N> | readonly TransitionSpec<C, E, N>[];
}

export interface MachineConfig<C, E, N extends string, K extends string = "sm"> {
  id: string;
  key?: K;
  initial: N;
  states: Record<N, StateSpec<C, E, N>>;
}

export interface Machine<C, E, N extends string, K extends string = "sm"> {
  readonly id: string;
  readonly key: K;
  start(): Snapshot<N>;
  step(ctx: C, env: E): C;
  state(ctx: C): N;
  is(ctx: C, name: N): boolean;
  watch(ctx: C): { state: N; steps: number };
}

export function machine<C, E = unknown>() {
  return function define<const N extends string, const K extends string = "sm">(
    config: MachineConfig<C, E, N, K>
  ): Machine<C, E, N, K> {
    const key = (config.key ?? "sm") as K;
    const states = config.states;
    const initial = config.initial;

    return {
      id: config.id,
      key,
      start(): Snapshot<N> {
        return { state: initial, steps: 0 };
      },
      step(ctx: C, env: E): C {
        const rec = ctx as unknown as Record<string, Snapshot<N> | undefined>;
        const snap = rec[key] ?? { state: initial, steps: 0 };
        const curState = snap.state;
        const spec = states[curState];
        const raw = spec?.always;
        const list = raw ? (Array.isArray(raw) ? raw : [raw]) : [];
        let nextState: N = curState;
        for (let i = 0; i < list.length; i++) {
          const edge = list[i] as TransitionSpec<C, E, N>;
          if (!edge.when || edge.when(ctx, env)) {
            nextState = edge.to;
            break;
          }
        }
        const nextSnap: Snapshot<N> = {
          state: nextState,
          steps: nextState === curState ? snap.steps + 1 : 0,
        };
        return { ...(ctx as object), [key]: nextSnap } as C;
      },
      state(ctx: C): N {
        const rec = ctx as unknown as Record<string, Snapshot<N> | undefined>;
        return rec[key]?.state ?? initial;
      },
      is(ctx: C, name: N): boolean {
        return this.state(ctx) === name;
      },
      watch(ctx: C): { state: N; steps: number } {
        const rec = ctx as unknown as Record<string, Snapshot<N> | undefined>;
        return rec[key] ?? { state: initial, steps: 0 };
      },
    };
  };
}

export const FrameContext = createContext<number>(0);

export function useCurrentFrame(): number {
  return useContext(FrameContext);
}

export function Img({
  src,
  style,
  alt = "",
  ...rest
}: ImgHTMLAttributes<HTMLImageElement> & { style?: CSSProperties }) {
  return (
    <img
      src={src}
      alt={alt}
      draggable={false}
      decoding="async"
      style={{ display: "block", ...style }}
      {...rest}
    />
  );
}
