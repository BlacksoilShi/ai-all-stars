#!/usr/bin/env python3
"""
Bake all runtime game assets for `studio/projects/ai-all-stars`:
  1. 4 native 640x360 pixel-art stage backgrounds -> assets/stages/
  2. 17 crisp 96x96 portraits -> assets/portraits/
  3. 17 crown-to-heel height-normalized right-facing fighter sprites (fixing Elon's scale!)
     + full multi-pose frames for Tibo (H01) & Poteto (H02) -> assets/fighters/ + manifest.json
  4. 13 deterministic 16-bit arcade SFX WAVs + 138 BPM fighting BGM loop -> assets/audio/
"""

import json
import math
import struct
import wave
from collections import deque
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

ROOT = Path("/Volumes/workspace/ai/reae/studio/projects/ai-all-stars")
RAW_V1 = ROOT / "design" / "raw"
RAW_V2 = ROOT / "design" / "raw" / "v2"
RAW_V3 = ROOT / "design" / "raw" / "v3"
TP_SPRITES = Path("/Volumes/workspace/ai/reae/studio/projects/tibo-vs-poteto/assets/sprites")

STAGES_DIR = ROOT / "assets" / "stages"
PORTS_DIR = ROOT / "assets" / "portraits"
FIGHTERS_DIR = ROOT / "assets" / "fighters"
AUDIO_DIR = ROOT / "assets" / "audio"

for d in (STAGES_DIR, PORTS_DIR, FIGHTERS_DIR, AUDIO_DIR):
    d.mkdir(parents=True, exist_ok=True)


def extract_rgba(
    im: Image.Image,
    box: tuple[int, int, int, int],
    bg_box: tuple[int, int, int, int],
    tol: int = 11,
) -> Image.Image:
    arr_full = np.array(im, dtype=np.int16)
    x0, y0, x1, y1 = box
    # Sample local background right inside left & right upper margins of the sprite cell
    margin_samples = np.concatenate(
        [
            arr_full[y0 + 30 : y0 + 150, x0 + 2 : x0 + 14, :].reshape(-1, 3),
            arr_full[y0 + 30 : y0 + 150, x1 - 14 : x1 - 2, :].reshape(-1, 3),
        ],
        axis=0,
    )
    bg = np.median(margin_samples, axis=0)

    # Advance y0 past any portrait frame border into the clean background gap row
    clean_y0 = y0
    for ry in range(max(240, y0 - 20), min(y1 - 80, y0 + 60)):
        d = np.max(np.abs(arr_full[ry, x0:x1, :3] - bg), axis=1)
        if (d <= tol + 3).mean() >= 0.985:
            clean_y0 = ry
            break

    sub = im.crop((x0, clean_y0, x1, y1)).convert("RGBA")
    arr = np.array(sub, dtype=np.int16)
    h, w, _ = arr.shape
    max_diff = np.max(np.abs(arr[:, :, :3] - bg), axis=2)

    # 1) Exterior 4-connected BFS flood-fill with tight per-channel tolerance
    is_bg_ext = max_diff <= tol
    for ry in range(max(0, h - 22), h):
        row = arr[ry, :, :3]
        bright = row.sum(axis=1)
        shadow = (bright < 88) & ((row[:, 2] - row[:, 0]) >= 8) & (np.max(np.abs(row - bg * 0.55), axis=1) <= 26)
        is_bg_ext[ry, shadow] = True

    ext = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    for sx in range(w):
        if is_bg_ext[0, sx]:
            ext[0, sx] = True
            q.append((0, sx))
        if is_bg_ext[h - 1, sx]:
            ext[h - 1, sx] = True
            q.append((h - 1, sx))
    for sy in range(h):
        if is_bg_ext[sy, 0]:
            ext[sy, 0] = True
            q.append((sy, 0))
        if is_bg_ext[sy, w - 1]:
            ext[sy, w - 1] = True
            q.append((sy, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not ext[ny, nx] and is_bg_ext[ny, nx]:
                ext[ny, nx] = True
                q.append((ny, nx))

    # 2) Clear enclosed background pockets (specifically the large between-leg background triangle >= 2500 px)
    # without ever touching smaller dark-navy clothing patches (all <= 1200 px)!
    exact_bg = (max_diff <= 7) & (~ext)
    nl, lbls, st, _ = cv2.connectedComponentsWithStats(exact_bg.astype(np.uint8), connectivity=4)
    for k in range(1, nl):
        if st[k, cv2.CC_STAT_AREA] >= 2500:
            comp = lbls == k
            dil = cv2.dilate(comp.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
            ext |= comp | (dil & (max_diff <= tol))
            # Also clear the thin dark ground-shadow bridge directly beneath this between-leg pocket
            px0 = st[k, cv2.CC_STAT_LEFT] + 6
            px1 = st[k, cv2.CC_STAT_LEFT] + st[k, cv2.CC_STAT_WIDTH] - 6
            py1 = st[k, cv2.CC_STAT_TOP] + st[k, cv2.CC_STAT_HEIGHT]
            if px1 > px0 and py1 >= h - 65:
                sub_shadow = arr[py1:h, px0:px1, :3].sum(axis=2) < 55
                ext[py1:h, px0:px1] |= sub_shadow

    alpha = np.where(ext, 0, 255).astype(np.uint8)

    # 3) Remove isolated dust specks (< 95 source pixels) while keeping floating props (all >= 140 source px)
    nl2, lbls2, st2, _ = cv2.connectedComponentsWithStats((alpha > 0).astype(np.uint8), connectivity=8)
    for k in range(1, nl2):
        if st2[k, cv2.CC_STAT_AREA] < 95:
            alpha[lbls2 == k] = 0

    rgba = np.array(sub, dtype=np.uint8)
    rgba[:, :, 3] = alpha
    ys, xs = np.where(alpha > 0)
    if len(xs) > 0:
        rgba = rgba[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
    return Image.fromarray(rgba, mode="RGBA")


def bake_stages() -> None:
    for idx in range(1, 5):
        matches = list(RAW_V1.glob(f"stage-0{idx}-*.png"))
        im = Image.open(matches[0]).convert("RGB")
        native = im.resize((640, 360), Image.Resampling.NEAREST)
        native.save(STAGES_DIR / f"stage-0{idx}.png", "PNG")
        print(f"Baked stage-0{idx}.png (640x360)")


def bake_portraits_and_fighters() -> None:
    m1 = Image.open(RAW_V2 / "models-1-global.png").convert("RGB")
    m2 = Image.open(RAW_V2 / "models-2-cn.png").convert("RGB")
    h1 = Image.open(RAW_V2 / "humans-1-titans.png").convert("RGB")
    h2 = Image.open(RAW_V2 / "humans-2-scientists.png").convert("RGB")
    h3 = Image.open(RAW_V2 / "humans-3-pioneers.png").convert("RGB")
    nl3 = Image.open(RAW_V3 / "new-leaders-3.png").convert("RGB")
    ndb = Image.open(RAW_V3 / "new-doubao.png").convert("RGB")

    # (id, port_crop, sp_im, sp_box, bg_box, target_native_h, flip_x_to_face_right, body_center_x_ratio)
    # Notice target_native_h accounts for overhead props (e.g. Su Ma's raised chip = 124 total so her body is 110,
    # Grok's raised axe = 124 so her body is 110, Elon's clean head-to-boot = 118 so he stands tall & imposing!)
    specs = [
        ("H01", h3.crop((734, 24, 986, 272)), h3, (700, 282, 1024, 748), (700, 0, 1024, 12), 114, False, 0.46),
        ("H02", h3.crop((1078, 24, 1330, 272)), h3, (1036, 282, 1372, 748), (1036, 0, 1372, 12), 112, True, 0.44),
        ("H03", h1.crop((722, 19, 986, 273)), h1, (710, 300, 1024, 758), (688, 0, 1024, 12), 115, False, 0.48),
        ("H04", h1.crop((1054, 19, 1318, 274)), h1, (1036, 292, 1364, 758), (1036, 0, 1364, 12), 115, False, 0.44),
        ("H05", nl3.crop((48, 28, 306, 281)), nl3, (24, 316, 343, 758), (10, 0, 340, 14), 114, False, 0.43),
        ("H06", h1.crop((389, 18, 655, 274)), h1, (364, 304, 687, 758), (364, 0, 687, 12), 113, False, 0.45),
        ("H07", nl3.crop((393, 29, 650, 281)), nl3, (382, 306, 687, 754), (382, 0, 680, 14), 120, False, 0.42),
        ("H08", h2.crop((67, 41, 327, 286)), h2, (32, 288, 343, 742), (0, 0, 340, 14), 118, False, 0.43),
        ("H09", nl3.crop((736, 28, 993, 281)), nl3, (725, 306, 1028, 758), (694, 0, 1028, 14), 115, False, 0.48),
        ("M01", m1.crop((68, 16, 311, 248)), m1, (16, 252, 340, 750), (0, 0, 340, 10), 116, False, 0.50),
        ("M02", m1.crop((400, 15, 642, 248)), m1, (360, 265, 682, 750), (350, 0, 680, 10), 112, False, 0.50),
        ("M03", m1.crop((734, 16, 974, 248)), m1, (700, 254, 1024, 750), (700, 0, 1024, 10), 114, False, 0.48),
        ("M04", m1.crop((1064, 15, 1307, 248)), m1, (1036, 256, 1368, 750), (1036, 0, 1368, 10), 122, True, 0.48),
        ("M05", m2.crop((52, 6, 321, 279)), m2, (24, 284, 343, 758), (0, 0, 340, 5), 116, False, 0.48),
        ("M06", ndb.crop((17, 7, 333, 319)), ndb, (40, 340, 360, 754), (500, 0, 1000, 20), 108, False, 0.45),
        ("M07", m2.crop((386, 19, 655, 278)), m2, (344, 298, 684, 758), (350, 0, 680, 12), 112, False, 0.46),
        ("M08", m2.crop((719, 19, 990, 278)), m2, (696, 300, 1024, 758), (700, 0, 1024, 12), 114, True, 0.50),
    ]

    manifest: dict[str, dict] = {}

    for fid, port_crop, sp_im, sp_box, bg_box, target_h, flip_x, ax_ratio in specs:
        port_96 = port_crop.resize((96, 96), Image.Resampling.NEAREST)
        port_96.save(PORTS_DIR / f"{fid}.png", "PNG")

        if fid == "H01":
            rgba = Image.open(TP_SPRITES / "t_idle1.png").convert("RGBA")
        elif fid == "H02":
            rgba = Image.open(TP_SPRITES / "p_idle1.png").convert("RGBA")
        else:
            rgba = extract_rgba(sp_im, sp_box, bg_box)
        if flip_x:
            rgba = rgba.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        scale = target_h / rgba.height
        nw, nh = max(1, round(rgba.width * scale)), target_h
        spr = rgba.resize((nw, nh), Image.Resampling.NEAREST)
        spr.save(FIGHTERS_DIR / f"{fid}_base.png", "PNG")

        manifest[fid] = {
            "w": nw,
            "h": nh,
            "ax": round(nw * ax_ratio),
            "ay": nh - 1,
        }
        print(f"Baked {fid}: portrait 96x96, base sprite {nw}x{nh} (ax={manifest[fid]['ax']}, ay={manifest[fid]['ay']})")

    # Also copy full multi-pose right-facing sprites for Tibo (H01) and Poteto (H02, flipped from left to right!)
    tp_meta = json.loads((TP_SPRITES / "sprites.json").read_text())
    extra_frames: dict[str, dict] = {}

    tibo_map = {
        "H01_idle1": ("t_idle1", False),
        "H01_idle2": ("t_idle2", False),
        "H01_walk": ("t_step", False),
        "H01_jab": ("t_jab", False),
        "H01_heavy": ("t_rush1", False),
        "H01_sweep": ("t_lowpalm", False),
        "H01_launch": ("t_launch", False),
        "H01_jump": ("t_jumpkick", False),
        "H01_block": ("t_block", False),
        "H01_hit": ("t_hit", False),
        "H01_ko": ("t_ko_ground", False),
        "H02_idle1": ("p_idle1", True),
        "H02_idle2": ("p_idle2", True),
        "H02_walk": ("p_drag", True),
        "H02_jab": ("p_shove", True),
        "H02_heavy": ("p_slam_mid", True),
        "H02_sweep": ("p_slam_rec", True),
        "H02_launch": ("p_windup2", True),
        "H02_jump": ("p_super_swing", True),
        "H02_block": ("p_parry", True),
        "H02_hit": ("p_hit", True),
        "H02_ko": ("p_hit", True),
    }

    for dst_key, (src_key, flip_right) in tibo_map.items():
        src_im = Image.open(TP_SPRITES / f"{src_key}.png").convert("RGBA")
        m = tp_meta[src_key]
        if flip_right:
            src_im = src_im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            ax = m["w"] - m["ax"]
        else:
            ax = m["ax"]
        src_im.save(FIGHTERS_DIR / f"{dst_key}.png", "PNG")
        extra_frames[dst_key] = {"w": m["w"], "h": m["h"], "ax": ax, "ay": m["ay"]}

    (FIGHTERS_DIR / "manifest.json").write_text(
        json.dumps({"base": manifest, "extra": extra_frames}, indent=2),
        encoding="utf-8",
    )
    print("Wrote fighters/manifest.json")


# ==============================================================================
# SYNTHESIZE CRISP 16-BIT ARCADE SFX + 138 BPM CHIPTUNE-FM FIGHTING BGM
# ==============================================================================
SR = 44100


def write_wav(path: Path, samples: np.ndarray) -> None:
    clipped = np.clip(samples, -0.95, 0.95)
    pcm = (clipped * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        stereo = np.column_stack([pcm, pcm]).ravel()
        wf.writeframes(stereo.tobytes())


def env_exp(n: int, decay: float, attack_ms: float = 2.0) -> np.ndarray:
    t = np.arange(n) / SR
    att = np.minimum(1.0, t / max(0.0005, attack_ms / 1000.0))
    return att * np.exp(-t * decay)


def bake_audio() -> None:
    rng = np.random.default_rng(20261124)

    # 1. ui_move.wav — crisp arcade cursor blip
    n = int(SR * 0.065)
    t = np.arange(n) / SR
    sig = 0.35 * np.sign(np.sin(2 * np.pi * (880 + 440 * (t / 0.065)) * t)) * env_exp(n, 38)
    write_wav(AUDIO_DIR / "ui_move.wav", sig)

    # 2. ui_confirm.wav — classic Neo Geo two-tone confirm chime
    n = int(SR * 0.22)
    t = np.arange(n) / SR
    f = np.where(t < 0.07, 659.25, 1046.5)
    sig = 0.42 * (0.65 * np.sign(np.sin(2 * np.pi * f * t)) + 0.35 * np.sin(2 * np.pi * f * 2 * t)) * env_exp(n, 11)
    write_wav(AUDIO_DIR / "ui_confirm.wav", sig)

    # 3. whiff.wav — fast martial-arts air whoosh
    n = int(SR * 0.11)
    t = np.arange(n) / SR
    noise = rng.normal(0, 1, n)
    # Simple moving-average bandpass feel
    smooth = np.convolve(noise, np.ones(14) / 14, mode="same")
    sig = 0.28 * smooth * np.sin(np.pi * t / 0.11)
    write_wav(AUDIO_DIR / "whiff.wav", sig)

    # 4. hit_light.wav — snappy arcade jab impact
    n = int(SR * 0.12)
    t = np.arange(n) / SR
    sweep = np.sin(2 * np.pi * (290 * np.exp(-t * 28)) * t)
    snap = rng.normal(0, 1, n) * env_exp(n, 55)
    sig = 0.55 * (0.7 * sweep * env_exp(n, 24) + 0.45 * snap)
    write_wav(AUDIO_DIR / "hit_light.wav", sig)

    # 5. hit_heavy.wav — meaty arcade fierce punch / mallet smack
    n = int(SR * 0.22)
    t = np.arange(n) / SR
    sub = np.sin(2 * np.pi * (165 * np.exp(-t * 16) + 42) * t) * env_exp(n, 14)
    crunch = np.tanh(rng.normal(0, 1.8, n)) * env_exp(n, 28)
    sig = 0.68 * (0.72 * sub + 0.42 * crunch)
    write_wav(AUDIO_DIR / "hit_heavy.wav", sig)

    # 6. block.wav — metallic guard thud
    n = int(SR * 0.13)
    t = np.arange(n) / SR
    metallic = (np.sin(2 * np.pi * 520 * t) + 0.6 * np.sin(2 * np.pi * 812 * t)) * env_exp(n, 30)
    sig = 0.45 * metallic
    write_wav(AUDIO_DIR / "block.wav", sig)

    # 7. parry.wav — SF3/SF6 bright crystalline Just Defend ting!
    n = int(SR * 0.28)
    t = np.arange(n) / SR
    ring = (
        np.sin(2 * np.pi * 1318.5 * t)
        + 0.7 * np.sin(2 * np.pi * 1975.5 * t)
        + 0.4 * np.sin(2 * np.pi * 2637.0 * t)
    ) * env_exp(n, 10)
    sig = 0.48 * ring
    write_wav(AUDIO_DIR / "parry.wav", sig)

    # 8. dash.wav — BVN flash-step teleport zip!
    n = int(SR * 0.15)
    t = np.arange(n) / SR
    freq = 420 + 1680 * np.exp(-t * 22)
    phase = np.cumsum(freq) / SR
    sig = 0.38 * (0.6 * np.sin(2 * np.pi * phase) + 0.4 * rng.normal(0, 0.5, n)) * env_exp(n, 20)
    write_wav(AUDIO_DIR / "dash.wav", sig)

    # 9. special.wav — arcade energy projectile launch
    n = int(SR * 0.24)
    t = np.arange(n) / SR
    freq = 320 + 620 * (t / 0.24)
    phase = np.cumsum(freq) / SR
    fm = np.sin(2 * np.pi * phase + 2.2 * np.sin(2 * np.pi * 55 * t))
    sig = 0.44 * fm * env_exp(n, 9)
    write_wav(AUDIO_DIR / "special.wav", sig)

    # 10. crush.wav — SF6 Drive Impact armor-absorb + heavy boom
    n = int(SR * 0.32)
    t = np.arange(n) / SR
    bass = np.sin(2 * np.pi * (120 * np.exp(-t * 9) + 36) * t) * env_exp(n, 8)
    shimmer = np.sign(np.sin(2 * np.pi * (660 + 220 * np.sin(40 * t)) * t)) * env_exp(n, 16)
    sig = 0.62 * (0.75 * bass + 0.32 * shimmer)
    write_wav(AUDIO_DIR / "crush.wav", sig)

    # 11. break_429.wav — HTTP 429 Guard Crush alarm + glass shatter!
    n = int(SR * 0.48)
    t = np.arange(n) / SR
    alarm_f = np.where((t * 14).astype(int) % 2 == 0, 988.0, 740.0)
    alarm = 0.5 * np.sign(np.sin(2 * np.pi * alarm_f * t)) * env_exp(n, 4.5)
    shatter = 0.55 * rng.normal(0, 1, n) * env_exp(n, 9)
    sig = 0.65 * (alarm + shatter)
    write_wav(AUDIO_DIR / "break_429.wav", sig)

    # 12. super_flash.wav — dramatic arcade Super Freeze gong/synth flash!
    n = int(SR * 0.58)
    t = np.arange(n) / SR
    sweep_up = np.cumsum(220 + 1800 * np.minimum(1.0, t / 0.18)) / SR
    chord = (
        np.sin(2 * np.pi * sweep_up)
        + 0.7 * np.sin(2 * np.pi * 523.25 * t)
        + 0.6 * np.sin(2 * np.pi * 783.99 * t)
        + 0.5 * np.sin(2 * np.pi * 1046.5 * t)
    )
    sig = 0.52 * np.tanh(chord * 0.8) * env_exp(n, 4.2)
    write_wav(AUDIO_DIR / "super_flash.wav", sig)

    # 13. ko.wav — iconic K.O. dramatic double explosion!
    n = int(SR * 0.85)
    t = np.arange(n) / SR
    boom1 = np.sin(2 * np.pi * (95 * np.exp(-t * 6) + 28) * t) * env_exp(n, 3.8)
    t2 = np.maximum(0.0, t - 0.18)
    e2 = np.where(t >= 0.18, np.exp(-t2 * 4.5), 0.0)
    boom2 = np.sin(2 * np.pi * (110 * np.exp(-t2 * 7) + 32) * t2) * e2
    roar = rng.normal(0, 0.7, n) * (0.5 * env_exp(n, 5.0) + 0.5 * e2)
    sig = 0.72 * np.tanh(boom1 + 0.85 * boom2 + 0.55 * roar)
    write_wav(AUDIO_DIR / "ko.wav", sig)

    # 14. bgm_arcade.wav — 138 BPM 16-bar seamless 16-bit FM/Chiptune Arcade Rock Loop (~27.826s)
    bpm = 138.0
    step_sec = 60.0 / bpm / 4.0  # 16th note
    total_steps = 16 * 16  # 256 sixteenth notes = 16 bars
    total_n = int(round(total_steps * step_sec * SR))
    bgm = np.zeros(total_n, dtype=np.float64)

    def midi_hz(m: int) -> float:
        return 440.0 * (2.0 ** ((m - 69) / 12.0))

    # Progression: Cm - Ab - Bb - G (classic Japanese fighting game heroic progression!)
    bar_roots = [36, 36, 32, 34, 36, 36, 39, 38, 36, 32, 34, 31, 32, 34, 36, 43]
    lead_phrase = [
        72, 0, 75, 74, 72, 0, 67, 70,  72, 74, 75, 79, 77, 75, 74, 72,
        68, 0, 72, 75, 77, 0, 75, 72,  70, 0, 74, 77, 79, 77, 74, 71,
    ]

    for s_idx in range(total_steps):
        i0 = int(round(s_idx * step_sec * SR))
        i1 = min(total_n, i0 + int(round(step_sec * 1.8 * SR)))
        ln = i1 - i0
        if ln <= 0:
            continue
        lt = np.arange(ln) / SR
        bar = s_idx // 16
        step_in_bar = s_idx % 16

        # Driving 16th-note FM slap bass
        root = bar_roots[bar] + (12 if step_in_bar % 2 == 1 else 0)
        bf = midi_hz(root)
        bass_w = np.sin(2 * np.pi * bf * lt + 1.6 * np.exp(-lt * 25) * np.sin(2 * np.pi * bf * 2 * lt))
        bgm[i0:i1] += 0.20 * bass_w * env_exp(ln, 14)

        # Punchy Kick on 0, 6, 8, 14 & Crisp Snare on 4, 12 & Hi-hat every 2 steps
        if step_in_bar in (0, 6, 8, 14):
            bgm[i0:i1] += 0.26 * np.sin(2 * np.pi * (145 * np.exp(-lt * 26) + 44) * lt) * env_exp(ln, 16)
        if step_in_bar in (4, 12):
            bgm[i0:i1] += 0.18 * (rng.normal(0, 1, ln) * env_exp(ln, 26) + 0.5 * np.sin(2 * np.pi * 195 * lt) * env_exp(ln, 32))
        if step_in_bar % 2 == 0:
            bgm[i0:i1] += 0.05 * rng.normal(0, 1, ln) * env_exp(ln, 65)

        # Heroic pulse-wave lead melody
        m_note = lead_phrase[s_idx % len(lead_phrase)] + (12 if bar >= 8 and step_in_bar < 8 else 0)
        if m_note > 20:
            mf = midi_hz(m_note)
            vib = 1.0 + 0.004 * np.sin(2 * np.pi * 6.0 * lt)
            sq = np.tanh(2.5 * np.sin(2 * np.pi * mf * vib * lt))
            bgm[i0:i1] += 0.13 * sq * env_exp(ln, 7.5)

        # Chords on beat 0 and 8
        if step_in_bar in (0, 8):
            ci1 = min(total_n, i0 + int(round(step_sec * 7.5 * SR)))
            cln = ci1 - i0
            clt = np.arange(cln) / SR
            c_root = bar_roots[bar] + 24
            intervals = [0, 3, 7] if c_root % 12 in (0, 7) else [0, 4, 7]
            chord_sig = sum(np.sin(2 * np.pi * midi_hz(c_root + iv) * clt) for iv in intervals) / 3.0
            bgm[i0:ci1] += 0.10 * chord_sig * env_exp(cln, 3.2)

    # Normalize BGM gently around -16 LUFS peak ~0.48 so live SFX pop cleanly over it
    peak = np.max(np.abs(bgm)) + 1e-6
    bgm = bgm * (0.42 / peak)
    write_wav(AUDIO_DIR / "bgm_arcade.wav", bgm)
    print("Baked 13 SFX WAVs + bgm_arcade.wav")


if __name__ == "__main__":
    bake_stages()
    bake_portraits_and_fighters()
    bake_audio()
