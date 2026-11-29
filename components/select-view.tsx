import React from "react";
import { Img, useCurrentFrame } from "raea";
import { cursorToFighterId, type GameState } from "./engine";
import gameIconPng from "../assets/brand/icon.png";
import { FIGHTER_TEXT, STAGE_TEXT, UI_TEXT, type Locale } from "./i18n";
import {
  BASE_SPRITE_META,
  FIGHTERS,
  LEADER_ORDER,
  MODEL_ORDER,
  STAGES,
  getRivalryBanner,
  type FighterId,
} from "./roster-data";

const FONT_HEAD = "'DIN Condensed', 'Avenir Next Condensed', 'PingFang SC', 'STHeiti', sans-serif";
const FONT_BODY = "'PingFang SC', 'STHeiti', 'Hiragino Sans GB', sans-serif";
const FONT_MONO = "'Menlo', 'Monaco', monospace";

function FighterPreviewPanel({
  side,
  fighterId,
  locked,
  isRandom,
  labelBadge,
  lang,
}: {
  side: "p1" | "p2";
  fighterId: FighterId;
  locked: boolean;
  isRandom: boolean;
  labelBadge: string;
  lang: Locale;
}) {
  const frame = useCurrentFrame();
  const spec = FIGHTERS[fighterId];
  const ft = FIGHTER_TEXT[fighterId][lang];
  const t = UI_TEXT[lang];
  const meta = BASE_SPRITE_META[fighterId];
  const bobY = Math.round(Math.sin(frame * 0.12 + (side === "p2" ? 1.6 : 0)) * 4);
  const scale = Math.min(250 / meta.w, 305 / meta.h);
  const sw = Math.round(meta.w * scale);
  const sh = Math.round(meta.h * scale);

  return (
    <div
      style={{
        width: 396,
        height: 760,
        borderRadius: 16,
        background: "linear-gradient(180deg, rgba(20,28,54,0.96) 0%, rgba(12,16,32,0.98) 100%)",
        border: `3px solid ${locked ? "#FFE066" : spec.accent}`,
        boxShadow: locked ? `0 0 28px ${spec.glow}` : "0 8px 24px rgba(0,0,0,0.45)",
        padding: "18px 20px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        boxSizing: "border-box",
        position: "relative",
      }}
    >
      {/* Top Nameplate */}
      <div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <div
            style={{
              padding: "4px 12px",
              borderRadius: 6,
              background: locked ? "#FFE066" : spec.accent,
              color: "#0A0E1A",
              fontFamily: FONT_HEAD,
              fontWeight: 900,
              fontSize: 21,
              letterSpacing: "0.05em",
            }}
          >
            {locked ? `${labelBadge} · ${t.badges.ready}` : labelBadge}
          </div>
          <div
            style={{
              padding: "3px 10px",
              borderRadius: 6,
              background: "rgba(255,255,255,0.07)",
              color: spec.accent,
              fontFamily: FONT_BODY,
              fontWeight: 700,
              fontSize: 13,
            }}
          >
            {spec.camp === "leader" ? t.camp.leader : t.camp.model}
          </div>
        </div>
        <div
          style={{
            marginTop: 10,
            fontFamily: FONT_BODY,
            fontWeight: 800,
            fontSize: 27,
            color: "#F5F8FF",
            lineHeight: 1.15,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {isRandom ? t.randomFull : ft.name}
        </div>
        <div
          style={{
            marginTop: 4,
            fontFamily: FONT_BODY,
            fontWeight: 600,
            fontSize: lang === "en" ? 14 : 15,
            color: spec.accent,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {ft.title}
        </div>
      </div>

      {/* Center Animated Pixel Sprite Pedestal */}
      <div
        style={{
          height: 336,
          borderRadius: 12,
          background: "radial-gradient(circle at 50% 62%, rgba(56,84,148,0.28) 0%, rgba(12,16,30,0.85) 75%)",
          border: "1px solid rgba(96,124,184,0.32)",
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
          paddingBottom: 20,
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            bottom: 12,
            width: 170,
            height: 22,
            borderRadius: "50%",
            background: "rgba(5,8,18,0.75)",
            border: `1px solid ${spec.accent}55`,
          }}
        />
        <Img
          src={meta.src}
          style={{
            width: sw,
            height: sh,
            imageRendering: "pixelated",
            transform: `translateY(${bobY}px) scaleX(${side === "p2" ? -1 : 1})`,
            filter: locked ? `drop-shadow(0 0 12px ${spec.accent})` : "none",
          }}
        />
      </div>

      {/* Move Preview Card */}
      <div
        style={{
          borderRadius: 10,
          background: "rgba(10,14,28,0.92)",
          border: "1px solid rgba(76,98,148,0.45)",
          padding: "12px 14px",
          display: "flex",
          flexDirection: "column",
          gap: 7,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontFamily: FONT_MONO, color: "#9CB2D8" }}>
          <span>{`${t.stats.hp}: ${spec.maxHp}`}</span>
          <span>{`${t.stats.spd}: ${spec.walkSpeed.toFixed(1)}`}</span>
          <span>{`${t.stats.brk}: ${(spec.shieldBreakMult * 100).toFixed(0)}%`}</span>
        </div>
        {[
          ["[U]", ft.moveNames.u, "#7CE8FF"],
          ["[→U]", ft.moveNames.fu, "#B894FF"],
          ["[↓U]", ft.moveNames.du, "#86F5B8"],
          ["[I]", ft.moveNames.super1, "#FF8EB8"],
          ["[↓I]", ft.moveNames.super3, "#FFD86B"],
        ].map(([k, title, col]) => (
          <div key={k} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: lang === "en" ? 13 : 14, fontFamily: FONT_BODY }}>
            <span
              style={{
                minWidth: 44,
                textAlign: "center",
                padding: "2px 5px",
                borderRadius: 4,
                background: "rgba(255,255,255,0.08)",
                color: col,
                fontFamily: FONT_MONO,
                fontWeight: 700,
                fontSize: 12,
                flexShrink: 0,
              }}
            >
              {k}
            </span>
            <span style={{ color: "#E6EEFC", fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {title}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SelectView({ state }: { state: GameState }) {
  const frame = useCurrentFrame();
  const lang: Locale = state.lang ?? "zh";
  const t = UI_TEXT[lang];
  const p1Id = cursorToFighterId(state.p1Cursor, frame + 3);
  const p2Id = cursorToFighterId(state.p2Cursor, frame + 11);
  const pulse = 0.78 + 0.22 * Math.sin(frame * 0.24);
  const stage = STAGES[state.stageIdx];
  const stageTxt = STAGE_TEXT[state.stageIdx]?.[lang] ?? { code: stage.code, name: stage.name };

  const renderCampGrid = (
    title: string,
    badgeCol: string,
    cols: number,
    indices: number[],
    fidResolver: (idx: number) => FighterId
  ) => (
    <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 8 }}>
      <div
        style={{
          padding: "6px 14px",
          borderRadius: 8,
          background: "rgba(20,28,52,0.92)",
          border: `1px solid ${badgeCol}`,
          color: badgeCol,
          fontFamily: FONT_BODY,
          fontWeight: 800,
          fontSize: lang === "en" ? 14 : 16,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <span>{title}</span>
        <span style={{ fontSize: 12, fontFamily: FONT_MONO, opacity: 0.85 }}>{t.gridTitles.tag}</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 10 }}>
        {indices.map((cellIdx) => {
          const fid = fidResolver(cellIdx);
          const fspec = FIGHTERS[fid];
          const ftext = FIGHTER_TEXT[fid][lang];
          const isP1 = state.p1Cursor === cellIdx;
          const isP2 = state.p2Cursor === cellIdx;
          const isNew = fid === "H04D";
          const borderCol = isP1 && isP2 ? "#FFE066" : isP1 ? "#38E0FF" : isP2 ? "#FF5E7E" : isNew ? "rgba(255,42,85,0.75)" : "rgba(74,94,142,0.65)";

          return (
            <div
              key={cellIdx}
              style={{
                height: 112,
                borderRadius: 10,
                background: isP1 || isP2 ? "rgba(28,40,74,0.96)" : isNew ? "rgba(38,14,28,0.94)" : "rgba(16,22,42,0.92)",
                border: `${isP1 || isP2 ? 3 : 2}px solid ${borderCol}`,
                boxShadow:
                  isP1 || isP2
                    ? `0 0 ${Math.round(18 * pulse)}px ${isP1 ? "rgba(56,224,255,0.65)" : "rgba(255,94,126,0.65)"}`
                    : isNew
                    ? "0 0 14px rgba(255,42,85,0.28)"
                    : "none",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "6px 6px",
                boxSizing: "border-box",
                position: "relative",
              }}
            >
              <Img
                src={fspec.portrait}
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: 6,
                  imageRendering: "pixelated",
                  border: `2px solid ${fspec.accent}`,
                }}
              />

              <div
                style={{
                  fontFamily: FONT_BODY,
                  fontWeight: 700,
                  fontSize: 13,
                  color: fspec.accent,
                  whiteSpace: "nowrap",
                  maxWidth: "100%",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {ftext.shortName}
              </div>

              {isNew && (
                <div
                  style={{
                    position: "absolute",
                    left: 5,
                    bottom: 24,
                    padding: "1px 5px",
                    borderRadius: 4,
                    background: "#FF2A55",
                    color: "#FFFFFF",
                    fontFamily: FONT_MONO,
                    fontWeight: 900,
                    fontSize: 10,
                    letterSpacing: "0.04em",
                  }}
                >
                  NEW
                </div>
              )}

              {isP1 && (
                <div
                  style={{
                    position: "absolute",
                    left: 6,
                    top: 6,
                    padding: "2px 7px",
                    borderRadius: 4,
                    background: "#38E0FF",
                    color: "#08101E",
                    fontFamily: FONT_HEAD,
                    fontWeight: 900,
                    fontSize: 16,
                  }}
                >
                  {t.badges.p1}
                </div>
              )}
              {isP2 && (
                <div
                  style={{
                    position: "absolute",
                    right: 6,
                    top: 6,
                    padding: "2px 7px",
                    borderRadius: 4,
                    background: "#FF5E7E",
                    color: "#08101E",
                    fontFamily: FONT_HEAD,
                    fontWeight: 900,
                    fontSize: 16,
                  }}
                >
                  {state.vsMode === "ai" || state.vsMode === "cpu" ? t.badges.cpu : t.badges.p2}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  const MODE_TABS: {
    id: GameState["vsMode"];
    label: string;
    left: number;
    width: number;
    accent: string;
    bg: string;
    text: string;
  }[] = [
    { id: "ai", label: t.modes.ai, left: 1186, width: 162, accent: "#38E0FF", bg: "rgba(56,224,255,0.22)", text: "#8EEBFF" },
    { id: "2p", label: t.modes["2p"], left: 1354, width: 162, accent: "#FF5E7E", bg: "rgba(255,94,126,0.22)", text: "#FF9EB2" },
    { id: "training", label: t.modes.training, left: 1522, width: 168, accent: "#58F2B8", bg: "rgba(88,242,184,0.2)", text: "#8EFFD4" },
    { id: "cpu", label: t.modes.cpu, left: 1696, width: 166, accent: "#FFD866", bg: "rgba(255,216,102,0.22)", text: "#FFE58F" },
  ];

  return (
    <div
      style={{
        width: 1920,
        height: 1080,
        background: "radial-gradient(circle at 50% 18%, #1C274C 0%, #0B0E1A 72%)",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "24px 36px",
        boxSizing: "border-box",
        color: "#F5F8FF",
        userSelect: "none",
        position: "relative",
      }}
    >
      {/* Top Arcade Marquee Header */}
      <div
        style={{
          height: 82,
          borderRadius: 14,
          background: "rgba(16,22,42,0.94)",
          border: "2px solid #38E0FF",
          padding: "0 26px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Img
            src={gameIconPng}
            style={{
              width: 58,
              height: 58,
              borderRadius: 12,
              border: "2px solid #38E0FF",
              boxShadow: "0 0 14px rgba(56,224,255,0.45)",
              flexShrink: 0,
            }}
          />
          <div
            style={{
              padding: "6px 16px",
              borderRadius: 8,
              background: "linear-gradient(90deg, #38E0FF 0%, #58F2B8 100%)",
              color: "#08101E",
              fontFamily: FONT_HEAD,
              fontWeight: 900,
              fontSize: 30,
              letterSpacing: "0.06em",
            }}
          >
            AI ALL-STARS
          </div>
          <div style={{ fontFamily: FONT_BODY, fontWeight: 900, fontSize: lang === "en" ? 28 : 32, letterSpacing: "0.04em", color: "#F5F8FF" }}>
            {t.headerTitle}
          </div>
        </div>
      </div>

      {/* Exact-Hitbox Clickable Language Capsule `[G] 中 / EN` (x: 908..1022) */}
      <div
        style={{
          position: "absolute",
          left: 912,
          top: 47,
          width: 106,
          height: 36,
          borderRadius: 7,
          background: "rgba(18,28,56,0.92)",
          border: "1px solid rgba(56,224,255,0.65)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 5,
          fontFamily: FONT_MONO,
          fontWeight: 800,
          fontSize: 13,
          cursor: "pointer",
        }}
      >
        <span style={{ color: lang === "zh" ? "#38E0FF" : "#788BB0", fontWeight: lang === "zh" ? 900 : 700 }}>中</span>
        <span style={{ color: "#586B94" }}>/</span>
        <span style={{ color: lang === "en" ? "#38E0FF" : "#788BB0", fontWeight: lang === "en" ? 900 : 700 }}>EN</span>
      </div>

      {/* Exact-Hitbox Clickable Mode Switcher & Hotkey Badge (matches engine.ts pointer coordinates) */}
      <div
        style={{
          position: "absolute",
          left: 1030,
          top: 47,
          width: 144,
          height: 36,
          borderRadius: 7,
          background: "rgba(255,255,255,0.06)",
          border: "1px solid rgba(156,180,220,0.45)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: FONT_MONO,
          fontWeight: 800,
          fontSize: 13,
          color: "#D8E6FF",
          cursor: "pointer",
        }}
      >
        {t.modeHotkey}
      </div>
      {MODE_TABS.map((tab) => {
        const active = state.vsMode === tab.id;
        return (
          <div
            key={tab.id}
            style={{
              position: "absolute",
              left: tab.left,
              top: 41,
              width: tab.width,
              height: 48,
              borderRadius: 8,
              background: active ? tab.bg : "rgba(12,17,34,0.86)",
              border: `2px solid ${active ? tab.accent : "rgba(88,112,166,0.5)"}`,
              boxShadow: active ? `0 0 14px ${tab.accent}55` : "none",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: FONT_BODY,
              fontWeight: active ? 900 : 700,
              fontSize: lang === "en" ? 15 : 17,
              color: active ? tab.text : "#98AED6",
              boxSizing: "border-box",
              cursor: "pointer",
            }}
          >
            {active ? `● ${tab.label}` : tab.label}
          </div>
        );
      })}

      {/* Main Middle Row: P1 Panel + 18-Fighter Stacked Camp Grids (5x2 + 4x2) & Stage Strip + P2 Panel */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 20 }}>
        <FighterPreviewPanel
          side="p1"
          fighterId={p1Id}
          locked={state.p1Locked}
          isRandom={false}
          labelBadge={state.vsMode === "cpu" ? t.badges.cpu1p : t.badges.p1Player}
          lang={lang}
        />

        <div style={{ flex: 1, height: 760, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 10 }}>
          {/* Camp A (5x2 = 10 Tech Leaders) & Camp B (4x2 = 8 Model Girls) */}
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {renderCampGrid(t.gridTitles.leader, "#38E0FF", 5, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], (idx) => LEADER_ORDER[idx])}
            {renderCampGrid(t.gridTitles.model, "#FF8E72", 4, [10, 11, 12, 13, 14, 15, 16, 17], (idx) => MODEL_ORDER[idx - 10])}
          </div>

          {/* Stage Selector Strip + Dedicated [R] Random Button */}
          <div
            style={{
              borderRadius: 12,
              background: "rgba(16,22,42,0.94)",
              border: `2px solid ${stage.accent}`,
              padding: "10px 16px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 14,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 0 }}>
              <Img
                src={stage.src}
                style={{
                  width: 136,
                  height: 76,
                  borderRadius: 6,
                  imageRendering: "pixelated",
                  border: `2px solid ${stage.accent}`,
                  flexShrink: 0,
                }}
              />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontFamily: FONT_MONO, fontSize: 13, color: stage.accent, fontWeight: 700 }}>
                  {`${stageTxt.code}  //  ${t.stageHint}`}
                </div>
                <div style={{ fontFamily: FONT_BODY, fontSize: 21, fontWeight: 800, color: "#F5F8FF", marginTop: 2 }}>
                  {stageTxt.name}
                </div>
                <div style={{ fontFamily: FONT_BODY, fontSize: 14, color: "#B8CAE8", marginTop: 3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {getRivalryBanner(p1Id, p2Id, lang)}
                </div>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 14, flexShrink: 0 }}>
              <div style={{ display: "flex", gap: 7 }}>
                {STAGES.map((st) => (
                  <div
                    key={st.id}
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: 6,
                      background: st.id === state.stageIdx ? st.accent : "rgba(255,255,255,0.18)",
                    }}
                  />
                ))}
              </div>
              <div
                style={{
                  padding: "9px 14px",
                  borderRadius: 8,
                  background: "linear-gradient(135deg, rgba(255,216,102,0.22) 0%, rgba(255,152,66,0.18) 100%)",
                  border: "2px solid #FFD866",
                  color: "#FFE88A",
                  fontFamily: FONT_MONO,
                  fontWeight: 900,
                  fontSize: 14,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {`[R] ${t.randomShort}`}
              </div>
            </div>
          </div>

          {/* Rivalry / Attract Callout Bar */}
          <div
            style={{
              borderRadius: 10,
              background: "rgba(22,32,60,0.9)",
              border: "1px solid rgba(88,132,204,0.45)",
              padding: "11px 16px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              fontFamily: FONT_BODY,
              fontSize: 14,
            }}
          >
            <span style={{ color: "#FFE074", fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {!state.humanActive
                ? t.calloutAttract(FIGHTER_TEXT[p1Id][lang].shortName, FIGHTER_TEXT[p2Id][lang].shortName)
                : state.vsMode === "2p"
                ? state.p1Locked
                  ? t.callout2pWaiting
                  : t.callout2pPick
                : state.vsMode === "cpu"
                ? state.p1Locked
                  ? t.calloutCpu2
                  : t.calloutCpu1
                : state.p1Locked
                ? t.calloutSolo2
                : t.calloutSolo1}
            </span>
            <span style={{ color: "#9CB4DC", fontFamily: FONT_MONO, fontSize: 13, whiteSpace: "nowrap", flexShrink: 0 }}>
              {t.quickKeys}
            </span>
          </div>
        </div>

        <FighterPreviewPanel
          side="p2"
          fighterId={p2Id}
          locked={state.p2Locked}
          isRandom={false}
          labelBadge={
            state.vsMode === "cpu"
              ? t.badges.cpu2p
              : state.vsMode === "ai"
              ? t.badges.cpuRival
              : state.vsMode === "training"
              ? t.badges.dummy
              : t.badges.p2Player
          }
          lang={lang}
        />
      </div>

      {/* Bottom Key Legend Bar (Mode-Aware, Bilingual) */}
      <div
        style={{
          height: 54,
          borderRadius: 10,
          background: "rgba(13,18,34,0.95)",
          border: "1px solid rgba(68,90,138,0.45)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: state.vsMode === "2p" ? 18 : lang === "en" ? 12 : 14,
          fontFamily: FONT_BODY,
          fontSize: lang === "en" ? 12 : 13,
          color: "#C8D6F0",
        }}
      >
        {(state.vsMode === "2p" ? t.bottomBar2P : t.bottomBar1P).map(([k, d]) => (
          <div key={k} style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span
              style={{
                padding: "3px 8px",
                borderRadius: 5,
                background: k === "2P" ? "rgba(255,94,126,0.18)" : "rgba(56,224,255,0.15)",
                border: `1px solid ${k === "2P" ? "#FF5E7E" : "#38E0FF"}`,
                color: k === "2P" ? "#FF9EB2" : "#7CE8FF",
                fontFamily: FONT_MONO,
                fontWeight: 700,
                fontSize: 12,
              }}
            >
              {k}
            </span>
            <span>{d}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
