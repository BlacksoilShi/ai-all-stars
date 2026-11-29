#!/usr/bin/env python3
"""
Bake 100% pixel-art multi-pose animations for ALL 17 fighters + 24 authentic 16-bit pixel projectile/VFX sprites!
Focuses Step 1: Gold-standard 20+ pose sprite sets for H01 Tibo & H02 Poteto with exact foot-baseline anchors (`ay = h - 1`),
plus crisp 11-pose sets for H03..M08 and 24 VFX/prop/cut-in assets.
"""

import json
import math
import shutil
from collections import deque
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path("/Volumes/workspace/ai/reae/studio/projects/ai-all-stars")
BRAIN = Path("/Users/dengmingli/.gemini/antigravity/brain/ebf707d9-28a7-4a8c-8a0c-af8e100ead9c")
TP_SPRITES = Path("/Volumes/workspace/ai/reae/studio/projects/tibo-vs-poteto/assets/sprites")
TP_RAW_S = Path("/Volumes/workspace/ai/reae/studio/projects/tibo-vs-poteto/assets/raw_sprites")
TP_RAW_D = Path("/Volumes/workspace/ai/reae/studio/projects/tibo-vs-poteto/design/raw")
TP_ASSETS = Path("/Volumes/workspace/ai/reae/studio/projects/tibo-vs-poteto/assets")
USER_UP = BRAIN / ".user_uploaded"

RAW_V2 = ROOT / "design" / "raw" / "v2"
RAW_V3 = ROOT / "design" / "raw" / "v3_unified"
RAW_V5 = ROOT / "design" / "raw" / "v5_clean"
RAW_VFX = ROOT / "design" / "raw" / "vfx"
RAW_VFX.mkdir(parents=True, exist_ok=True)

FIGHTERS_DIR = ROOT / "assets" / "fighters"
VFX_DIR = ROOT / "assets" / "vfx"
FIGHTERS_DIR.mkdir(parents=True, exist_ok=True)
VFX_DIR.mkdir(parents=True, exist_ok=True)

OUTLINE_RGB = (22, 14, 32)  # #160E20


# ==============================================================================
# 1. CHROMA-KEY & PIXEL DOWNSAMPLING HELPERS
# ==============================================================================
def chroma_key_magenta(im_rgb: Image.Image) -> Image.Image:
    arr = np.array(im_rgb.convert("RGB"), dtype=np.int16)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    is_mag = (g < 118) & ((r - g) > 78) & ((b - g) > 78) & (np.abs(r - b) < 88) & ((r + b) > 245)

    nl_m, lbl_m, st_m, _ = cv2.connectedComponentsWithStats(is_mag.astype(np.uint8), 8)
    border_labels = set(lbl_m[0, :].tolist()) | set(lbl_m[-1, :].tolist()) | set(lbl_m[:, 0].tolist()) | set(lbl_m[:, -1].tolist())
    keep_labels = [False] * nl_m
    for idx in range(1, nl_m):
        if idx in border_labels:
            keep_labels[idx] = True
            continue
        bx, by, bw, bh, _ = st_m[idx]
        sub_lbl = lbl_m[by : by + bh, bx : bx + bw]
        msk = sub_lbl == idx
        med_r = int(np.median(r[by : by + bh, bx : bx + bw][msk]))
        med_g = int(np.median(g[by : by + bh, bx : bx + bw][msk]))
        med_b = int(np.median(b[by : by + bh, bx : bx + bw][msk]))
        if med_g <= 32 and med_r >= 165 and med_b >= 165 and abs(med_r - med_b) < 48:
            keep_labels[idx] = True
    true_mag = np.array(keep_labels, dtype=bool)[lbl_m]

    mag_u8 = true_mag.astype(np.uint8)
    dil = cv2.dilate(mag_u8, np.ones((3, 3), np.uint8), iterations=2)
    fringe = (dil > 0) & ((r - g) > 42) & ((b - g) > 42) & (np.abs(r - b) < 95) & (g < 140)
    bg_mask = true_mag | fringe

    fg = (~bg_mask).astype(np.uint8)
    n_lbl, labels, stats, _ = cv2.connectedComponentsWithStats(fg, 8)
    clean_fg = np.zeros_like(fg)
    for i in range(1, n_lbl):
        if stats[i, cv2.CC_STAT_AREA] >= 36:
            clean_fg[labels == i] = 255

    edge_band = (clean_fg > 0) & (
        cv2.dilate((clean_fg == 0).astype(np.uint8), np.ones((3, 3), np.uint8), iterations=2) > 0
    )
    out_rgb = arr.copy()
    cast = edge_band & ((r - g) > 22) & ((b - g) > 22) & (np.abs(r - b) < 85)
    out_rgb[cast, 0] = np.minimum(out_rgb[cast, 0], np.maximum(22, g[cast] + 10))
    out_rgb[cast, 2] = np.minimum(out_rgb[cast, 2], np.maximum(32, g[cast] + 16))

    outer1 = (clean_fg > 0) & (
        cv2.dilate((clean_fg == 0).astype(np.uint8), np.ones((3, 3), np.uint8), iterations=1) > 0
    )
    bright_mag_edge = outer1 & ((r + b) > 255) & (g < 142) & (np.abs(r - b) < 72)
    clean_fg[bright_mag_edge] = 0

    rgba = np.dstack([np.clip(out_rgb, 0, 255).astype(np.uint8), clean_fg])
    return Image.fromarray(rgba, "RGBA")


def harmonize_lab_tone(
    im_rgba: Image.Image,
    ref_rgba: Image.Image,
    max_dl: float = 14.0,
    max_dab: float = 8.0,
    strength: float = 0.78,
) -> Image.Image:
    """Gently align a pose's midtone Lab (L, a, b) with ref_rgba while preserving outlines and binary alpha."""
    arr = np.array(im_rgba.convert("RGBA"), dtype=np.uint8)
    ref = np.array(ref_rgba.convert("RGBA"), dtype=np.uint8)
    a = arr[:, :, 3]
    ra = ref[:, :, 3]
    rgb = arr[:, :, :3]
    r_rgb = ref[:, :, :3]
    luma = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]
    r_luma = 0.299 * r_rgb[:, :, 0] + 0.587 * r_rgb[:, :, 1] + 0.114 * r_rgb[:, :, 2]

    cur_mask = (a > 128) & (luma > 48) & (luma < 236)
    ref_mask = (ra > 128) & (r_luma > 48) & (r_luma < 236)
    if cur_mask.sum() < 40 or ref_mask.sum() < 40:
        return im_rgba

    lab = cv2.cvtColor(rgb, cv2.COLOR_RGB2LAB).astype(np.float32)
    rlab = cv2.cvtColor(r_rgb, cv2.COLOR_RGB2LAB).astype(np.float32)
    cur_mean = lab[cur_mask].mean(axis=0)
    ref_mean = rlab[ref_mask].mean(axis=0)

    dl = float(np.clip(ref_mean[0] - cur_mean[0], -max_dl, max_dl) * strength)
    da = float(np.clip(ref_mean[1] - cur_mean[1], -max_dab, max_dab) * strength)
    db = float(np.clip(ref_mean[2] - cur_mean[2], -max_dab, max_dab) * strength)

    apply_mask = (a > 128) & (luma > 38)
    lab[apply_mask, 0] = np.clip(lab[apply_mask, 0] + dl, 0, 255)
    lab[apply_mask, 1] = np.clip(lab[apply_mask, 1] + da, 0, 255)
    lab[apply_mask, 2] = np.clip(lab[apply_mask, 2] + db, 0, 255)
    out_rgb = cv2.cvtColor(lab.astype(np.uint8), cv2.COLOR_LAB2RGB)
    out_arr = np.dstack([out_rgb, np.where(a > 128, 255, 0).astype(np.uint8)])
    return Image.fromarray(out_arr, "RGBA")


def shift_cyan_hair_to_cobalt(im_rgba: Image.Image) -> Image.Image:
    """Shift M05 DeepSeek specials sheet's lighter cyan hair to match her canonical deep cobalt-blue hair."""
    arr = np.array(im_rgba.convert("RGBA"), dtype=np.uint8)
    a = arr[:, :, 3]
    hsv = cv2.cvtColor(arr[:, :, :3], cv2.COLOR_RGB2HSV).astype(np.int16)
    # Match cyan-ish blue hair pixels (avoid skin/gold/pure-white apron)
    cyan_hair = (a > 128) & (hsv[:, :, 0] >= 84) & (hsv[:, :, 0] <= 107) & (hsv[:, :, 1] >= 75) & (hsv[:, :, 2] >= 90)
    if cyan_hair.sum() < 30:
        return im_rgba
    hsv[cyan_hair, 0] = np.clip(hsv[cyan_hair, 0] + 10, 0, 179)
    hsv[cyan_hair, 1] = np.clip((hsv[cyan_hair, 1] * 1.05).astype(np.int16), 0, 255)
    hsv[cyan_hair, 2] = np.clip((hsv[cyan_hair, 2] * 0.84).astype(np.int16), 0, 255)
    out_rgb = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2RGB)
    return Image.fromarray(np.dstack([out_rgb, np.where(a > 128, 255, 0).astype(np.uint8)]), "RGBA")


def flood_key_slate(im_rgb: Image.Image, tol: int = 12) -> Image.Image:
    """Exterior 4-connected BFS keying for slate-navy sprite sheets (tibo-moveset-v3.png)."""
    arr = np.array(im_rgb.convert("RGB"), dtype=np.int16)
    h, w, _ = arr.shape
    bg = np.median(arr[4:16, 4:24, :], axis=(0, 1))
    md = np.max(np.abs(arr - bg), axis=2) <= tol
    ext = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    for sx in range(w):
        if md[0, sx]:
            ext[0, sx] = True
            q.append((0, sx))
        if md[h - 1, sx]:
            ext[h - 1, sx] = True
            q.append((h - 1, sx))
    for sy in range(h):
        if md[sy, 0]:
            ext[sy, 0] = True
            q.append((sy, 0))
        if md[sy, w - 1]:
            ext[sy, w - 1] = True
            q.append((sy, w - 1))
    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not ext[ny, nx] and md[ny, nx]:
                ext[ny, nx] = True
                q.append((ny, nx))
    alpha = np.where(ext, 0, 255).astype(np.uint8)
    nl, lbl, st, _ = cv2.connectedComponentsWithStats((alpha > 0).astype(np.uint8), 8)
    for k in range(1, nl):
        if st[k, cv2.CC_STAT_AREA] < 35:
            alpha[lbl == k] = 0
    return Image.fromarray(np.dstack([arr.astype(np.uint8), alpha]), "RGBA")


def split_grid_auto(im: Image.Image, rows: int, cols: int, mode: str = "magenta") -> list[Image.Image]:
    rgba = chroma_key_magenta(im) if mode == "magenta" else flood_key_slate(im)
    arr = np.array(rgba)
    alpha = (arr[:, :, 3] > 0).astype(np.int32)
    h, w = alpha.shape

    y_cuts = [0]
    for r in range(1, rows):
        approx = round(h * r / rows)
        lo, hi = max(0, approx - 65), min(h, approx + 65)
        band = alpha[lo:hi].sum(axis=1)
        y_cuts.append(lo + int(np.argmin(band)))
    y_cuts.append(h)

    cells: list[Image.Image] = []
    for r in range(rows):
        y0, y1 = y_cuts[r], y_cuts[r + 1]
        sub_a = alpha[y0:y1]
        x_cuts = [0]
        for c in range(1, cols):
            approx = round(w * c / cols)
            lo, hi = max(0, approx - 75), min(w, approx + 75)
            band = sub_a[:, lo:hi].sum(axis=0)
            x_cuts.append(lo + int(np.argmin(band)))
        x_cuts.append(w)
        for c in range(cols):
            cell = rgba.crop((x_cuts[c], y0, x_cuts[c + 1], y1))
            bb = cell.getbbox()
            if bb:
                cell = cell.crop(bb)
            cells.append(cell)
    return cells


def scale_pixel_sprite(im: Image.Image, target_h: int) -> Image.Image:
    scale = target_h / max(1, im.height)
    nw = max(1, round(im.width * scale))
    nh = max(1, target_h)
    arr = np.array(im, dtype=np.float32)
    a = arr[:, :, 3:4] / 255.0
    pm = np.concatenate([arr[:, :, :3] * a, arr[:, :, 3:4]], axis=2)
    res = cv2.resize(pm, (nw, nh), interpolation=cv2.INTER_AREA)
    new_a = res[:, :, 3]
    hard_a = np.where(new_a >= 110, 255, 0).astype(np.uint8)
    safe_a = np.maximum(new_a[:, :, None] / 255.0, 1e-4)
    rgb = np.clip(res[:, :, :3] / safe_a, 0, 255).astype(np.uint8)
    rgb[hard_a == 0] = 0
    return Image.fromarray(np.dstack([rgb, hard_a]), "RGBA")


def scale_pixel_sprite_bounded(im: Image.Image, max_w: int, max_h: int) -> Image.Image:
    """Scale pixel sprite preserving aspect ratio so it fits within BOTH max_w and max_h."""
    scale = min(max_w / max(1, im.width), max_h / max(1, im.height))
    target_h = max(1, round(im.height * scale))
    return scale_pixel_sprite(im, target_h)


def keep_largest_component(im: Image.Image) -> Image.Image:
    """Keep only the primary 8-connected alpha component, stripping detached stray sparks."""
    arr = np.array(im.convert("RGBA"), dtype=np.uint8)
    a = (arr[:, :, 3] > 0).astype(np.uint8)
    nl, lbl, st, _ = cv2.connectedComponentsWithStats(a, 8)
    if nl <= 1:
        return im
    best = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
    arr[lbl != best, 3] = 0
    out = Image.fromarray(arr, "RGBA")
    bb = out.getbbox()
    return out.crop(bb) if bb else out


def compute_foot_anchor_x(im: Image.Image) -> int:
    """Compute horizontal body center from the bottom foot/stance band so limbs/weapons never yank the center."""
    arr = np.array(im)
    a = arr[:, :, 3] > 0
    h, w = a.shape
    ys, xs = np.nonzero(a)
    if len(xs) == 0:
        return w // 2
    bottom_y = int(ys.max())
    band = a[max(0, bottom_y - max(6, int(h * 0.14))) : bottom_y + 1, :]
    _, fx = np.nonzero(band)
    if len(fx) > 0:
        return int(round((fx.min() + fx.max()) / 2))
    return int(round(np.median(xs)))


# ==============================================================================
# 2. BAKE ALL 24 CRISP 16-BIT PIXEL PROJECTILE / SKILL PROP / CUTIN SPRITES
# ==============================================================================
def enforce_clean_dark_outline(im: Image.Image) -> Image.Image:
    """Eliminate any pink/white anti-aliased fringe and lock a crisp #160E20 1px outer contour."""
    arr = np.array(im.convert("RGBA"), dtype=np.int16)
    a = (arr[:, :, 3] > 0).astype(np.uint8)
    kernel = np.ones((3, 3), np.uint8)

    # Pass 1: Strip any leftover bright magenta-ring pixels on outermost 2px rim
    for _ in range(2):
        eroded = cv2.erode(a, kernel, iterations=1)
        rim = (a > 0) & (eroded == 0)
        r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
        pink_rim = rim & (r > 125) & (b > 125) & ((r - g) > 26) & ((b - g) > 26)
        arr[pink_rim, 3] = 0
        a = (arr[:, :, 3] > 0).astype(np.uint8)

    # Pass 2: Convert any pale neutral/grey/white halo pixel on outermost 1px rim cleanly into OUTLINE_RGB (#160E20)
    eroded = cv2.erode(a, kernel, iterations=1)
    rim = (a > 0) & (eroded == 0)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    luma = 0.299 * r + 0.587 * g + 0.114 * b
    chroma = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
    bright_neutral_rim = rim & (luma > 92) & (chroma < 48)
    pinkish_dark_rim = rim & ((r - g) > 16) & ((b - g) > 16)
    fix_mask = bright_neutral_rim | pinkish_dark_rim
    arr[fix_mask, 0] = OUTLINE_RGB[0]
    arr[fix_mask, 1] = OUTLINE_RGB[1]
    arr[fix_mask, 2] = OUTLINE_RGB[2]
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGBA")


def ensure_closed_dark_outline(im: Image.Image, close_bright_edges: bool = False) -> Image.Image:
    """Clean rim halos and optionally seal un-outlined bright edges with a 1px #160E20 border."""
    cleaned = enforce_clean_dark_outline(im)
    if not close_bright_edges:
        return cleaned
    w, h = cleaned.size
    padded = Image.new("RGBA", (w + 2, h + 2), (0, 0, 0, 0))
    padded.paste(cleaned, (1, 1), cleaned)
    arr = np.array(padded, dtype=np.int16)
    a = (arr[:, :, 3] > 0).astype(np.uint8)
    kernel4 = np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], dtype=np.uint8)
    eroded = cv2.erode(a, kernel4, iterations=1)
    inner_rim = (a > 0) & (eroded == 0)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    luma = 0.299 * r + 0.587 * g + 0.114 * b
    bright_rim = inner_rim & (luma > 55)
    dilated_bright = cv2.dilate(bright_rim.astype(np.uint8), kernel4, iterations=1) > 0
    outline_add = dilated_bright & (a == 0)
    arr[outline_add, 0] = OUTLINE_RGB[0]
    arr[outline_add, 1] = OUTLINE_RGB[1]
    arr[outline_add, 2] = OUTLINE_RGB[2]
    arr[outline_add, 3] = 255
    out = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGBA")
    bb = out.getbbox()
    return out.crop(bb) if bb else out


def draw_pixel_ban_emblem() -> Image.Image:
    """30x30 crisp crimson-and-gold circular safety ban (no-entry) emblem with complete 1px dark outline."""
    im = Image.new("RGBA", (30, 30), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ol = (*OUTLINE_RGB, 255)
    gold = (242, 186, 92, 255)
    crimson = (196, 46, 44, 255)
    dark_crimson = (146, 26, 28, 255)

    # Outer dark outline -> golden outer bevel -> crimson ring -> dark inner ring -> transparent center
    d.ellipse([1, 1, 28, 28], fill=ol)
    d.ellipse([2, 2, 27, 27], fill=gold)
    d.ellipse([4, 4, 25, 25], fill=crimson)
    d.pieslice([4, 4, 25, 25], 20, 200, fill=dark_crimson)
    d.ellipse([7, 7, 22, 22], fill=gold)
    d.ellipse([8, 8, 21, 21], fill=ol)
    d.ellipse([9, 9, 20, 20], fill=(0, 0, 0, 0))

    # Diagonal ban slash from bottom-left to top-right inside ring
    d.polygon([(7, 20), (20, 7), (22, 9), (9, 22)], fill=ol)
    d.polygon([(8, 20), (20, 8), (21, 9), (9, 21)], fill=gold)
    d.line([(9, 20), (20, 9)], fill=crimson, width=2)
    return im


def draw_pixel_blossom() -> Image.Image:
    im = Image.new("RGBA", (38, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    cx, cy = 22, 16
    for x0, y0, x1, y1 in [(2, 14, 15, 18), (5, 9, 16, 12), (5, 20, 16, 23)]:
        d.rectangle([x0, y0, x1, y1], fill=(54, 242, 209, 255), outline=(22, 14, 32, 255))
    for k in range(6):
        ang = k * math.pi / 3
        px = round(cx + math.cos(ang) * 9)
        py = round(cy + math.sin(ang) * 9)
        d.ellipse([px - 5, py - 5, px + 5, py + 5], fill=(54, 242, 209, 255), outline=(22, 14, 32, 255))
        d.ellipse([px - 3, py - 3, px + 3, py + 3], fill=(208, 255, 244, 255))
    d.ellipse([cx - 5, cy - 5, cx + 5, cy + 5], fill=(255, 255, 255, 255), outline=(54, 242, 209, 255))
    return im


def draw_pixel_star4() -> Image.Image:
    im = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    pts_outer = [(16, 1), (20, 11), (30, 16), (20, 21), (16, 30), (11, 21), (1, 16), (11, 11)]
    d.polygon(pts_outer, fill=(68, 142, 255, 255), outline=(22, 14, 32, 255))
    pts_mid = [(16, 4), (19, 12), (27, 16), (19, 20), (16, 27), (12, 20), (4, 16), (12, 12)]
    d.polygon(pts_mid, fill=(132, 224, 255, 255))
    d.ellipse([12, 12, 20, 20], fill=(255, 220, 92, 255), outline=(22, 14, 32, 255))
    d.rectangle([15, 15, 17, 17], fill=(255, 255, 255, 255))
    return im


def draw_pixel_mma_wave() -> Image.Image:
    im = Image.new("RGBA", (46, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.pieslice([8, 2, 44, 29], -72, 72, fill=(38, 128, 255, 255), outline=(22, 14, 32, 255))
    d.pieslice([12, 5, 42, 26], -65, 65, fill=(255, 214, 68, 255))
    d.pieslice([16, 8, 39, 23], -55, 55, fill=(255, 250, 210, 255))
    for y, x0, x1, col in [
        (7, 2, 15, (88, 198, 255, 255)),
        (12, 0, 18, (255, 214, 68, 255)),
        (16, 3, 20, (255, 255, 255, 255)),
        (20, 1, 17, (255, 214, 68, 255)),
        (24, 4, 14, (88, 198, 255, 255)),
    ]:
        d.rectangle([x0, y, x1, y + 2], fill=col, outline=(22, 14, 32, 255))
    return im


def draw_pixel_vampire_bat_wave() -> Image.Image:
    im = Image.new("RGBA", (50, 34), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    pts_outer = [(6, 6), (22, 2), (38, 5), (48, 17), (38, 29), (22, 32), (6, 28), (16, 21), (10, 17), (16, 13)]
    d.polygon(pts_outer, fill=(198, 28, 52, 255), outline=(22, 14, 32, 255))
    pts_mid = [(16, 8), (32, 6), (44, 17), (32, 28), (16, 26), (25, 17)]
    d.polygon(pts_mid, fill=(255, 196, 68, 255))
    pts_core = [(26, 11), (37, 10), (43, 17), (37, 24), (26, 23), (32, 17)]
    d.polygon(pts_core, fill=(255, 246, 220, 255))
    return im


def draw_pixel_sink_projectile(h2_im: Image.Image) -> Image.Image:
    arr = np.array(h2_im.convert("RGB"), dtype=np.int16)
    sub = arr[442:614, 174:336]
    r, g, b = sub[:, :, 0], sub[:, :, 1], sub[:, :, 2]
    bright = r + g + b
    core = (bright > 240) & (b >= r - 18) & ((r - b) <= 32)
    nl, lbl, st, _ = cv2.connectedComponentsWithStats(core.astype(np.uint8), 8)
    sink_mask = np.zeros_like(core, dtype=np.uint8)
    for k in range(1, nl):
        if st[k, cv2.CC_STAT_AREA] >= 65:
            sink_mask[lbl == k] = 1
    outlined = cv2.dilate(sink_mask, np.ones((5, 5), np.uint8), iterations=1) > 0
    rgb = sub.copy().astype(np.uint8)
    border_only = outlined & (sink_mask == 0)
    rgb[border_only] = OUTLINE_RGB
    alpha = np.where(outlined, 255, 0).astype(np.uint8)
    pil = Image.fromarray(np.dstack([rgb, alpha]), "RGBA")
    bb = pil.getbbox()
    if bb:
        pil = pil.crop(bb)
    return scale_pixel_sprite(pil, 38)


def draw_pixel_reset_button() -> Image.Image:
    """36x32 chunky 16-bit arcade pedestal + glowing red RESET dome button."""
    im = Image.new("RGBA", (36, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ol = (22, 14, 32, 255)
    # Dark metallic pedestal base
    d.rounded_rectangle([2, 20, 33, 30], radius=3, fill=(38, 46, 72, 255), outline=ol)
    d.rectangle([4, 21, 31, 23], fill=(92, 108, 152, 255))
    d.rectangle([4, 27, 31, 29], fill=(22, 26, 44, 255))
    # Cyan + crimson LED rim indicators on pedestal corners
    d.rectangle([5, 24, 7, 26], fill=(54, 242, 209, 255))
    d.rectangle([28, 24, 30, 26], fill=(255, 72, 104, 255))
    # Collar ring under dome
    d.rectangle([6, 17, 29, 20], fill=(140, 22, 46, 255), outline=ol)
    # Glossy bright-red arcade button dome
    d.rounded_rectangle([7, 4, 28, 18], radius=7, fill=(255, 43, 74, 255), outline=ol)
    # Bottom curved shadow on dome
    d.rectangle([9, 14, 26, 17], fill=(198, 20, 52, 255))
    # Specular highlight pixels top-left of dome
    d.rectangle([10, 6, 19, 8], fill=(255, 138, 156, 255))
    d.rectangle([10, 7, 14, 9], fill=(255, 224, 232, 255))
    # Tiny crisp "RST" / power emblem pixels at center
    d.rectangle([15, 11, 20, 12], fill=(255, 242, 214, 255))
    return im


def _smin(a: np.ndarray, b: np.ndarray, k: float = 2.2) -> np.ndarray:
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0.0, 1.0)
    return b * (1.0 - h) + a * h - k * h * (1.0 - h)


def draw_pixel_grokbot_blob(
    shape: str,
    base_rgb: tuple[int, int, int],
    hi_rgb: tuple[int, int, int],
    sh_rgb: tuple[int, int, int],
    rim_rgb: tuple[int, int, int] = (22, 14, 32),
) -> Image.Image:
    """
    28x28 glossy 3D-lit colorful Grok Bot mascot sprite (circle, cloud, droplet, clover,
    soft hex, pebble) with expressive pure-white eyes (no nose, no mouth) matching
    Grok Bot livestream icons & the flagship Ink-Black Orb!
    """
    size = 28
    # 2x supersampled evaluation for crisp outline & smooth eye contours, then thresholded clean RGBA
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    cx = (size - 1) * 0.5
    cy = (size - 1) * 0.5
    dx = xx - cx
    dy = yy - cy

    if shape == "orb":
        d = np.hypot(dx, dy) - 10.6
    elif shape == "cloud":
        c1 = np.hypot(dx + 4.4, dy - 1.2) - 5.5
        c2 = np.hypot(dx - 4.4, dy - 1.2) - 5.5
        c3 = np.hypot(dx + 2.2, dy + 3.8) - 5.6
        c4 = np.hypot(dx - 2.8, dy + 3.2) - 5.2
        c5 = np.hypot(dx, dy - 0.6) - 6.6
        d = _smin(_smin(c1, c2, 1.3), _smin(c3, c4, 1.3), 1.3)
        d = _smin(d, c5, 1.2)
    elif shape == "droplet":
        # Rounded bottom sphere merged smoothly with narrower upper rounded peak
        bot = np.hypot(dx, dy - 2.6) - 8.6
        mid = np.hypot(dx, dy + 2.0) - 6.0
        tip = np.hypot(dx, dy + 7.2) - 2.6
        d = _smin(bot, _smin(mid, tip, 2.8), 3.4)
    elif shape == "clover":
        # Plump 4-circle puffy clover / sakura silhouette (zero sharp concave pinch)
        l1 = np.hypot(dx + 3.5, dy + 3.5) - 6.3
        l2 = np.hypot(dx - 3.5, dy + 3.5) - 6.3
        l3 = np.hypot(dx + 3.5, dy - 3.5) - 6.3
        l4 = np.hypot(dx - 3.5, dy - 3.5) - 6.3
        ctr = np.hypot(dx, dy) - 7.8
        d = _smin(_smin(l1, l2, 1.0), _smin(l3, l4, 1.0), 1.0)
        d = np.minimum(d, ctr)
    elif shape == "hex":
        px = np.abs(dx)
        py = np.abs(dy)
        # Compact balanced rounded hexagon (all 6 sides well inside 28x28 bounds)
        hx = np.maximum(px * 0.8660254 + py * 0.5, py) - 7.3
        d = hx - 2.3
    else:  # pebble
        u = dx / np.maximum(6.0, 10.3 - 0.7 * (dy / 10.5))
        v = dy / 9.7
        d = ((np.abs(u) ** 3.2 + np.abs(v) ** 3.2) ** (1.0 / 3.2) - 1.0) * 9.7

    inside = d <= 0.0
    outline = (d > 0.0) & (d <= 1.25)

    # Spherical surface lighting (light from top-left (-0.45, -0.58, 0.68))
    nx = np.clip(dx / 11.2, -0.95, 0.95)
    ny = np.clip(dy / 11.2, -0.95, 0.95)
    nz = np.sqrt(np.maximum(0.05, 1.0 - np.clip(nx * nx + ny * ny, 0.0, 0.96)))
    ndotl = np.clip((-0.45 * nx - 0.58 * ny + 0.68 * nz), 0.0, 1.0)

    sh_a = np.array(sh_rgb, dtype=np.float32)
    ba_a = np.array(base_rgb, dtype=np.float32)
    hi_a = np.array(hi_rgb, dtype=np.float32)

    shade_t = np.clip((ndotl - 0.25) / 0.70, 0.0, 1.0)
    rgb = np.zeros((size, size, 3), dtype=np.float32)
    for c in range(3):
        lo_mix = sh_a[c] + (ba_a[c] - sh_a[c]) * np.clip(ndotl / 0.45, 0.0, 1.0)
        hi_mix = ba_a[c] + (hi_a[c] - ba_a[c]) * np.clip((shade_t - 0.35) / 0.65, 0.0, 1.0)
        rgb[:, :, c] = np.where(ndotl < 0.45, lo_mix, hi_mix)

    # Glossy specular sheen on upper-left brow (very clean, never noisy)
    hx = (dx + 4.0) / 3.2
    hy = (dy + 4.4) / 2.2
    spec = np.exp(-1.6 * (hx * hx + hy * hy)) * (0.48 if shape == "orb" else 0.58)
    for c in range(3):
        rgb[:, :, c] = rgb[:, :, c] + (255.0 - rgb[:, :, c]) * np.clip(spec, 0.0, 0.75)

    # Subtle bottom-right bounce rim on dark Orb so its glossy curve feels 3D
    if shape == "orb":
        rim_sheen = np.clip((d + 2.2) / 2.2, 0.0, 1.0) * np.clip((nx * 0.4 + ny * 0.7), 0.0, 1.0) * 0.42
        for c in range(3):
            rgb[:, :, c] = rgb[:, :, c] + (hi_a[c] - rgb[:, :, c]) * rim_sheen

    # Pure crisp white expressive oval/capsule eyes (NO nose, NO mouth!)
    def eye_mask(ex: float, ey: float, rx: float, ry: float, deg: float = 0.0) -> np.ndarray:
        th = math.radians(deg)
        ct, st = math.cos(th), math.sin(th)
        ex_dx = xx - ex
        ex_dy = yy - ey
        rxp = ex_dx * ct + ex_dy * st
        ryp = -ex_dx * st + ex_dy * ct
        return (rxp / rx) ** 2 + (ryp / ry) ** 2 <= 1.0

    if shape == "orb":
        # Match user reference: tilted white oval eyes shifted cleanly upper-right
        e_mask = eye_mask(13.8, 11.4, 1.65, 2.55, -20.0) | eye_mask(18.6, 10.2, 1.55, 2.4, -20.0)
    elif shape == "cloud":
        e_mask = eye_mask(11.6, 13.0, 1.55, 2.75, -4.0) | eye_mask(17.1, 12.6, 1.55, 2.75, -4.0)
    elif shape == "droplet":
        e_mask = eye_mask(11.4, 15.1, 1.6, 2.65, -6.0) | eye_mask(16.9, 14.6, 1.6, 2.65, -6.0)
    elif shape == "clover":
        e_mask = eye_mask(11.1, 13.4, 1.55, 2.65, 8.0) | eye_mask(16.9, 13.4, 1.55, 2.65, -8.0)
    elif shape == "hex":
        e_mask = eye_mask(11.2, 13.1, 1.55, 2.75, 0.0) | eye_mask(16.9, 13.1, 1.55, 2.75, 0.0)
    else:  # pebble
        e_mask = eye_mask(11.3, 13.4, 1.55, 2.3, 0.0) | eye_mask(16.9, 12.8, 1.6, 2.95, 0.0)

    rgb[e_mask & inside] = 255.0
    rgb[outline] = np.array(rim_rgb, dtype=np.float32)

    alpha = np.where(inside | outline, 255, 0).astype(np.uint8)
    rgba = np.dstack([np.clip(np.round(rgb), 0, 255).astype(np.uint8), alpha])
    return Image.fromarray(rgba, "RGBA")


def draw_pixel_grokbot_app_card() -> Image.Image:
    """40x32 dark-mode desktop GrokBot App card featuring white orb emblem, bot roster dots & ✓."""
    im = Image.new("RGBA", (40, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ol = (22, 14, 32, 255)
    # Dark-mode window frame with cool steel rim
    d.rounded_rectangle([1, 1, 38, 30], radius=3, fill=(17, 22, 38, 255), outline=(74, 88, 124, 255))
    # Title bar
    d.rectangle([2, 2, 37, 7], fill=(36, 45, 72, 255))
    d.line([(2, 8), (37, 8)], fill=ol, width=1)
    # Traffic light dots
    d.rectangle([4, 4, 5, 5], fill=(255, 92, 114, 255))
    d.rectangle([7, 4, 8, 5], fill=(255, 206, 86, 255))
    d.rectangle([10, 4, 11, 5], fill=(64, 232, 148, 255))
    # Clean glossy Ink-Black white-eyed Orb emblem inside dark card (crisp 1px cool rim)
    d.ellipse([4, 10, 17, 23], fill=(12, 14, 22, 255), outline=(188, 206, 240, 255))
    d.rectangle([9, 14, 10, 17], fill=(255, 255, 255, 255))
    d.rectangle([13, 13, 14, 16], fill=(255, 255, 255, 255))
    # Tiny rainbow GrokBot roster status dots along bottom-left footer
    for idx, col in enumerate([
        (32, 148, 255, 255),
        (255, 109, 36, 255),
        (255, 69, 130, 255),
        (28, 212, 120, 255),
    ]):
        bx = 5 + idx * 4
        d.rectangle([bx, 26, bx + 2, 28], fill=col)
    # Clean UI transcript lines on right half
    d.rectangle([20, 11, 35, 13], fill=(255, 242, 214, 255))
    d.rectangle([20, 15, 32, 17], fill=(120, 198, 255, 255))
    d.rectangle([20, 19, 28, 21], fill=(140, 178, 224, 255))
    # Emerald verified ✓ badge in bottom-right corner
    d.rounded_rectangle([30, 22, 37, 29], radius=2, fill=(38, 224, 138, 255), outline=ol)
    d.line([(32, 25), (33, 27), (36, 23)], fill=(255, 255, 255, 255), width=1)
    return im


def draw_pixel_strawberry() -> Image.Image:
    """24x24 plump 16-bit Sam Strawberry hype icon."""
    im = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ol = (22, 14, 32, 255)
    # Red berry body
    d.polygon([(5, 8), (19, 8), (20, 14), (15, 21), (12, 22), (9, 21), (4, 14)], fill=(235, 38, 72, 255), outline=ol)
    d.polygon([(14, 9), (18, 10), (19, 14), (15, 20), (12, 21)], fill=(176, 18, 48, 255))
    d.ellipse([6, 9, 11, 13], fill=(255, 132, 154, 255))
    # Bright seeds
    for sx, sy in [(8, 13), (12, 12), (16, 13), (10, 17), (14, 17), (12, 19)]:
        d.rectangle([sx, sy, sx + 1, sy + 1], fill=(255, 232, 168, 255))
    # Green leaf crown + stem
    d.polygon([(5, 8), (8, 5), (12, 7), (16, 5), (19, 8), (15, 10), (12, 9), (9, 10)], fill=(54, 218, 106, 255), outline=ol)
    d.rectangle([11, 3, 13, 6], fill=(38, 168, 78, 255), outline=ol)
    return im


def draw_pixel_ultra_slash() -> Image.Image:
    """32x32 glowing electric-cyan 6-petal OpenAI Ultra Slash saw-disc."""
    im = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ol = (22, 14, 32, 255)
    cx, cy = 16, 16
    d.ellipse([2, 2, 30, 30], fill=(32, 228, 212, 255), outline=ol)
    for k in range(6):
        ang = k * math.pi / 3
        nx = cx + math.cos(ang) * 14
        ny = cy + math.sin(ang) * 14
        p1x = cx + math.cos(ang + 0.34) * 7
        p1y = cy + math.sin(ang + 0.34) * 7
        p2x = cx + math.cos(ang - 0.34) * 7
        p2y = cy + math.sin(ang - 0.34) * 7
        d.polygon([(round(p2x), round(p2y)), (round(nx), round(ny)), (round(p1x), round(p1y))], fill=(214, 255, 250, 255), outline=ol)
    d.ellipse([9, 9, 23, 23], fill=(116, 255, 240, 255), outline=ol)
    d.ellipse([12, 12, 20, 20], fill=(255, 255, 255, 255))
    return im


def draw_pixel_claude_spark() -> Image.Image:
    """32x32 iconic warm Anthropic terracotta-orange 8-ray asterisk Spark (*)."""
    im = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ol = (22, 14, 32, 255)
    cx, cy = 16, 16
    # Outer dark outline pass via thick rays + terracotta fill + warm gold core
    rays = [
        (16, 2), (26, 6), (30, 16), (26, 26),
        (16, 30), (6, 26), (2, 16), (6, 6),
    ]
    for rx, ry in rays:
        dx = rx - cx
        dy = ry - cy
        px, py = -dy * 0.17, dx * 0.17
        poly = [(round(cx + px), round(cy + py)), (rx, ry), (round(cx - px), round(cy - py))]
        d.polygon(poly, fill=(217, 119, 87, 255), outline=ol)
    for rx, ry in rays:
        ix = cx + (rx - cx) * 0.72
        iy = cy + (ry - cy) * 0.72
        dx, dy = ix - cx, iy - cy
        px, py = -dy * 0.14, dx * 0.14
        poly = [(round(cx + px), round(cy + py)), (round(ix), round(iy)), (round(cx - px), round(cy - py))]
        d.polygon(poly, fill=(255, 198, 128, 255))
    d.ellipse([11, 11, 21, 21], fill=(255, 240, 208, 255), outline=(217, 119, 87, 255))
    d.rectangle([14, 14, 18, 18], fill=(255, 255, 255, 255))
    return im


def draw_pixel_golden_gate() -> Image.Image:
    """48x30 mini International-Orange Golden Gate Bridge arch + shockwave node."""
    im = Image.new("RGBA", (48, 30), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ol = (22, 14, 32, 255)
    red_o = (240, 82, 40, 255)
    hi_o = (255, 168, 104, 255)
    sh_o = (162, 42, 18, 255)
    # Glowing terracotta base road & shockwave
    d.rectangle([2, 23, 45, 28], fill=(255, 204, 126, 255), outline=ol)
    d.rectangle([1, 19, 46, 23], fill=red_o, outline=ol)
    d.rectangle([2, 20, 45, 21], fill=hi_o)
    # Twin Art-Deco towers
    for tx in (12, 32):
        d.rectangle([tx, 4, tx + 4, 23], fill=red_o, outline=ol)
        d.rectangle([tx + 1, 5, tx + 2, 22], fill=hi_o)
        d.rectangle([tx + 3, 5, tx + 3, 22], fill=sh_o)
        d.rectangle([tx, 9, tx + 4, 11], fill=ol)
        d.rectangle([tx, 14, tx + 4, 16], fill=ol)
    # Suspension main cables & vertical suspender lines
    d.line([(2, 19), (13, 5), (24, 15), (34, 5), (45, 19)], fill=hi_o, width=2)
    for sx in range(6, 43, 3):
        if abs(sx - 14) <= 2 or abs(sx - 34) <= 2:
            continue
        top_y = round(5 + abs(((sx - 24) if 14 <= sx <= 34 else (sx - (12 if sx < 14 else 36))) * 0.95))
        d.line([(sx, max(7, min(18, top_y))), (sx, 19)], fill=(255, 214, 162, 255), width=1)
    return im


def draw_pixel_ban_notice() -> Image.Image:
    """36x26 crimson Account Disabled email alert icon."""
    im = Image.new("RGBA", (36, 26), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ol = (22, 14, 32, 255)
    d.rounded_rectangle([1, 1, 34, 24], radius=3, fill=(24, 14, 28, 255), outline=(255, 59, 92, 255))
    d.rectangle([3, 3, 32, 7], fill=(176, 22, 48, 255))
    d.ellipse([5, 10, 17, 22], fill=(255, 59, 92, 255), outline=ol)
    d.line([(8, 13), (14, 19)], fill=(255, 255, 255, 255), width=2)
    d.line([(14, 13), (8, 19)], fill=(255, 255, 255, 255), width=2)
    d.rectangle([20, 11, 32, 13], fill=(255, 214, 220, 255))
    d.rectangle([20, 15, 29, 17], fill=(255, 118, 138, 255))
    d.rectangle([20, 19, 26, 21], fill=(208, 72, 96, 255))
    return im


def draw_pixel_whale_wave() -> Image.Image:
    """48x28 DeepSeek electric-cyan surging pixel whale projectile."""
    im = Image.new("RGBA", (48, 28), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ol = (22, 14, 32, 255)
    # Tail fluke (left) + thick cyan body + smiling eye + dorsal crest
    d.polygon([(3, 9), (10, 14), (3, 21), (7, 24), (16, 17), (16, 13), (7, 6)], fill=(14, 165, 233, 255), outline=ol)
    d.ellipse([11, 5, 44, 24], fill=(14, 165, 233, 255), outline=ol)
    d.pieslice([14, 14, 41, 24], 0, 180, fill=(186, 230, 253, 255), outline=ol)
    d.ellipse([16, 7, 39, 14], fill=(56, 189, 248, 255))
    # Fin & spray spout
    d.polygon([(24, 17), (30, 19), (26, 26), (20, 22)], fill=(2, 132, 199, 255), outline=ol)
    d.rectangle([27, 2, 29, 5], fill=(125, 211, 252, 255), outline=ol)
    d.rectangle([24, 1, 26, 3], fill=(224, 242, 254, 255))
    d.rectangle([30, 1, 32, 3], fill=(224, 242, 254, 255))
    # Bright eye
    d.rectangle([36, 11, 39, 14], fill=ol)
    d.rectangle([37, 11, 37, 12], fill=(255, 255, 255, 255))
    return im


def draw_pixel_mit_monolith() -> Image.Image:
    """38x44 DeepSeek MIT R1 Open-Source Weights data monolith."""
    im = Image.new("RGBA", (38, 44), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ol = (22, 14, 32, 255)
    d.rounded_rectangle([3, 2, 34, 41], radius=4, fill=(16, 32, 58, 255), outline=ol)
    d.rounded_rectangle([5, 4, 32, 39], radius=3, fill=(24, 52, 92, 255), outline=(56, 189, 248, 255))
    d.rectangle([8, 7, 29, 13], fill=(56, 189, 248, 255), outline=ol)
    d.rectangle([10, 9, 27, 11], fill=(240, 249, 255, 255))
    # Pixel circuit lines + R1 badge bars
    for ry, w in [(17, 18), (22, 14), (27, 20), (32, 16)]:
        d.rectangle([9, ry, 9 + w, ry + 2], fill=(125, 211, 252, 255))
    d.rectangle([24, 34, 29, 37], fill=(250, 204, 21, 255))
    return im


def draw_pixel_dgx_oven() -> Image.Image:
    """44x42 Jensen Huang iconic stainless-steel kitchen oven with fiery gold interior."""
    im = Image.new("RGBA", (44, 42), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ol = (22, 14, 32, 255)
    # Stainless outer body
    d.rectangle([3, 4, 40, 40], fill=(148, 163, 184, 255), outline=ol)
    d.rectangle([5, 6, 38, 11], fill=(203, 213, 225, 255))
    # Control knobs
    for kx in (9, 16, 28, 35):
        d.rectangle([kx - 1, 7, kx + 1, 9], fill=(22, 14, 32, 255))
    # Glowing molten oven window
    d.rectangle([7, 14, 36, 31], fill=(249, 115, 22, 255), outline=ol)
    d.rectangle([9, 16, 34, 29], fill=(250, 204, 21, 255))
    d.rectangle([13, 21, 30, 24], fill=(118, 185, 0, 255), outline=ol)
    # Chrome oven handle bar & bottom drawer
    d.rectangle([8, 12, 35, 14], fill=(241, 245, 249, 255), outline=ol)
    d.rectangle([7, 33, 36, 38], fill=(100, 116, 139, 255), outline=ol)
    return im


def draw_pixel_dgx_pan() -> Image.Image:
    """40x22 Sizzling DGX SuperPOD GPU baking tray."""
    im = Image.new("RGBA", (40, 22), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ol = (22, 14, 32, 255)
    d.polygon([(2, 13), (9, 7), (35, 7), (38, 13), (33, 18), (6, 18)], fill=(100, 116, 139, 255), outline=ol)
    d.polygon([(5, 13), (10, 9), (33, 9), (35, 13)], fill=(203, 213, 225, 255))
    # Glowing Blackwell silicon die sitting on the hot baking sheet
    d.rectangle([13, 4, 28, 14], fill=(118, 185, 0, 255), outline=ol)
    d.rectangle([16, 6, 25, 12], fill=(250, 204, 21, 255), outline=ol)
    d.rectangle([19, 8, 22, 10], fill=(255, 255, 255, 255))
    return im


def draw_pixel_blackwell_nuke() -> Image.Image:
    """34x42 Burning orbital Blackwell B200 GPU monolith warhead."""
    im = Image.new("RGBA", (34, 42), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ol = (22, 14, 32, 255)
    # Trailing gold/green re-entry fins at top
    d.polygon([(8, 14), (17, 2), (26, 14)], fill=(250, 204, 21, 255), outline=ol)
    d.polygon([(12, 14), (17, 6), (22, 14)], fill=(163, 230, 53, 255))
    # Chunky green-gold GPU monolith payload
    d.rounded_rectangle([5, 13, 28, 36], radius=3, fill=(32, 48, 34, 255), outline=ol)
    d.rectangle([7, 15, 26, 34], fill=(118, 185, 0, 255), outline=ol)
    d.rectangle([11, 19, 22, 30], fill=(250, 204, 21, 255), outline=ol)
    d.rectangle([14, 22, 19, 27], fill=(255, 255, 255, 255))
    # Nose cone impact tip
    d.polygon([(9, 36), (24, 36), (17, 40)], fill=(255, 255, 255, 255), outline=ol)
    return im


def draw_pixel_amd_wafer() -> Image.Image:
    """32x32 Crisp AMD Ryzen crimson-silver-gold octagonal silicon wafer boomerang."""
    im = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ol = (22, 14, 32, 255)
    d.ellipse([2, 2, 29, 29], fill=(203, 213, 225, 255), outline=ol)
    d.ellipse([5, 5, 26, 26], fill=(225, 29, 72, 255), outline=ol)
    # 2x2 Zen chiplet dies in crimson/gold
    for cx, cy in [(8, 8), (17, 8), (8, 17), (17, 17)]:
        d.rectangle([cx, cy, cx + 6, cy + 6], fill=(250, 204, 21, 255), outline=ol)
        d.rectangle([cx + 2, cy + 2, cx + 4, cy + 4], fill=(255, 255, 255, 255))
    return im


def draw_pixel_mi300x_chip() -> Image.Image:
    """48x46 Massive AMD Instinct MI300X multi-chiplet silver & crimson-gold AI superchip."""
    im = Image.new("RGBA", (48, 46), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ol = (22, 14, 32, 255)
    # Thick brushed metallic substrate base
    d.rounded_rectangle([2, 4, 45, 41], radius=4, fill=(148, 163, 184, 255), outline=ol)
    d.rounded_rectangle([4, 6, 43, 39], radius=3, fill=(226, 232, 240, 255), outline=ol)
    d.rectangle([6, 8, 41, 37], fill=(159, 18, 57, 255), outline=ol)
    # 12 gleaming XCD / HBM3 gold-red chiplets
    for r in range(3):
        for c in range(4):
            cx = 9 + c * 8
            cy = 11 + r * 8
            d.rectangle([cx, cy, cx + 5, cy + 5], fill=(250, 204, 21, 255), outline=ol)
            d.rectangle([cx + 1, cy + 1, cx + 3, cy + 3], fill=(255, 78, 96, 255))
    # Copper gold contact pins on bottom rim
    for px in range(6, 42, 3):
        d.rectangle([px, 41, px + 1, 44], fill=(250, 204, 21, 255))
    return im


def draw_pixel_cybertruck() -> Image.Image:
    """66x36 Low-poly angular brushed stainless-steel Cybertruck facing right."""
    im = Image.new("RGBA", (66, 36), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ol = (22, 14, 32, 255)
    # Angular stainless body polygon + glass wedge
    d.polygon([(3, 25), (6, 13), (30, 5), (61, 15), (63, 25)], fill=(203, 213, 225, 255), outline=ol)
    d.polygon([(14, 15), (30, 7), (48, 14), (48, 16)], fill=(30, 41, 59, 255), outline=ol)
    d.polygon([(4, 24), (62, 24), (61, 20), (5, 20)], fill=(100, 116, 139, 255))
    # Signature full-width front white LED lightbar + rear red bar
    d.rectangle([57, 15, 63, 18], fill=(224, 247, 255, 255), outline=ol)
    d.rectangle([2, 14, 6, 17], fill=(255, 59, 92, 255), outline=ol)
    # Chunky polygonal wheel arches + tires
    for wx in (14, 50):
        d.ellipse([wx - 8, 20, wx + 8, 35], fill=(24, 28, 40, 255), outline=ol)
        d.ellipse([wx - 4, 24, wx + 4, 31], fill=(148, 163, 184, 255), outline=ol)
    return im


def draw_pixel_mechazilla() -> Image.Image:
    """44x58 SpaceX Mechazilla launch tower with twin horizontal Chopsticks catch arms."""
    im = Image.new("RGBA", (44, 58), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ol = (22, 14, 32, 255)
    # Vertical steel truss mast on left
    d.rectangle([4, 4, 17, 55], fill=(51, 65, 85, 255), outline=ol)
    for y in range(7, 52, 7):
        d.line([(5, y), (16, y + 6)], fill=(148, 163, 184, 255), width=2)
        d.line([(16, y), (5, y + 6)], fill=(100, 116, 139, 255), width=1)
    # Twin horizontal Chopstick arms extending right
    for ay in (14, 24):
        d.rectangle([14, ay, 41, ay + 5], fill=(148, 163, 184, 255), outline=ol)
        d.rectangle([36, ay + 1, 40, ay + 4], fill=(255, 140, 56, 255))
    # Gantry warning lights
    d.rectangle([7, 2, 14, 5], fill=(255, 78, 96, 255), outline=ol)
    return im


def draw_pixel_starship() -> Image.Image:
    """28x52 Gleaming stainless-steel SpaceX Starship descending with orange Raptor plume."""
    im = Image.new("RGBA", (28, 52), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ol = (22, 14, 32, 255)
    # Top plasma tail/re-entry fins + inverted downward stainless hull
    d.polygon([(8, 14), (14, 1), (20, 14)], fill=(255, 115, 29, 255), outline=ol)
    d.polygon([(11, 13), (14, 4), (17, 13)], fill=(254, 240, 138, 255))
    # Forward aerodynamic flaps
    d.polygon([(2, 34), (8, 28), (8, 39)], fill=(71, 85, 105, 255), outline=ol)
    d.polygon([(25, 34), (19, 28), (19, 39)], fill=(71, 85, 105, 255), outline=ol)
    # Cylindrical stainless body & pointed bottom nosecone
    d.rectangle([8, 13, 19, 39], fill=(203, 213, 225, 255), outline=ol)
    d.rectangle([10, 14, 14, 38], fill=(241, 245, 249, 255))
    d.polygon([(8, 39), (19, 39), (14, 50)], fill=(148, 163, 184, 255), outline=ol)
    return im


def clean_fan_jpeg_smears(im: Image.Image) -> Image.Image:
    """Keep only the primary folding-fan body and drop surrounding low-contrast wind-smear arcs."""
    arr = np.array(im.convert("RGBA"), dtype=np.uint8)
    a = (arr[:, :, 3] > 0).astype(np.uint8)
    nl, lbl, st, _ = cv2.connectedComponentsWithStats(a, 8)
    if nl <= 1:
        return im
    best = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
    arr[lbl != best, 3] = 0
    out = Image.fromarray(arr, "RGBA")
    bb = out.getbbox()
    return out.crop(bb) if bb else out


def pad_transparent(im: Image.Image, pad: int = 4) -> Image.Image:
    out = Image.new("RGBA", (im.width + pad * 2, im.height + pad * 2), (0, 0, 0, 0))
    out.paste(im, (pad, pad), im)
    return out


def bake_vfx_sprites() -> dict[str, dict]:
    p1_src = BRAIN / "vfx_props_1_v2_1795525445089.jpg"
    p3_src = BRAIN / "vfx_props_3_1795525404722.jpg"
    shutil.copyfile(p1_src, RAW_VFX / "vfx-props-1.jpg")
    shutil.copyfile(p3_src, RAW_VFX / "vfx-props-3.jpg")

    cells1 = split_grid_auto(Image.open(RAW_VFX / "vfx-props-1.jpg"), 2, 3)
    cells3 = split_grid_auto(Image.open(RAW_VFX / "vfx-props-3.jpg"), 2, 3)

    h2 = Image.open(RAW_V2 / "humans-2-scientists.png").convert("RGB")

    close_outline_keys = {"proj_spinner", "proj_seal_trap"}
    cells_cleanup_keys = {
        "proj_slash", "proj_orb_beam", "proj_hex_pulse", "proj_kline", "proj_gpu_chip",
        "proj_spinner", "proj_chat_bubble", "proj_fan", "proj_prism", "proj_seal_trap", "prop_rice_bowl",
    }

    vfx_specs: list[tuple[str, Image.Image, int]] = [
        ("proj_slash", cells1[0], 34),
        ("proj_orb_beam", cells1[1], 32),
        ("proj_hex_pulse", cells1[2], 34),
        ("proj_kline", cells1[3], 34),
        ("proj_gpu_chip", cells1[4], 32),
        ("proj_amd_wafer", draw_pixel_amd_wafer(), 30),
        ("prop_mi300x_chip", draw_pixel_mi300x_chip(), 46),
        ("proj_cybertruck", draw_pixel_cybertruck(), 36),
        ("prop_mechazilla", draw_pixel_mechazilla(), 58),
        ("proj_starship", draw_pixel_starship(), 52),
        ("proj_sink", draw_pixel_sink_projectile(h2), 38),
        ("proj_mma_wave", draw_pixel_mma_wave(), 32),
        ("proj_blossom", draw_pixel_blossom(), 32),
        ("proj_book_page", draw_pixel_ban_emblem(), 30),
        ("proj_star4", draw_pixel_star4(), 30),
        ("proj_bat", draw_pixel_vampire_bat_wave(), 34),
        ("proj_spinner", cells3[0], 36),
        ("proj_chat_bubble", cells3[1], 30),
        ("proj_fan", clean_fan_jpeg_smears(cells3[2]), 34),
        ("proj_prism", cells3[3], 30),
        ("proj_seal_trap", cells3[4], 24),
        ("prop_rice_bowl", cells3[5], 30),
        ("prop_reset_btn", draw_pixel_reset_button(), 32),
        ("prop_grokbot_ink", draw_pixel_grokbot_blob("orb", (16, 19, 28), (68, 80, 112), (5, 6, 10), (48, 56, 80)), 28),
        ("prop_grokbot_cyan", draw_pixel_grokbot_blob("cloud", (32, 148, 255), (122, 218, 255), (18, 86, 198), (18, 36, 76)), 28),
        ("prop_grokbot_egg", draw_pixel_grokbot_blob("droplet", (255, 109, 36), (255, 194, 96), (194, 62, 12), (72, 24, 8)), 28),
        ("prop_grokbot_pink", draw_pixel_grokbot_blob("clover", (255, 69, 130), (255, 162, 198), (188, 28, 86), (72, 14, 38)), 28),
        ("prop_grokbot_mint", draw_pixel_grokbot_blob("hex", (28, 212, 120), (128, 255, 190), (14, 142, 78), (10, 56, 32)), 28),
        ("prop_grokbot_purple", draw_pixel_grokbot_blob("pebble", (139, 78, 255), (198, 164, 255), (88, 37, 189), (38, 16, 82)), 28),
        ("prop_grokbot_app", draw_pixel_grokbot_app_card(), 32),
        ("prop_strawberry", draw_pixel_strawberry(), 24),
        ("prop_ultra_slash", draw_pixel_ultra_slash(), 32),
        ("prop_claude_spark", draw_pixel_claude_spark(), 32),
        ("prop_golden_gate", draw_pixel_golden_gate(), 30),
        ("prop_ban_notice", draw_pixel_ban_notice(), 26),
        ("proj_whale", draw_pixel_whale_wave(), 28),
        ("prop_mit_monolith", draw_pixel_mit_monolith(), 44),
        ("prop_dgx_oven", draw_pixel_dgx_oven(), 42),
        ("proj_dgx_pan", draw_pixel_dgx_pan(), 22),
        ("proj_blackwell_nuke", draw_pixel_blackwell_nuke(), 42),
    ]

    vfx_meta: dict[str, dict] = {}
    for name, raw_im, th in vfx_specs:
        if name in cells_cleanup_keys:
            padded = pad_transparent(raw_im, 4)
            scaled = scale_pixel_sprite(padded, round(th * padded.height / max(1, raw_im.height)))
            bb = scaled.getbbox()
            if bb:
                scaled = scaled.crop(bb)
            spr = ensure_closed_dark_outline(scaled, close_bright_edges=(name in close_outline_keys or name == "proj_fan"))
        else:
            spr = raw_im if raw_im.height == th else scale_pixel_sprite(raw_im, th)
        spr.save(VFX_DIR / f"{name}.png", "PNG")
        vfx_meta[name] = {"w": spr.width, "h": spr.height}

    for tp_name, dst_name in [
        ("mini_potato.png", "proj_potato.png"),
        ("shiba_sit1.png", "shiba_sit1.png"),
        ("shiba_sit2.png", "shiba_sit2.png"),
        ("shiba_run1.png", "shiba_run1.png"),
        ("shiba_run2.png", "shiba_run2.png"),
        ("shiba_pounce.png", "shiba_pounce.png"),
    ]:
        im = Image.open(TP_SPRITES / tp_name).convert("RGBA")
        im.save(VFX_DIR / dst_name, "PNG")
        key = dst_name.replace(".png", "")
        vfx_meta[key] = {"w": im.width, "h": im.height}

    (VFX_DIR / "manifest.json").write_text(json.dumps(vfx_meta, indent=2), encoding="utf-8")
    return vfx_meta


# ==============================================================================
# 3. GOLD-STANDARD 20-POSE SPRITE BUILDERS FOR H01 TIBO & H02 POTETO
# ==============================================================================
def strip_sole_floor_shadow(base_spr: Image.Image) -> Image.Image:
    arr = np.array(base_spr, dtype=np.uint8)
    h, w, _ = arr.shape
    for ry in range(max(0, h - 3), h):
        row_rgb = arr[ry, :, :3].astype(np.int16)
        row_a = arr[ry, :, 3] > 0
        above_empty = arr[max(0, ry - 4), :, 3] == 0
        floor_bar = row_a & above_empty & (row_rgb.sum(axis=1) < 52)
        arr[ry, floor_bar, 3] = 0
    pil = Image.fromarray(arr, "RGBA")
    bb = pil.getbbox()
    return pil.crop(bb) if bb else pil


def warp_pixel_pose(clean_spr: Image.Image, ax: int, fn_offset) -> tuple[Image.Image, int, int]:
    src = np.array(clean_spr, dtype=np.uint8)
    h, w, _ = src.shape
    pad_x, pad_y = 28, 32
    cw, ch = w + pad_x * 2, h + pad_y * 2
    c_ax = ax + pad_x

    padded = np.zeros((ch, cw, 4), dtype=np.uint8)
    padded[pad_y : pad_y + h, pad_x : pad_x + w] = src

    yy, xx = np.meshgrid(np.arange(ch, dtype=np.float32), np.arange(cw, dtype=np.float32), indexing="ij")
    nx = (xx - c_ax) / max(1.0, w * 0.5)
    ny = np.clip((yy - pad_y) / max(1.0, h - 1.0), -0.25, 1.25)

    ox, oy = fn_offset(nx, ny)
    map_x = (xx - ox).astype(np.float32)
    map_y = (yy - oy).astype(np.float32)

    warped = cv2.remap(padded, map_x, map_y, interpolation=cv2.INTER_NEAREST, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
    pil = Image.fromarray(warped, "RGBA")
    bb = pil.getbbox()
    if not bb:
        return clean_spr, ax, h - 1
    cropped = pil.crop(bb)
    new_ax = max(0, min(cropped.width - 1, round(c_ax - bb[0])))
    return cropped, new_ax, cropped.height - 1


def compute_torso_anchor_x(im: Image.Image) -> int:
    """Mean X of opaque pixels across the middle torso band (y in 30%..70%), avoiding off-center raised/dangling feet."""
    arr = np.array(im, dtype=np.uint8)
    h, w, _ = arr.shape
    band = arr[int(h * 0.30) : int(h * 0.70), :, 3] > 20
    xs = np.where(band)[1]
    return int(np.mean(xs)) if len(xs) else w // 2


def deepen_crouch_pose(im: Image.Image, ax: int, drop_px: float) -> tuple[Image.Image, int, int]:
    """Fold knees vertically while keeping head crisp 1:1 and soles pinned at the bottom baseline."""
    sigm = lambda v, k=10.0: 1.0 / (1.0 + np.exp(-np.clip(v * k, -20, 20)))
    return warp_pixel_pose(
        im,
        ax,
        lambda _nx, ny: (0.0, drop_px * (1.0 - sigm(ny - 0.72, 14.0))),
    )


def match_tibo_v3_hair_tone(im: Image.Image) -> Image.Image:
    """Darken bright ginger-orange hair pixels from V2 fallback frames to match V3 Tibo's dark chestnut brown."""
    arr = np.array(im, dtype=np.int16)
    r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    # Bright ginger hair in V2 has high R (>155), medium G (70..135), low B (<70), R - B > 105, and sits in upper 38% (hair)
    h = arr.shape[0]
    hair_roi = np.zeros_like(a, dtype=bool)
    hair_roi[: int(h * 0.42), :] = True
    is_ginger = hair_roi & (a > 0) & (r > 145) & ((r - b) > 95) & (g < 145)
    arr[is_ginger, 0] = np.clip(arr[is_ginger, 0] * 72 // 100, 0, 255)
    arr[is_ginger, 1] = np.clip(arr[is_ginger, 1] * 68 // 100, 0, 255)
    arr[is_ginger, 2] = np.clip(arr[is_ginger, 2] * 78 // 100, 0, 255)
    return Image.fromarray(arr.astype(np.uint8), "RGBA")


def draw_pixel_swirl_eyes_ko(hit_im: Image.Image) -> Image.Image:
    """
    Create a genuine flat grounded horizontal K.O. sprite for Poteto (`~136x70`, matching H01_ko):
    lays her flat on her back along FLOOR_Y (head on left, maroon boots flat on right),
    tucks the barrel mallet neatly down on the floor next to her, and paints crisp @_@ dizzy swirl eyes!
    """
    # Step 1: Rotate hit_im 88 deg counter-clockwise so back, skirt & boots lie flat horizontally along the bottom!
    arr = np.array(hit_im, dtype=np.uint8)
    h, w, _ = arr.shape
    pad = 40
    canvas = Image.new("RGBA", (w + pad * 2, h + pad * 2), (0, 0, 0, 0))
    canvas.paste(hit_im, (pad, pad), hit_im)
    rotated = canvas.rotate(89, resample=Image.Resampling.NEAREST, expand=True)
    bb = rotated.getbbox()
    if bb:
        rotated = rotated.crop(bb)

    # Lower upper arm/mallet slightly & gently bend boots down so entire height is compact (~72px) and flat on ground!
    rarr = np.array(rotated, dtype=np.uint8)
    rh, rw, _ = rarr.shape
    # Smooth displacement: pull top-right upper mallet/raised boot down cleanly toward floor without cutting seams
    yy, xx = np.meshgrid(np.arange(rh, dtype=np.float32), np.arange(rw, dtype=np.float32), indexing="ij")
    sigm = lambda v, k=10.0: 1.0 / (1.0 + np.exp(-np.clip(v * k, -20, 20)))
    nx = xx / max(1.0, rw - 1.0)
    ny = yy / max(1.0, rh - 1.0)
    # Pull high upper region (ny < 0.38) downward +14px so raised mallet/boot rest right down near the floor!
    oy = (1.0 - sigm(ny - 0.42, 12.0)) * (10.0 + sigm(nx - 0.55, 10.0) * 8.0)
    map_x = xx.astype(np.float32)
    map_y = (yy - oy).astype(np.float32)
    flattened = cv2.remap(rarr, map_x, map_y, interpolation=cv2.INTER_NEAREST, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
    pil = Image.fromarray(flattened, "RGBA")
    bb2 = pil.getbbox()
    if bb2:
        pil = pil.crop(bb2)

    # Paint crisp @_@ dizzy swirl eyes inside her red glasses on left side!
    pa = np.array(pil, dtype=np.int16)
    red_rim = (pa[:, :, 0] > 165) & (pa[:, :, 1] < 95) & (pa[:, :, 2] < 100) & (pa[:, :, 3] > 0)
    red_rim[:, int(pil.width * 0.44) :] = False
    ry, rx = np.nonzero(red_rim)
    d = ImageDraw.Draw(pil)
    if len(rx) >= 6:
        cx_g = int(np.median(rx))
        cy_g = int(np.median(ry))
        for dx, dy in [(-4, 3), (4, -3)]:
            ex, ey = cx_g + dx, cy_g + dy
            d.ellipse([ex - 3, ey - 3, ex + 3, ey + 3], fill=(255, 250, 236, 255), outline=OUTLINE_RGB)
            d.point((ex, ey), fill=OUTLINE_RGB)
            d.point((ex + 1, ey - 1), fill=OUTLINE_RGB)
            d.point((ex - 1, ey + 1), fill=OUTLINE_RGB)
    return pil


def compose_tibo_win_pose(base_im: Image.Image, rush2_im: Image.Image, variant: int) -> Image.Image:
    """Create crisp V3 Tibo victory pose (variant 1: triumphant raised fist from rush2 + golden sparkles; variant 2: thumbs-up grin)."""
    im = (rush2_im if variant == 1 else base_im).copy()
    d = ImageDraw.Draw(im)
    w, h = im.size
    # Add cute crisp arcade victory sparkle stars near Tibo
    sparks = [(w - 10, 12), (8, 22)] if variant == 1 else [(w - 8, 16), (w - 16, 8)]
    for sx, sy in sparks:
        d.line([(sx - 4, sy), (sx + 4, sy)], fill=(255, 232, 102, 255), width=1)
        d.line([(sx, sy - 4), (sx, sy + 4)], fill=(255, 232, 102, 255), width=1)
        d.point((sx, sy), fill=(255, 255, 255, 255))
    return im


def bake_tibo_and_poteto_gold_standard(base_manifest: dict, extra_frames: dict) -> None:
    tp_meta = json.loads((TP_SPRITES / "sprites.json").read_text())

    def reg(key: str, im: Image.Image, custom_ax: int | None = None) -> None:
        bb = im.getbbox()
        if bb:
            im = im.crop(bb)
        im.save(FIGHTERS_DIR / f"{key}.png", "PNG")
        ax = custom_ax if custom_ax is not None else compute_foot_anchor_x(im)
        ax = max(0, min(im.width - 1, ax))
        # CRITICAL: Always enforce true bottom foot baseline ay = h - 1 so ZERO sprites sink below FLOOR_Y!
        ay = im.height - 1
        extra_frames[key] = {"w": im.width, "h": im.height, "ax": ax, "ay": ay}

    # --- 1. Load fallback user-uploaded / raw V3 action sheets cleanly ---
    t_up_cells = split_grid_auto(Image.open(USER_UP / "media_1795489122265_40f66abb.jpg"), 2, 3, mode="magenta")
    t_v3_cells = split_grid_auto(Image.open(TP_RAW_D / "tibo-moveset-v3.png"), 2, 3, mode="slate")
    p_up_cells = split_grid_auto(Image.open(USER_UP / "media_1795489114387_a9ee4307.jpg"), 2, 3, mode="magenta")

    # Helper to load TP sprite flipped right with exact proportional ax preserved (NO ay center bug!)
    def load_tp(tp_key: str, flip_right: bool) -> tuple[Image.Image, int]:
        im = Image.open(TP_SPRITES / f"{tp_key}.png").convert("RGBA")
        m = tp_meta[tp_key]
        if flip_right:
            im = im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            ax = m["w"] - m["ax"]
        else:
            ax = m["ax"]
        return im, ax

    # ================= H01 TIBO (20 COMPLETE POSES, ALL ay = h - 1) =================
    t_idle1, ax_i1 = load_tp("t_idle1", False)
    t_idle2, ax_i2 = load_tp("t_idle2", False)
    t_step, ax_step = load_tp("t_step", False)
    t_jab, ax_jab = load_tp("t_jab", False)
    t_backstep, ax_bs = load_tp("t_backstep", False)
    t_crouch, ax_cr = load_tp("t_crouch", False)
    t_lowpalm, ax_lp = load_tp("t_lowpalm", False)
    t_jumpkick, ax_jk = load_tp("t_jumpkick", False)
    t_block, ax_blk = load_tp("t_block", False)
    t_hit, ax_hit = load_tp("t_hit", False)
    t_launch, ax_ln = load_tp("t_launch", False)
    t_rush1, ax_r1 = load_tp("t_rush1", False)
    t_rush2, ax_r2 = load_tp("t_rush2", False)
    t_ko, ax_ko = load_tp("t_ko_ground", False)

    # Extra fallback poses from user_uploaded Tibo & tibo-moveset-v3 (color-matched to V3 Tibo!)
    t_jump_rise = match_tibo_v3_hair_tone(scale_pixel_sprite(t_up_cells[1], 116))
    t_jump_fall = match_tibo_v3_hair_tone(scale_pixel_sprite(t_up_cells[2], 98))
    t_cast_spec = scale_pixel_sprite(t_v3_cells[3], 102)
    t_crouch_deep, ax_cr_deep, _ = deepen_crouch_pose(t_crouch, ax_cr, 15.0)

    # Articulate clean walk2 opposite stride from t_idle2 + t_step torso cleanly (no stretched blurry shoe)
    sigm = lambda v, k=10.0: 1.0 / (1.0 + np.exp(-np.clip(v * k, -20, 20)))
    def f_tibo_walk2(nx, ny):
        leg = sigm(ny - 0.65, 16.0)
        front = sigm(nx - 0.02, 11.0)
        ub = 1.0 - leg
        return ub * 2.0 + leg * (-front * 4.5 + (1.0 - front) * 5.5), ub * 1.5 - leg * (1.0 - front) * 4.5

    t_walk2_im, ax_w2, _ = warp_pixel_pose(t_idle2, ax_i2, f_tibo_walk2)

    reg("H01_idle1", t_idle1, ax_i1)
    reg("H01_idle2", t_idle2, ax_i2)
    reg("H01_walk1", t_step, ax_step)
    reg("H01_walk2", t_walk2_im, ax_w2)
    reg("H01_backstep", t_backstep, ax_bs)
    reg("H01_crouch", t_crouch_deep, ax_cr_deep)
    reg("H01_jump_rise", t_jump_rise, compute_torso_anchor_x(t_jump_rise))
    reg("H01_jump_fall", t_jump_fall, compute_torso_anchor_x(t_jump_fall))
    reg("H01_air_kick", t_jumpkick, ax_jk)
    reg("H01_block", t_block, ax_blk)
    reg("H01_jab", t_jab, ax_jab)
    reg("H01_heavy", t_rush1, ax_r1)
    reg("H01_uppercut", t_rush2, ax_r2)
    reg("H01_sweep", t_lowpalm, ax_lp)
    reg("H01_cast_spec", t_cast_spec, min(t_cast_spec.width - 1, 38))
    reg("H01_hit", t_hit, ax_hit)
    t_launch_scaled = scale_pixel_sprite_bounded(t_launch, max_w=100, max_h=94)
    reg("H01_knocked_launch", t_launch_scaled, compute_torso_anchor_x(t_launch_scaled))
    t_ko_scaled = scale_pixel_sprite_bounded(t_ko, max_w=110, max_h=52)
    reg("H01_ko", t_ko_scaled, t_ko_scaled.width // 2)
    reg("H01_win1", compose_tibo_win_pose(t_idle1, t_rush2, 1), ax_r2)
    reg("H01_win2", compose_tibo_win_pose(t_idle1, t_rush2, 2), ax_i1)
    # Keep alias keys so select/afterimage helpers never miss
    reg("H01_jump", t_jumpkick, ax_jk)
    reg("H01_launch", t_rush2, ax_r2)
    reg("H01_rush2", t_rush2, ax_r2)

    # ================= H02 POTETO (20 COMPLETE POSES, ALL ay = h - 1) =================
    p_idle1, ax_p1 = load_tp("p_idle1", True)
    p_idle2, ax_p2 = load_tp("p_idle2", True)
    p_parry, ax_pp = load_tp("p_parry", True)
    p_wind1, ax_w1 = load_tp("p_windup1", True)
    p_wind2, ax_pw2 = load_tp("p_windup2", True)
    p_slam_mid, ax_sm = load_tp("p_slam_mid", True)
    p_slam_rec, ax_sr = load_tp("p_slam_rec", True)
    p_drag, ax_dr = load_tp("p_drag", True)
    p_hit, ax_ph = load_tp("p_hit", True)
    p_shove, ax_ps = load_tp("p_shove", True)
    p_fake, ax_pf = load_tp("p_fake_hold", True)
    p_super, ax_sup = load_tp("p_super_swing", True)
    p_win1, ax_pw1 = load_tp("p_win1", True)
    p_win2, ax_pwin2 = load_tp("p_win2", True)

    # Genuine low defensive crouch from user_uploaded #1 R1C1 (deepened so h ~82px matches crouch hurtbox!)
    p_crouch_raw = scale_pixel_sprite(p_up_cells[0], 104)
    p_crouch_deep, ax_pcr, _ = deepen_crouch_pose(p_crouch_raw, compute_torso_anchor_x(p_crouch_raw), 22.0)

    # Crisp brisk walk cycle holding mallet OFF the floor (articulated smoothly from p_idle1/p_idle2 — NEVER p_drag!)
    def f_p_walk1(nx, ny):
        leg = sigm(ny - 0.66, 15.0)
        front = sigm(nx - 0.05, 11.0)
        ub = 1.0 - leg
        return ub * 2.5 + leg * (front * 6.5 - (1.0 - front) * 4.5), ub * 1.0 - leg * front * 4.5

    def f_p_walk2(nx, ny):
        leg = sigm(ny - 0.66, 15.0)
        front = sigm(nx - 0.05, 11.0)
        ub = 1.0 - leg
        return ub * 1.5 + leg * (-front * 4.0 + (1.0 - front) * 5.5), -ub * 1.0 - leg * (1.0 - front) * 4.5

    p_walk1_im, ax_pwk1, _ = warp_pixel_pose(p_idle1, ax_p1, f_p_walk1)
    p_walk2_im, ax_pwk2, _ = warp_pixel_pose(p_idle2, ax_p2, f_p_walk2)

    # Jump rise & jump fall with clearly tucked knees (unmistakable airborne silhouette!)
    def f_p_jrise(nx, ny):
        leg = sigm(ny - 0.66, 15.0)
        front = sigm(nx - 0.02, 10.0)
        return leg * (front * 8.0 - (1.0 - front) * 4.0), -leg * (front * 18.0 + (1.0 - front) * 11.0)

    def f_p_jfall(nx, ny):
        leg = sigm(ny - 0.66, 15.0)
        return leg * -3.0, -leg * 14.0

    p_jrise_im, ax_pjr, _ = warp_pixel_pose(p_parry, ax_pp, f_p_jrise)
    p_jfall_im, ax_pjf, _ = warp_pixel_pose(p_wind1, ax_w1, f_p_jfall)
    p_ko_im = draw_pixel_swirl_eyes_ko(p_hit)

    reg("H02_idle1", p_idle1, ax_p1)
    reg("H02_idle2", p_idle2, ax_p2)
    reg("H02_walk1", p_walk1_im, ax_pwk1)
    reg("H02_walk2", p_walk2_im, ax_pwk2)
    reg("H02_crouch", p_crouch_deep, ax_pcr)
    reg("H02_jump_rise", p_jrise_im, ax_pjr)
    reg("H02_jump_fall", p_jfall_im, ax_pjf)
    reg("H02_block", p_parry, ax_pp)
    reg("H02_jab", p_shove, ax_ps)
    reg("H02_windup1", p_wind1, ax_w1)
    reg("H02_windup2", p_wind2, ax_pw2)
    reg("H02_slam_mid", p_slam_mid, ax_sm)
    reg("H02_slam_rec", p_slam_rec, ax_sr)
    reg("H02_sweep", p_drag, ax_dr)
    reg("H02_super_swing", p_super, ax_sup)
    reg("H02_fake_hold", p_fake, ax_pf)
    reg("H02_hit", p_hit, ax_ph)
    reg("H02_ko", p_ko_im, p_ko_im.width // 2)
    reg("H02_win1", p_win1, ax_pw1)
    reg("H02_win2", p_win2, ax_pwin2)
    # Compatibility aliases
    reg("H02_heavy", p_slam_mid, ax_sm)
    reg("H02_jump", p_slam_mid, ax_sm)
    reg("H02_launch", p_wind2, ax_pw2)
    reg("H02_rush2", p_super, ax_sup)

    print("Baked 20+ gold-standard poses for H01 Tibo & H02 Poteto (ALL ay = h - 1).")


# ==============================================================================
# 4. REMAINING 15 FIGHTERS SEAMLESS MESH POSES (PRESERVED CLEANLY)
# ==============================================================================
def synthesize_poses_from_base(raw_base: Image.Image, ax: int) -> dict[str, tuple[Image.Image, int, int]]:
    base_spr = strip_sole_floor_shadow(raw_base)
    h = base_spr.height
    poses: dict[str, tuple[Image.Image, int, int]] = {}
    sigm = lambda v, k=10.0: 1.0 / (1.0 + np.exp(-np.clip(v * k, -20, 20)))

    poses["idle1"] = (base_spr, ax, h - 1)
    poses["idle2"] = warp_pixel_pose(
        base_spr,
        ax,
        lambda nx, ny: (
            (1.0 - sigm(ny - 0.78, 14.0)) * 1.0 + sigm(nx - 0.12, 8.0) * np.exp(-((ny - 0.50) ** 2) / 0.035) * 2.0,
            (1.0 - sigm(ny - 0.78, 14.0)) * 2.2 + sigm(nx - 0.12, 8.0) * np.exp(-((ny - 0.50) ** 2) / 0.035) * 1.5,
        ),
    )
    poses["walk1"] = warp_pixel_pose(
        base_spr,
        ax,
        lambda nx, ny: (
            (1.0 - sigm(ny - 0.66, 14.0)) * 2.5 + sigm(ny - 0.66, 14.0) * (sigm(nx - 0.02, 9.0) * 5.5 - (1.0 - sigm(nx - 0.02, 9.0)) * 4.5),
            (1.0 - sigm(ny - 0.66, 14.0)) * 1.0 - sigm(ny - 0.66, 14.0) * sigm(nx - 0.02, 9.0) * 2.5,
        ),
    )
    poses["walk2"] = warp_pixel_pose(
        base_spr,
        ax,
        lambda nx, ny: (
            (1.0 - sigm(ny - 0.66, 14.0)) * 1.0 + sigm(ny - 0.66, 14.0) * (-sigm(nx - 0.02, 9.0) * 3.5 + (1.0 - sigm(nx - 0.02, 9.0)) * 4.5),
            -(1.0 - sigm(ny - 0.66, 14.0)) * 1.2 - sigm(ny - 0.66, 14.0) * (1.0 - sigm(nx - 0.02, 9.0)) * 2.5,
        ),
    )
    poses["crouch"] = warp_pixel_pose(
        base_spr,
        ax,
        lambda nx, ny: (
            2.0 * (1.0 - sigm(ny - 0.85, 12.0)) + np.exp(-((ny - 0.78) ** 2) / 0.02) * nx * 4.0,
            26.0 * (1.0 - sigm(ny - 0.72, 13.0)),
        ),
    )
    poses["block"] = warp_pixel_pose(
        base_spr,
        ax,
        lambda nx, ny: (
            -(1.0 - sigm(ny - 0.80, 14.0)) * 3.8 + sigm(nx - 0.08, 8.0) * np.exp(-((ny - 0.50) ** 2) / 0.045) * 6.5,
            (1.0 - sigm(ny - 0.80, 14.0)) * 2.0 - sigm(nx - 0.08, 8.0) * np.exp(-((ny - 0.50) ** 2) / 0.045) * 8.0,
        ),
    )
    poses["jab"] = warp_pixel_pose(
        base_spr,
        ax,
        lambda nx, ny: (
            (1.0 - sigm(ny - 0.82, 12.0)) * 6.5
            + sigm(ny - 0.68, 12.0) * sigm(nx - 0.10, 11.0) * 6.5
            + sigm(ny - 0.42, 24.0) * sigm(nx - 0.20, 10.0) * np.exp(-((ny - 0.50) ** 2) / 0.022) * 14.0,
            (1.0 - sigm(ny - 0.82, 12.0)) * 1.5
            - sigm(ny - 0.42, 24.0) * sigm(nx - 0.20, 10.0) * np.exp(-((ny - 0.50) ** 2) / 0.022) * 2.5,
        ),
    )
    poses["rush2"] = warp_pixel_pose(
        base_spr,
        ax,
        lambda nx, ny: (
            -(1.0 - sigm(ny - 0.66, 16.0)) * 3.0 + sigm(ny - 0.66, 16.0) * sigm(nx - 0.12, 13.0) * 20.0,
            (1.0 - sigm(ny - 0.66, 16.0)) * 1.0 - sigm(ny - 0.66, 16.0) * sigm(nx - 0.12, 13.0) * 20.0 * sigm(ny - 0.73, 14.0),
        ),
    )
    poses["sweep"] = warp_pixel_pose(
        base_spr,
        ax,
        lambda nx, ny: (
            4.5 * (1.0 - sigm(ny - 0.84, 13.0)) + sigm(ny - 0.74, 16.0) * sigm(nx - 0.12, 13.0) * 18.0,
            14.0 * (1.0 - sigm(ny - 0.84, 13.0)),
        ),
    )
    poses["heavy"] = warp_pixel_pose(
        base_spr,
        ax,
        lambda nx, ny: (
            (1.0 - sigm(ny - 0.84, 11.0)) * 10.0
            + sigm(ny - 0.68, 14.0) * sigm(nx - 0.10, 12.0) * 9.5
            - sigm(ny - 0.68, 14.0) * (1.0 - sigm(nx + 0.10, 12.0)) * 5.5
            + sigm(ny - 0.42, 24.0) * sigm(nx - 0.18, 9.5) * np.exp(-((ny - 0.50) ** 2) / 0.026) * 17.5,
            (1.0 - sigm(ny - 0.84, 11.0)) * 3.0
            - sigm(ny - 0.42, 24.0) * sigm(nx - 0.18, 9.5) * np.exp(-((ny - 0.50) ** 2) / 0.026) * 4.0,
        ),
    )
    poses["launch"] = warp_pixel_pose(
        base_spr,
        ax,
        lambda nx, ny: (
            (1.0 - sigm(ny - 0.85, 12.0)) * 5.0
            + sigm(ny - 0.42, 24.0) * sigm(nx - 0.12, 9.0) * np.exp(-((ny - 0.50) ** 2) / 0.03) * 10.0
            + sigm(ny - 0.68, 14.0) * sigm(nx - 0.10, 12.0) * 6.5,
            -(1.0 - sigm(ny - 0.85, 12.0)) * 5.0
            - sigm(ny - 0.42, 24.0) * sigm(nx - 0.12, 9.0) * np.exp(-((ny - 0.50) ** 2) / 0.03) * 15.0
            - sigm(ny - 0.68, 14.0) * sigm(nx - 0.10, 12.0) * 10.0,
        ),
    )
    poses["jump"] = warp_pixel_pose(
        base_spr,
        ax,
        lambda nx, ny: (
            3.0 + sigm(ny - 0.66, 15.0) * sigm(nx - 0.10, 12.0) * 17.0 - sigm(ny - 0.66, 15.0) * (1.0 - sigm(nx + 0.08, 12.0)) * 5.0,
            -sigm(ny - 0.66, 15.0) * (1.0 - sigm(nx + 0.08, 12.0)) * 11.0 - sigm(ny - 0.66, 15.0) * sigm(nx - 0.10, 12.0) * 9.0,
        ),
    )
    hit_im, hit_ax, hit_ay = warp_pixel_pose(
        base_spr,
        ax,
        lambda nx, ny: (
            -(1.0 - sigm(ny - 0.44, 11.0)) * 12.5 - np.exp(-((ny - 0.54) ** 2) / 0.055) * 7.0,
            -(1.0 - sigm(ny - 0.44, 11.0)) * 2.5 + np.exp(-((ny - 0.54) ** 2) / 0.055) * 3.0,
        ),
    )
    poses["hit"] = (hit_im, hit_ax, hit_ay)
    ko_rot = base_spr.transpose(Image.Transpose.ROTATE_90)
    if ko_rot.getbbox():
        ko_rot = ko_rot.crop(ko_rot.getbbox())
    poses["ko"] = (ko_rot, ko_rot.width // 2, ko_rot.height - 1)
    return poses


def build_tibo_poteto_proof_sheet(extra_frames: dict) -> None:
    keys = [k for k in sorted(extra_frames.keys()) if k.startswith("H01_") or k.startswith("H02_")]
    cols = 8
    rows = (len(keys) + cols - 1) // cols
    cw, ch = 175, 165
    sheet = Image.new("RGB", (cols * cw, rows * ch), (24, 30, 50))
    d = ImageDraw.Draw(sheet)
    for idx, k in enumerate(keys):
        r, c = divmod(idx, cols)
        x0, y0 = c * cw, r * ch
        base_x = x0 + cw // 2
        base_y = y0 + ch - 26
        d.line((x0 + 8, base_y, x0 + cw - 8, base_y), fill=(54, 242, 209), width=1)
        d.line((base_x, y0 + 8, base_x, base_y + 4), fill=(255, 107, 157), width=1)
        im = Image.open(FIGHTERS_DIR / f"{k}.png").convert("RGBA")
        m = extra_frames[k]
        sheet.paste(im, (base_x - m["ax"], base_y - m["ay"]), im)
        d.rectangle((x0 + 2, y0 + ch - 20, x0 + cw - 2, y0 + ch - 2), fill=(12, 16, 30))
        d.text((x0 + 6, y0 + ch - 17), f"{k} ({m['w']}x{m['h']})", fill=(255, 242, 214))
    out_path = BRAIN / "scratch" / "proof_h01_h02_gold_standard.png"
    sheet.save(out_path, "PNG")
    print("Saved proof sheet:", out_path)


def bake_sam_and_dario_v9(base_manifest: dict, extra_frames: dict, vfx_meta: dict | None = None) -> None:
    """Bake redesigned V5 Groups 2-5 on #FF00FF magenta with 0% white fringe."""
    def sanitize_m01_zero_green(im: Image.Image) -> Image.Image:
        """Remap any accidental greenish/teal tint on M01 GPT dragon sprites to cool silver-lavender."""
        arr = np.array(im.convert("RGBA"), dtype=np.int16)
        r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
        greenish = (a > 0) & (g > r + 10) & (g > b + 6)
        if np.any(greenish):
            mx = np.maximum(np.maximum(r, g), b)
            arr[greenish, 0] = np.clip(mx[greenish] * 95 // 100, 0, 255)
            arr[greenish, 1] = np.clip(mx[greenish] * 90 // 100, 0, 255)
            arr[greenish, 2] = np.clip(mx[greenish], 0, 255)
        return Image.fromarray(arr.astype(np.uint8), "RGBA")

    def split_magenta_grid(
        path: Path,
        rows: int,
        cols: int,
        x_tol_frac: float = 0.08,
        min_anchor_area: int = 800,
    ) -> list[Image.Image]:
        rgba = chroma_key_magenta(Image.open(path))
        arr = np.array(rgba)
        a = (arr[:, :, 3] > 0).astype(np.uint8)
        nl, lbl, st, cen = cv2.connectedComponentsWithStats(a, 8)
        h, w = a.shape

        # Step 1: Identify each (r, c) cell's primary body component
        anchors: dict[tuple[int, int], int] = {}
        used_anchor: set[int] = set()
        for r in range(rows):
            for c in range(cols):
                gx = (c + 0.5) * w / cols
                gy = (r + 0.5) * h / rows
                best_i: int | None = None
                best_score = -1e18
                for i in range(1, nl):
                    if i in used_anchor:
                        continue
                    area = int(st[i, cv2.CC_STAT_AREA])
                    if area < min_anchor_area:
                        continue
                    cx, cy = float(cen[i][0]), float(cen[i][1])
                    if abs(cx - gx) > w / cols * 0.62 or abs(cy - gy) > h / rows * 0.58:
                        continue
                    score = area - 18.0 * (abs(cx - gx) + abs(cy - gy))
                    if score > best_score:
                        best_score = score
                        best_i = i
                assert best_i is not None, f"Missing anchor component in {path.name} cell ({r}, {c})"
                anchors[(r, c)] = best_i
                used_anchor.add(best_i)

        # Step 2: Assign detached sparks/effects (area >= 12) to nearest anchor bounding box
        cell_masks = {(r, c): np.zeros((h, w), dtype=np.uint8) for r in range(rows) for c in range(cols)}
        anchor_boxes: dict[tuple[int, int], tuple[int, int, int, int]] = {}
        for rc, ai in anchors.items():
            x0, y0, cw, ch, _ = st[ai]
            anchor_boxes[rc] = (int(x0), int(y0), int(x0 + cw), int(y0 + ch))
            cell_masks[rc][lbl == ai] = 255

        for i in range(1, nl):
            if i in used_anchor or int(st[i, cv2.CC_STAT_AREA]) < 12:
                continue
            x0, y0, cw, ch, _ = st[i]
            x1, y1 = int(x0 + cw), int(y0 + ch)
            best_rc = None
            best_dist = 1e18
            for rc, (ax0, ay0, ax1, ay1) in anchor_boxes.items():
                dx = max(ax0 - x1, int(x0) - ax1, 0)
                dy = max(ay0 - y1, int(y0) - ay1, 0)
                dist = math.hypot(dx, dy * 1.6)
                if dist < best_dist:
                    best_dist = dist
                    best_rc = rc
            assert best_rc is not None
            cell_masks[best_rc][lbl == i] = 255

        # Step 3: Crop cleanly to mask bbox with 1px transparent padding
        cells: list[Image.Image] = []
        for r in range(rows):
            for c in range(cols):
                m = cell_masks[(r, c)]
                ys, xs = np.nonzero(m)
                y0, y1 = int(ys.min()), int(ys.max()) + 1
                x0, x1 = int(xs.min()), int(xs.max()) + 1
                sub = arr[y0:y1, x0:x1].copy()
                sub[:, :, 3] = m[y0:y1, x0:x1]
                cells.append(pad_transparent(Image.fromarray(sub, "RGBA"), 1))
        return cells

    def reg_extra(key: str, im: Image.Image, custom_ax: int | None = None) -> tuple[Image.Image, int]:
        im = enforce_clean_dark_outline(strip_sole_floor_shadow(im))
        bb = im.getbbox()
        if bb:
            im = im.crop(bb)
        im.save(FIGHTERS_DIR / f"{key}.png", "PNG")
        ax = custom_ax if custom_ax is not None else compute_foot_anchor_x(im)
        ax = max(0, min(im.width - 1, ax))
        extra_frames[key] = {"w": im.width, "h": im.height, "ax": ax, "ay": im.height - 1}
        return im, ax

    def bake_v5_16_poses(
        pfx: str,
        main_path: Path,
        action_path: Path,
        win_raw: Image.Image,
        is_ultra: bool = False,
        flip_main_indices: set[int] | None = None,
        sanitize_fn=None,
    ) -> tuple[Image.Image, int]:
        m_cells = split_magenta_grid(main_path, 2, 4)    # [idle1, idle2, walk1, jab, backstep, crouch, sweep, jump]
        a_cells = split_magenta_grid(action_path, 2, 3)  # [block, hit, knocked_launch, heavy, launch, ko]
        if flip_main_indices:
            for idx in flip_main_indices:
                m_cells[idx] = m_cells[idx].transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        if sanitize_fn is not None:
            m_cells = [sanitize_fn(c) for c in m_cells]
            a_cells = [sanitize_fn(c) for c in a_cells]
            win_raw = sanitize_fn(win_raw)
        base_h = 118 if is_ultra else 114
        ko_raw = a_cells[5]
        if pfx == "H08":
            k_arr = np.array(ko_raw.convert("RGBA"), dtype=np.uint8)
            kh, kw, _ = k_arr.shape
            x_cut = kw * 0.42
            yy_k, xx_k = np.meshgrid(np.arange(kh, dtype=np.float32), np.arange(kw, dtype=np.float32), indexing="ij")
            map_x = np.where(xx_k <= x_cut, xx_k, x_cut + (xx_k - x_cut) / 0.72).astype(np.float32)
            tucked = cv2.remap(k_arr, map_x, yy_k, interpolation=cv2.INTER_NEAREST, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
            ko_pil = Image.fromarray(tucked, "RGBA")
            kbb = ko_pil.getbbox()
            if kbb:
                ko_raw = ko_pil.crop(kbb)

        ko_bounds: dict[str, tuple[int, int]] = {
            "H03": (110, 50),
            "H04": (110, 50),
            "H05": (110, 50),
            "H06": (110, 50),
            "H03_ultra": (118, 52),
            "H05_wufeng": (118, 52),
            "H07": (115, 41),
            "H08": (115, 41),
            "H09": (115, 41),
            "M01": (120, 41),
            "M02": (114, 45),
        }
        ko_max_w, ko_max_h = ko_bounds.get(pfx, (114, 48))

        pose_specs: list[tuple[str, Image.Image, int, str]] = [
            ("idle1", m_cells[0], base_h, "foot"),
            ("idle2", m_cells[1], base_h - 1, "foot"),
            ("walk1", m_cells[2], base_h, "foot"),
            ("walk2", m_cells[0], base_h - 1, "foot"),
            ("jab", m_cells[3], base_h, "foot"),
            ("backstep", m_cells[4], base_h - 4, "torso"),
            ("crouch", m_cells[5], base_h - 24, "foot"),
            ("sweep", m_cells[6], base_h - 22, "foot"),
            ("jump", m_cells[7], base_h - 8, "torso"),
            ("block", a_cells[0], base_h, "foot"),
            ("hit", a_cells[1], base_h, "torso"),
            ("heavy", a_cells[3], base_h, "foot"),
            ("launch", a_cells[4], base_h + 6, "foot"),
            ("win1", win_raw, base_h, "foot"),
        ]
        saved: dict[str, tuple[Image.Image, int]] = {}
        ref_idle_raw = scale_pixel_sprite(m_cells[0], base_h)
        harm_action = pfx in {"H07", "H08", "H05_wufeng"}
        for suffix, raw_im, th, anc_kind in pose_specs:
            # Premultiplied alpha scaling via scale_pixel_sprite + dark outline enforcement inside reg_extra!
            scaled = scale_pixel_sprite(raw_im, th)
            if harm_action and suffix in {"block", "hit", "heavy", "launch", "jab", "sweep"}:
                scaled = harmonize_lab_tone(scaled, ref_idle_raw)
            ax = compute_torso_anchor_x(scaled) if anc_kind == "torso" else compute_foot_anchor_x(scaled)
            saved[suffix] = reg_extra(f"{pfx}_{suffix}", scaled, ax)

        kl_scaled = scale_pixel_sprite_bounded(a_cells[2], max_w=108, max_h=96)
        if harm_action:
            kl_scaled = harmonize_lab_tone(kl_scaled, ref_idle_raw)
        saved["knocked_launch"] = reg_extra(f"{pfx}_knocked_launch", kl_scaled, compute_torso_anchor_x(kl_scaled))
        ko_scaled = scale_pixel_sprite_bounded(ko_raw, max_w=ko_max_w, max_h=ko_max_h)
        if harm_action:
            ko_scaled = harmonize_lab_tone(ko_scaled, ref_idle_raw)
        saved["ko"] = reg_extra(f"{pfx}_ko", ko_scaled, compute_torso_anchor_x(ko_scaled))
        reg_extra(f"{pfx}_walk", saved["walk1"][0], saved["walk1"][1])
        reg_extra(f"{pfx}_rush2", saved["heavy"][0], saved["heavy"][1])
        reg_extra(f"{pfx}_win2", saved["idle1"][0], saved["idle1"][1])
        return saved["idle1"]

    def bake_portrait_from_anchor(anchor_bgr: np.ndarray, is_right: bool, fid: str) -> None:
        ah, aw = anchor_bgr.shape[:2]
        roi = anchor_bgr[0:int(ah * 0.42), int(aw * 0.65):aw] if is_right else anchor_bgr[0:int(ah * 0.42), 0:int(aw * 0.35)]
        # Outer bg on group2-anchor-v5.png is dark slate #141928 (max channel <= 46)
        mask = (roi.max(axis=2) > 52).astype(np.uint8)
        nl, lbl, st, _ = cv2.connectedComponentsWithStats(mask, 8)
        best = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        ys, xs = np.where(lbl == best)
        box = roi[int(ys.min()):int(ys.max()) + 1, int(xs.min()):int(xs.max()) + 1]
        rgb = cv2.resize(cv2.cvtColor(box, cv2.COLOR_BGR2RGB), (96, 96), interpolation=cv2.INTER_AREA)
        Image.fromarray(rgb, "RGB").convert("RGBA").save(ROOT / "assets" / "portraits" / f"{fid}.png", "PNG")

    def bake_cutin_640x176(src_path: Path, dst_path: Path, y_center_frac: float) -> None:
        im = Image.open(src_path).convert("RGB")
        sw, sh = im.size
        band_h = round(sw * 176 / 640)
        y0 = max(0, min(sh - band_h, round(sh * y_center_frac - band_h * 0.5)))
        crop = im.crop((0, y0, sw, y0 + band_h))
        arr = cv2.resize(np.array(crop), (640, 176), interpolation=cv2.INTER_AREA)
        Image.fromarray(arr, "RGB").convert("RGBA").save(dst_path, "PNG")

    sp_cells = split_magenta_grid(RAW_V5 / "h03-h04-specials-v5.png", 2, 4)
    # Row 1: H03_transform, H03_win1, H03_ultra_beam, H03_ultra_win1
    # Row 2: H04_cast, H04_guardrail, H04_refuse, H04_win1

    # ---- H03 SAM ALTMAN + TRUE SAM ULTRAMAN V5 ----
    h3_idle, h3_ax = bake_v5_16_poses("H03", RAW_V5 / "h03-sam-main-v5.png", RAW_V5 / "h03-sam-action-v5.png", sp_cells[1], is_ultra=False)
    h3_idle.save(FIGHTERS_DIR / "H03_base.png", "PNG")
    base_manifest["H03"] = {"w": h3_idle.width, "h": h3_idle.height, "ax": h3_ax, "ay": h3_idle.height - 1}
    reg_extra("H03_transform", scale_pixel_sprite(sp_cells[0], 120))

    bake_v5_16_poses("H03_ultra", RAW_V5 / "h03-ultra-main-v5.png", RAW_V5 / "h03-ultra-action-v5.png", sp_cells[3], is_ultra=True)
    reg_extra("H03_ultra_beam", scale_pixel_sprite(sp_cells[2], 118))

    # ---- H04 DARIO AMODEI V5 ----
    h4_idle, h4_ax = bake_v5_16_poses("H04", RAW_V5 / "h04-dario-main-v5.png", RAW_V5 / "h04-dario-action-v5.png", sp_cells[7], is_ultra=False)
    h4_idle.save(FIGHTERS_DIR / "H04_base.png", "PNG")
    base_manifest["H04"] = {"w": h4_idle.width, "h": h4_idle.height, "ax": h4_ax, "ay": h4_idle.height - 1}
    reg_extra("H04_cast", scale_pixel_sprite(sp_cells[4], 114))
    h4_gr_raw = scale_pixel_sprite(sp_cells[5], 116)
    gr_a = np.array(h4_gr_raw)[:, :, 3] > 0
    gr_ys, _ = np.nonzero(gr_a)
    gr_bot = int(gr_ys.max())
    gr_band = gr_a[max(0, gr_bot - max(6, int(h4_gr_raw.height * 0.14))) : gr_bot + 1, : int(h4_gr_raw.width * 0.65)]
    _, gr_fx = np.nonzero(gr_band)
    h4_gr_ax = int(round((gr_fx.min() + gr_fx.max()) / 2)) if len(gr_fx) > 0 else int(round(h4_gr_raw.width * 0.35))
    reg_extra("H04_guardrail", h4_gr_raw, h4_gr_ax)
    reg_extra("H04_refuse", scale_pixel_sprite(sp_cells[6], 114))

    anchor_bgr = cv2.imread(str(RAW_V5 / "group2-anchor-v5.png"))
    bake_portrait_from_anchor(anchor_bgr, is_right=False, fid="H03")
    bake_portrait_from_anchor(anchor_bgr, is_right=True, fid="H04")
    bake_cutin_640x176(RAW_V5 / "cutin-h03-v5.png", VFX_DIR / "cutin_H03.png", y_center_frac=0.47)
    bake_cutin_640x176(RAW_V5 / "cutin-h04-v5.png", VFX_DIR / "cutin_H04.png", y_center_frac=0.48)
    print("Baked Group 2 V5 Redesigned 16-Pose Suites + Portraits + Cut-Ins with 0% White Fringe!")

    # ---- GROUP 3: H05 LIANG WENFENG / H05_WUFENG + H06 JENSEN HUANG ----
    g3_sp = split_magenta_grid(RAW_V5 / "h05-h06-specials-v5.png", 2, 4)
    # Row 1: H05_counter, H05_win1, H05_wufeng_cast, H05_wufeng_win1
    # Row 2: H05_transform, H06_throw, H06_shield, H06_oven_win

    h5_idle, h5_ax = bake_v5_16_poses("H05", RAW_V5 / "h05-liang-main-v5.png", RAW_V5 / "h05-liang-action-v5.png", g3_sp[1], is_ultra=False)
    h5_idle.save(FIGHTERS_DIR / "H05_base.png", "PNG")
    base_manifest["H05"] = {"w": h5_idle.width, "h": h5_idle.height, "ax": h5_ax, "ay": h5_idle.height - 1}
    reg_extra("H05_counter", scale_pixel_sprite(g3_sp[0], 114))
    reg_extra("H05_transform", scale_pixel_sprite(g3_sp[4], 116))

    bake_v5_16_poses("H05_wufeng", RAW_V5 / "h05-wufeng-main-v5.png", RAW_V5 / "h05-wufeng-action-v5.png", g3_sp[3], is_ultra=True)
    reg_extra("H05_wufeng_cast", scale_pixel_sprite(g3_sp[2], 118))

    h6_idle, h6_ax = bake_v5_16_poses("H06", RAW_V5 / "h06-jensen-main-v5.png", RAW_V5 / "h06-jensen-action-v5.png", g3_sp[7], is_ultra=False)
    h6_idle.save(FIGHTERS_DIR / "H06_base.png", "PNG")
    base_manifest["H06"] = {"w": h6_idle.width, "h": h6_idle.height, "ax": h6_ax, "ay": h6_idle.height - 1}
    reg_extra("H06_throw", scale_pixel_sprite(g3_sp[5], 114))
    reg_extra("H06_shield", scale_pixel_sprite(g3_sp[6], 114))
    reg_extra("H06_oven_win", scale_pixel_sprite(g3_sp[7], 114))

    # 3-portrait sheet (H05 normal, H05W Sigma Wufeng, H06 Jensen)
    p_bgr = cv2.imread(str(RAW_V5 / "group3-portraits-v2.png"))
    ph, pw = p_bgr.shape[:2]
    p_bg = p_bgr[10, 10].astype(np.int16)
    for idx, fid in enumerate(["H05", "H05W", "H06"]):
        x0, x1 = (idx * pw) // 3, ((idx + 1) * pw) // 3
        sub = p_bgr[:, x0:x1]
        mask = (np.abs(sub.astype(np.int16) - p_bg).max(axis=2) > 22).astype(np.uint8)
        nl, lbl, st, _ = cv2.connectedComponentsWithStats(mask, 8)
        best = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        ys, xs = np.where(lbl == best)
        box = sub[int(ys.min()):int(ys.max()) + 1, int(xs.min()):int(xs.max()) + 1]
        bh, bw = box.shape[:2]
        if bh > bw:
            dy = int((bh - bw) * 0.45)
            box = box[dy:dy + bw, :]
        elif bw > bh:
            dx = (bw - bh) // 2
            box = box[:, dx:dx + bh]
        rgb = cv2.resize(cv2.cvtColor(box, cv2.COLOR_BGR2RGB), (96, 96), interpolation=cv2.INTER_AREA)
        Image.fromarray(rgb, "RGB").convert("RGBA").save(ROOT / "assets" / "portraits" / f"{fid}.png", "PNG")

    bake_cutin_640x176(RAW_V5 / "cutin-h05-v5.png", VFX_DIR / "cutin_H05.png", y_center_frac=0.48)
    bake_cutin_640x176(RAW_V5 / "cutin-h05w-v5.png", VFX_DIR / "cutin_H05W.png", y_center_frac=0.47)
    bake_cutin_640x176(RAW_V5 / "cutin-h06-v5.png", VFX_DIR / "cutin_H06.png", y_center_frac=0.46)
    print("Baked Group 3 V5 Zero-White-Fringe Suites (H05, H05_wufeng, H06) + 3 Portraits + 3 Cut-Ins!")

    # ---- GROUP 4: H07 LISA SU + H08 ELON MUSK (V6 MULTI-PHASE ACTION & HIGH-DETAIL PROPS) ----
    g4_sp = split_magenta_grid(RAW_V5 / "h07-h08-specials-v5.png", 2, 4)
    v6_h7 = split_magenta_grid(RAW_V5 / "h07-specials-v6.png", 2, 4)
    # [0] walk2, [1] throw1, [2] throw2, [3] blitz1, [4] blitz2, [5] counter, [6] cast_prep, [7] chip_cast
    v6_h8 = split_magenta_grid(RAW_V5 / "h08-specials-v6.png", 2, 4)
    # [0] walk2, [1] sink_heave, [2] sink_hurl, [3] chainsaw1, [4] chainsaw2, [5] tweet, [6] command, [7] x_jump

    h7_idle, h7_ax = bake_v5_16_poses("H07", RAW_V5 / "h07-lisa-main-v5.png", RAW_V5 / "h07-lisa-action-v5.png", g4_sp[3], is_ultra=False)
    h7_idle.save(FIGHTERS_DIR / "H07_base.png", "PNG")
    base_manifest["H07"] = {"w": h7_idle.width, "h": h7_idle.height, "ax": h7_ax, "ay": h7_idle.height - 1}
    reg_extra("H07_walk2", scale_pixel_sprite(v6_h7[0], 114))
    reg_extra("H07_throw1", scale_pixel_sprite(v6_h7[1], 114))
    h7_t2_im, h7_t2_ax = reg_extra("H07_throw2", scale_pixel_sprite(v6_h7[2], 114))
    reg_extra("H07_throw", h7_t2_im, h7_t2_ax)
    reg_extra("H07_blitz1", scale_pixel_sprite(v6_h7[3], 110))
    reg_extra("H07_blitz2", scale_pixel_sprite(v6_h7[4], 114))
    reg_extra("H07_counter", scale_pixel_sprite(v6_h7[5], 114))
    reg_extra("H07_cast_prep", scale_pixel_sprite(v6_h7[6], 108))
    reg_extra("H07_chip_cast", scale_pixel_sprite(v6_h7[7], 148))

    h8_idle, h8_ax = bake_v5_16_poses("H08", RAW_V5 / "h08-elon-main-v5.png", RAW_V5 / "h08-elon-action-v5.png", g4_sp[7], is_ultra=False)
    h8_idle.save(FIGHTERS_DIR / "H08_base.png", "PNG")
    base_manifest["H08"] = {"w": h8_idle.width, "h": h8_idle.height, "ax": h8_ax, "ay": h8_idle.height - 1}
    reg_extra("H08_walk2", scale_pixel_sprite(v6_h8[0], 114))
    reg_extra("H08_sink_heave", scale_pixel_sprite(v6_h8[1], 116))
    h8_sh_im, h8_sh_ax = reg_extra("H08_sink_hurl", scale_pixel_sprite(v6_h8[2], 114))
    reg_extra("H08_sink_toss", h8_sh_im, h8_sh_ax)
    h8_cs1_im, h8_cs1_ax = reg_extra("H08_chainsaw1", scale_pixel_sprite(v6_h8[3], 114))
    reg_extra("H08_chainsaw", h8_cs1_im, h8_cs1_ax)
    reg_extra("H08_chainsaw2", scale_pixel_sprite(v6_h8[4], 115))
    reg_extra("H08_tweet", scale_pixel_sprite(v6_h8[5], 114))
    reg_extra("H08_command", scale_pixel_sprite(v6_h8[6], 114))
    h8_xj = scale_pixel_sprite(v6_h8[7], 112)
    reg_extra("H08_x_jump", h8_xj, compute_torso_anchor_x(h8_xj))

    # High-detail V6 pixel VFX & vehicles baked from #FF00FF with clean #160E20 outline!
    g4_vfx = split_magenta_grid(RAW_V5 / "group4-vfx-props-v6.png", 2, 3, x_tol_frac=0.20)
    v6_vfx_specs = [
        ("proj_amd_wafer", g4_vfx[0], 32),
        ("prop_mi300x_chip", g4_vfx[1], 54),
        ("proj_sink", g4_vfx[2], 40),
        ("proj_cybertruck", g4_vfx[3], 52),
        ("prop_mechazilla", g4_vfx[4], 94),
        ("proj_starship", g4_vfx[5], 66),
    ]
    for vname, vraw, vh in v6_vfx_specs:
        vim = enforce_clean_dark_outline(strip_sole_floor_shadow(scale_pixel_sprite(vraw, vh)))
        bb = vim.getbbox()
        if bb:
            vim = vim.crop(bb)
        vim.save(VFX_DIR / f"{vname}.png", "PNG")
        if vfx_meta is not None:
            vfx_meta[vname] = {"w": vim.width, "h": vim.height}
    if vfx_meta is not None:
        (VFX_DIR / "manifest.json").write_text(json.dumps(vfx_meta, indent=2), encoding="utf-8")

    # 2-portrait sheet (H07 Lisa Su, H08 Elon Musk)
    g4_p_bgr = cv2.imread(str(RAW_V5 / "group4-portraits-v5.png"))
    g4_ph, g4_pw = g4_p_bgr.shape[:2]
    g4_bg = g4_p_bgr[10, 10].astype(np.int16)
    for idx, fid in enumerate(["H07", "H08"]):
        x0, x1 = (idx * g4_pw) // 2, ((idx + 1) * g4_pw) // 2
        sub = g4_p_bgr[:, x0:x1]
        mask = (np.abs(sub.astype(np.int16) - g4_bg).max(axis=2) > 22).astype(np.uint8)
        nl, lbl, st, _ = cv2.connectedComponentsWithStats(mask, 8)
        best = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        ys, xs = np.where(lbl == best)
        box = sub[int(ys.min()):int(ys.max()) + 1, int(xs.min()):int(xs.max()) + 1]
        bh, bw = box.shape[:2]
        if bh > bw:
            dy = int((bh - bw) * 0.35)
            box = box[dy:dy + bw, :]
        elif bw > bh:
            dx = (bw - bh) // 2
            box = box[:, dx:dx + bh]
        rgb = cv2.resize(cv2.cvtColor(box, cv2.COLOR_BGR2RGB), (96, 96), interpolation=cv2.INTER_AREA)
        Image.fromarray(rgb, "RGB").convert("RGBA").save(ROOT / "assets" / "portraits" / f"{fid}.png", "PNG")

    bake_cutin_640x176(RAW_V5 / "cutin-h07-v5.png", VFX_DIR / "cutin_H07.png", y_center_frac=0.47)
    bake_cutin_640x176(RAW_V5 / "cutin-h08-v5.png", VFX_DIR / "cutin_H08.png", y_center_frac=0.47)
    print("Baked Group 4 V5 Zero-White-Fringe Suites (H07, H08) + 2 Portraits + 2 Cut-Ins!")

    # ---- GROUP 5: H09 ZUCK 2.0 + M01 CANONICAL GPT DRAGON + M02 CANONICAL CLAUDE OJOUSAMA ----
    h9_sp = split_magenta_grid(RAW_V5 / "h09-specials-v5.png", 2, 3)
    # [0] walk2, [1] takedown, [2] rayban_counter, [3] liver_hook, [4] cage_roar, [5] win1
    h9_idle, h9_ax = bake_v5_16_poses(
        "H09",
        RAW_V5 / "h09-zuck-main-v5.png",
        RAW_V5 / "h09-zuck-action-v5.png",
        h9_sp[5],
        is_ultra=False,
        flip_main_indices={3},
    )
    h9_idle.save(FIGHTERS_DIR / "H09_base.png", "PNG")
    base_manifest["H09"] = {"w": h9_idle.width, "h": h9_idle.height, "ax": h9_ax, "ay": h9_idle.height - 1}
    reg_extra("H09_walk2", scale_pixel_sprite(h9_sp[0], 114))
    h9_td_im = scale_pixel_sprite_bounded(h9_sp[1], max_w=115, max_h=62)
    reg_extra("H09_takedown", h9_td_im, compute_torso_anchor_x(h9_td_im))
    reg_extra("H09_rayban_counter", scale_pixel_sprite(h9_sp[2], 114))
    reg_extra("H09_liver_hook", scale_pixel_sprite(h9_sp[3], 114))
    reg_extra("H09_cage_roar", scale_pixel_sprite(h9_sp[4], 116))

    m1_sp = [sanitize_m01_zero_green(c) for c in split_magenta_grid(RAW_V5 / "m01-specials-v5.png", 2, 3)]
    # [0] walk2, [1] cast, [2] tail_sweep, [3] lazy_sigh, [4] breath_cast, [5] win1
    m1_idle, m1_ax = bake_v5_16_poses(
        "M01",
        RAW_V5 / "m01-gpt-main-v5.png",
        RAW_V5 / "m01-gpt-action-v5.png",
        m1_sp[5],
        is_ultra=False,
        sanitize_fn=sanitize_m01_zero_green,
    )
    m1_idle.save(FIGHTERS_DIR / "M01_base.png", "PNG")
    base_manifest["M01"] = {"w": m1_idle.width, "h": m1_idle.height, "ax": m1_ax, "ay": m1_idle.height - 1}
    reg_extra("M01_walk2", scale_pixel_sprite(m1_sp[0], 114))
    reg_extra("M01_cast", scale_pixel_sprite(m1_sp[1], 114))
    reg_extra("M01_tail_sweep", scale_pixel_sprite(keep_largest_component(m1_sp[2]), 102))
    reg_extra("M01_lazy_sigh", scale_pixel_sprite(m1_sp[3], 114))
    reg_extra("M01_breath_cast", scale_pixel_sprite(m1_sp[4], 118))

    m2_sp = split_magenta_grid(RAW_V5 / "m02-specials-v5.png", 2, 3)
    # [0] walk2, [1] book_cast, [2] code_slash, [3] red_card, [4] sanctuary_cast, [5] win1
    m2_idle, m2_ax = bake_v5_16_poses(
        "M02",
        RAW_V5 / "m02-claude-main-v5.png",
        RAW_V5 / "m02-claude-action-v5.png",
        m2_sp[5],
        is_ultra=False,
    )
    m2_idle.save(FIGHTERS_DIR / "M02_base.png", "PNG")
    base_manifest["M02"] = {"w": m2_idle.width, "h": m2_idle.height, "ax": m2_ax, "ay": m2_idle.height - 1}
    reg_extra("M02_walk2", scale_pixel_sprite(m2_sp[0], 114))
    reg_extra("M02_book_cast", scale_pixel_sprite(m2_sp[1], 114))
    reg_extra("M02_code_slash", scale_pixel_sprite(m2_sp[2], 110))
    reg_extra("M02_red_card", scale_pixel_sprite(m2_sp[3], 114))
    reg_extra("M02_sanctuary_cast", scale_pixel_sprite(m2_sp[4], 118))

    # Group 5 pixel VFX projectiles & drops
    g5_vfx = split_magenta_grid(RAW_V5 / "group5-vfx-props-v5.png", 2, 3, x_tol_frac=0.20, min_anchor_area=300)
    g5_vfx_specs = [
        ("proj_llama_wave", g5_vfx[0], 36),
        ("proj_llama_herd", g5_vfx[1], 48),
        ("proj_dragon_crystal", sanitize_m01_zero_green(g5_vfx[2]), 32),
        ("prop_dragon_pillar", sanitize_m01_zero_green(g5_vfx[3]), 64),
        ("proj_tome_page", g5_vfx[4], 32),
        ("prop_giant_tome", g5_vfx[5], 56),
    ]
    for vname, vraw, vh in g5_vfx_specs:
        vim = enforce_clean_dark_outline(strip_sole_floor_shadow(scale_pixel_sprite(vraw, vh)))
        bb = vim.getbbox()
        if bb:
            vim = vim.crop(bb)
        vim.save(VFX_DIR / f"{vname}.png", "PNG")
        if vfx_meta is not None:
            vfx_meta[vname] = {"w": vim.width, "h": vim.height}
    if vfx_meta is not None:
        (VFX_DIR / "manifest.json").write_text(json.dumps(vfx_meta, indent=2), encoding="utf-8")

    # Group 5 Portraits (H09 from 3-up group5-portraits-v1; M01 & M02 from 2-up m01-m02-portraits-v2)
    def save_portrait_crop(bgr_sub: np.ndarray, bg_px: np.ndarray, fid: str, sanitize: bool = False) -> None:
        mask = (np.abs(bgr_sub.astype(np.int16) - bg_px).max(axis=2) > 22).astype(np.uint8)
        nl, lbl, st, _ = cv2.connectedComponentsWithStats(mask, 8)
        best = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        ys, xs = np.where(lbl == best)
        box = bgr_sub[int(ys.min()):int(ys.max()) + 1, int(xs.min()):int(xs.max()) + 1]
        bh, bw = box.shape[:2]
        if bh > bw:
            dy = int((bh - bw) * 0.35)
            box = box[dy:dy + bw, :]
        elif bw > bh:
            dx = (bw - bh) // 2
            box = box[:, dx:dx + bh]
        rgb = cv2.resize(cv2.cvtColor(box, cv2.COLOR_BGR2RGB), (96, 96), interpolation=cv2.INTER_AREA)
        out_im = Image.fromarray(rgb, "RGB")
        if sanitize:
            out_im = sanitize_m01_zero_green(out_im.convert("RGBA"))
        out_im.convert("RGBA").save(ROOT / "assets" / "portraits" / f"{fid}.png", "PNG")

    g5_p1_bgr = cv2.imread(str(RAW_V5 / "group5-portraits-v1.png"))
    save_portrait_crop(g5_p1_bgr[:, 0 : g5_p1_bgr.shape[1] // 3], g5_p1_bgr[10, 10].astype(np.int16), "H09")
    g5_p2_bgr = cv2.imread(str(RAW_V5 / "m01-m02-portraits-v2.png"))
    g5_p2_bg = g5_p2_bgr[10, 10].astype(np.int16)
    save_portrait_crop(g5_p2_bgr[:, 0 : g5_p2_bgr.shape[1] // 2], g5_p2_bg, "M01", sanitize=True)
    save_portrait_crop(g5_p2_bgr[:, g5_p2_bgr.shape[1] // 2 :], g5_p2_bg, "M02")

    bake_cutin_640x176(RAW_V5 / "cutin-h09-v1.png", VFX_DIR / "cutin_H09.png", y_center_frac=0.56)
    bake_cutin_640x176(RAW_V5 / "cutin-m01-v2.png", VFX_DIR / "cutin_M01.png", y_center_frac=0.50)
    bake_cutin_640x176(RAW_V5 / "cutin-m02-v2.png", VFX_DIR / "cutin_M02.png", y_center_frac=0.50)
    print("Baked Group 5 V5 Zero-White-Fringe Suites (H09, M01, M02) + 6 VFX + 3 Portraits + 3 Cut-Ins!")

    # ---- GROUP 6 & GROUP 7: M03..M08 CANONICAL V5 FULL ANIMATION SUITES ----
    def bake_v5_group67_fighter(
        fid: str,
        main_path: Path,
        action_path: Path,
        specials_path: Path,
        special_names: list[str],  # length 4 matching sp_cells[1..4]
        keep_largest_special_indices: set[int] | None = None,
        flip_action_indices: set[int] | None = None,
    ) -> None:
        m_cells = split_magenta_grid(main_path, 2, 4)      # [idle1, idle2, walk1, jab, heavy, uppercut, sweep, crouch]
        a_cells = split_magenta_grid(action_path, 2, 3)    # [jump_rise, jump_fall, air_kick, block, hit, ko]
        s_cells = split_magenta_grid(specials_path, 2, 3)  # [walk2, sp1, sp2, sp3, sp4, win1]
        if flip_action_indices:
            for idx in flip_action_indices:
                a_cells[idx] = a_cells[idx].transpose(Image.Transpose.FLIP_LEFT_RIGHT)

        base_h = 114
        kl_rot = a_cells[4].rotate(18, resample=Image.Resampling.NEAREST, expand=True)
        if kl_rot.getbbox():
            kl_rot = kl_rot.crop(kl_rot.getbbox())

        core_specs: list[tuple[str, Image.Image, int, str]] = [
            ("idle1", m_cells[0], base_h, "foot"),
            ("idle2", m_cells[1], base_h - 1, "foot"),
            ("walk1", m_cells[2], base_h, "foot"),
            ("walk2", s_cells[0], base_h, "foot"),
            ("backstep", s_cells[0], base_h - 4, "torso"),
            ("jab", m_cells[3], base_h, "foot"),
            ("heavy", m_cells[4], base_h, "foot"),
            ("launch", m_cells[5], base_h + 4, "foot"),
            ("uppercut", m_cells[5], base_h + 4, "foot"),
            ("sweep", m_cells[6], base_h - 22, "foot"),
            ("crouch", m_cells[7], base_h - 22, "foot"),
            ("jump_rise", a_cells[0], base_h - 2, "torso"),
            ("jump_fall", a_cells[1], base_h - 4, "torso"),
            ("air_kick", a_cells[2], base_h - 6, "torso"),
            ("jump", a_cells[2], base_h - 6, "torso"),
            ("block", a_cells[3], base_h, "foot"),
            ("hit", a_cells[4], base_h, "torso"),
            ("win1", s_cells[5], base_h, "foot"),
        ]
        saved: dict[str, tuple[Image.Image, int]] = {}
        ref_idle = scale_pixel_sprite(m_cells[0], base_h)
        action_and_special = {"walk2", "backstep", "jump_rise", "jump_fall", "air_kick", "jump", "block", "hit", "win1"}
        for suffix, raw_im, th, anc_kind in core_specs:
            scaled = scale_pixel_sprite(raw_im, th)
            if suffix in action_and_special:
                scaled = harmonize_lab_tone(scaled, ref_idle)
            ax = compute_torso_anchor_x(scaled) if anc_kind == "torso" else compute_foot_anchor_x(scaled)
            saved[suffix] = reg_extra(f"{fid}_{suffix}", scaled, ax)

        kl_scaled = harmonize_lab_tone(scale_pixel_sprite_bounded(kl_rot, max_w=108, max_h=96), ref_idle)
        saved["knocked_launch"] = reg_extra(f"{fid}_knocked_launch", kl_scaled, compute_torso_anchor_x(kl_scaled))
        ko_scaled = harmonize_lab_tone(scale_pixel_sprite_bounded(a_cells[5], max_w=116, max_h=54), ref_idle)
        saved["ko"] = reg_extra(f"{fid}_ko", ko_scaled, compute_torso_anchor_x(ko_scaled))
        reg_extra(f"{fid}_walk", saved["walk1"][0], saved["walk1"][1])
        reg_extra(f"{fid}_rush2", saved["heavy"][0], saved["heavy"][1])
        reg_extra(f"{fid}_win2", saved["idle1"][0], saved["idle1"][1])

        idle_im, idle_ax = saved["idle1"]
        idle_im.save(FIGHTERS_DIR / f"{fid}_base.png", "PNG")
        base_manifest[fid] = {"w": idle_im.width, "h": idle_im.height, "ax": idle_ax, "ay": idle_im.height - 1}

        for sp_idx, sp_name in enumerate(special_names, start=1):
            sp_raw = s_cells[sp_idx]
            if keep_largest_special_indices and sp_idx in keep_largest_special_indices:
                sp_raw = keep_largest_component(sp_raw)
            sp_th = base_h + 2 if sp_idx == 4 else base_h
            sp_scaled = scale_pixel_sprite(sp_raw, sp_th)
            if sp_name not in {"r1_tsunami", "voice_super"}:
                sp_scaled = harmonize_lab_tone(sp_scaled, ref_idle)
            reg_extra(f"{fid}_{sp_name}", sp_scaled)

    bake_v5_group67_fighter(
        "M03",
        RAW_V5 / "m03-gemini-main-v5.png",
        RAW_V5 / "m03-gemini-action-v5.png",
        RAW_V5 / "m03-specials-v5.png",
        ["star_throw", "flash_dash", "search_hop", "ultra_cast"],
        keep_largest_special_indices={1, 4},
    )
    bake_v5_group67_fighter(
        "M04",
        RAW_V5 / "m04-grok-main-v5.png",
        RAW_V5 / "m04-grok-action-v5.png",
        RAW_V5 / "m04-specials-v5.png",
        ["bat_cast", "axe_rush", "smirk_counter", "axe_cyclone"],
        keep_largest_special_indices={1},
    )
    bake_v5_group67_fighter(
        "M05",
        RAW_V5 / "m05-deepseek-main-v5.png",
        RAW_V5 / "m05-deepseek-action-v5.png",
        RAW_V5 / "m05-specials-v5.png",
        ["spinner_cast", "whale_chomp", "eat_rice", "r1_tsunami"],
        keep_largest_special_indices={1},
    )
    bake_v5_group67_fighter(
        "M06",
        RAW_V5 / "m06-doubao-main-v5.png",
        RAW_V5 / "m06-doubao-action-v5.png",
        RAW_V5 / "m06-specials-v5.png",
        ["voice_cast", "scarf_whip", "drool_heal", "voice_super"],
        keep_largest_special_indices={1},
        flip_action_indices={5},
    )
    bake_v5_group67_fighter(
        "M07",
        RAW_V5 / "m07-qwen-main-v5.png",
        RAW_V5 / "m07-qwen-action-v5.png",
        RAW_V5 / "m07-specials-v5.png",
        ["fan_throw", "scale_thrust", "fan_screen", "qwen_max"],
        keep_largest_special_indices={1},
    )
    bake_v5_group67_fighter(
        "M08",
        RAW_V5 / "m08-kimi-main-v5.png",
        RAW_V5 / "m08-kimi-action-v5.png",
        RAW_V5 / "m08-specials-v5.png",
        ["prism_cast", "flute_dash", "bookmark_warp", "moon_symphony"],
        keep_largest_special_indices=None,
    )

    # Group 6 & Group 7 V5 pixel VFX & props
    g6_vfx = split_magenta_grid(RAW_V5 / "group6-vfx-props-v5.png", 2, 3, x_tol_frac=0.20, min_anchor_area=200)
    g7_vfx = split_magenta_grid(RAW_V5 / "group7-vfx-props-v5.png", 2, 3, x_tol_frac=0.20, min_anchor_area=200)
    g67_vfx_specs = [
        ("proj_star4", g6_vfx[0], 32),
        ("prop_gemini_meteor", g6_vfx[1], 54),
        ("proj_bat", g6_vfx[2], 34),
        ("prop_blood_moon", g6_vfx[3], 62),
        ("proj_spinner", g6_vfx[4], 36),
        ("prop_giant_whale_jaw", g6_vfx[5], 62),
        ("proj_chat_bubble", g7_vfx[0], 34),
        ("proj_drool_drop", g7_vfx[1], 28),
        ("proj_fan", g7_vfx[2], 36),
        ("prop_qwen_hex", g7_vfx[3], 54),
        ("proj_prism", g7_vfx[4], 34),
        ("prop_kimi_moon", g7_vfx[5], 56),
    ]
    for vname, vraw, vh in g67_vfx_specs:
        vim = enforce_clean_dark_outline(strip_sole_floor_shadow(scale_pixel_sprite(vraw, vh)))
        bb = vim.getbbox()
        if bb:
            vim = vim.crop(bb)
        vim.save(VFX_DIR / f"{vname}.png", "PNG")
        if vfx_meta is not None:
            vfx_meta[vname] = {"w": vim.width, "h": vim.height}
    if vfx_meta is not None:
        (VFX_DIR / "manifest.json").write_text(json.dumps(vfx_meta, indent=2), encoding="utf-8")

    # Group 6 & 7 96x96 Arcade Portraits
    for p_path, fids in [
        (RAW_V5 / "group6-portraits-v1.jpg", ["M03", "M04", "M05"]),
        (RAW_V5 / "group7-portraits-v1.jpg", ["M06", "M07", "M08"]),
    ]:
        p_im = Image.open(p_path).convert("RGB")
        pw, ph = p_im.size
        cell_w = pw // 3
        for idx, fid in enumerate(fids):
            sub = p_im.crop((idx * cell_w + 6, 6, (idx + 1) * cell_w - 6, ph - 6))
            sw, sh = sub.size
            top = int(sh * 0.03)
            side = min(sw, sh - top)
            left = (sw - side) // 2
            sq = sub.crop((left, top, left + side, top + side)).resize((96, 96), Image.Resampling.LANCZOS)
            sq.convert("RGBA").save(ROOT / "assets" / "portraits" / f"{fid}.png", "PNG")

    # Group 6 & 7 Full-Bleed 640x176 Super Cut-Ins (upper-middle 0.38 keeps crowns/ahoge/scarves/moon unclipped!)
    for fid_l in ["m03", "m04", "m05", "m06", "m07", "m08"]:
        bake_cutin_640x176(RAW_V5 / f"cutin-{fid_l}-v1.jpg", VFX_DIR / f"cutin_{fid_l.upper()}.png", y_center_frac=0.38)
    print("Baked Group 6 & 7 V5 Suites (M03..M08) + 12 VFX + 6 Portraits + 6 Cut-Ins!")


def rebuild_sprite_registry(f_man: dict, v_man: dict) -> None:
    lines = [
        "// Auto-generated static asset registry for fighter pose frames, pixel VFX & cut-ins",
        "import type { FighterId } from \"./roster-data\";",
        "import fManifest from \"../assets/fighters/manifest.json\";",
        "import vManifest from \"../assets/vfx/manifest.json\";",
        "import cutinH01 from \"../assets/vfx/cutin_H01.png\";",
        "import cutinH02 from \"../assets/vfx/cutin_H02.png\";",
        "import cutinH03 from \"../assets/vfx/cutin_H03.png\";",
        "import cutinH04 from \"../assets/vfx/cutin_H04.png\";",
        "import cutinH05 from \"../assets/vfx/cutin_H05.png\";",
        "import cutinH05W from \"../assets/vfx/cutin_H05W.png\";",
        "import cutinH06 from \"../assets/vfx/cutin_H06.png\";",
        "import cutinH07 from \"../assets/vfx/cutin_H07.png\";",
        "import cutinH08 from \"../assets/vfx/cutin_H08.png\";",
        "import cutinH09 from \"../assets/vfx/cutin_H09.png\";",
        "import cutinM01 from \"../assets/vfx/cutin_M01.png\";",
        "import cutinM02 from \"../assets/vfx/cutin_M02.png\";",
        "import cutinM03 from \"../assets/vfx/cutin_M03.png\";",
        "import cutinM04 from \"../assets/vfx/cutin_M04.png\";",
        "import cutinM05 from \"../assets/vfx/cutin_M05.png\";",
        "import cutinM06 from \"../assets/vfx/cutin_M06.png\";",
        "import cutinM07 from \"../assets/vfx/cutin_M07.png\";",
        "import cutinM08 from \"../assets/vfx/cutin_M08.png\";",
        "",
    ]
    for key in sorted(f_man.keys()):
        lines.append(f"import fp_{key} from \"../assets/fighters/{key}.png\";")
    lines.append("")
    for key in sorted(v_man.keys()):
        lines.append(f"import vx_{key} from \"../assets/vfx/{key}.png\";")
    lines.extend([
        "",
        "export interface PoseBoxMeta { w: number; h: number; ax: number; ay: number; src: string; }",
        "export interface VfxBoxMeta { w: number; h: number; src: string; }",
        "const F_EXTRA = fManifest.extra as Record<string, { w: number; h: number; ax: number; ay: number }>;",
        "const V_RAW = vManifest as Record<string, { w: number; h: number }>;",
        "",
        "export const ALL_POSE_SPRITES: Record<string, PoseBoxMeta> = {",
    ])
    for key in sorted(f_man.keys()):
        lines.append(f"  {key}: {{ ...F_EXTRA.{key}, src: fp_{key} }},")
    lines.extend([
        "};",
        "",
        "export const VFX_SPRITES: Record<string, VfxBoxMeta> = {",
    ])
    for key in sorted(v_man.keys()):
        lines.append(f"  {key}: {{ ...V_RAW.{key}, src: vx_{key} }},")
    lines.extend([
        "};",
        "",
        "export { cutinH05W as CUTIN_H05W };",
        "",
        "export const CUTIN_SPRITES: Partial<Record<FighterId, string>> = {",
        "  H01: cutinH01,",
        "  H02: cutinH02,",
        "  H03: cutinH03,",
        "  H04: cutinH04,",
        "  H05: cutinH05,",
        "  H06: cutinH06,",
        "  H07: cutinH07,",
        "  H08: cutinH08,",
        "  H09: cutinH09,",
        "  M01: cutinM01,",
        "  M02: cutinM02,",
        "  M03: cutinM03,",
        "  M04: cutinM04,",
        "  M05: cutinM05,",
        "  M06: cutinM06,",
        "  M07: cutinM07,",
        "  M08: cutinM08,",
        "};",
        "",
    ])
    (ROOT / "components" / "sprite-registry.ts").write_text("\n".join(lines), encoding="utf-8")
    print(f"Wrote sprite-registry.ts with {len(f_man)} fighter poses, {len(v_man)} VFX sprites, 18 full-bleed cut-ins")


def rebake_clean_legacy_bases(base_manifest: dict) -> None:
    """Re-extract M03..M08 base sprites with zero cross-cell bleed and clean dark floor-shadow removal."""
    m1 = Image.open(RAW_V2 / "models-1-global.png").convert("RGB")
    m2 = Image.open(RAW_V2 / "models-2-cn.png").convert("RGB")
    ndb = Image.open(RAW_V2.parent / "v3" / "new-doubao.png").convert("RGB")

    specs = [
        ("M03", m1,  (700, 254, 1024, 750), 114, False, 0.48),
        ("M04", m1,  (1036, 256, 1368, 750), 122, True, 0.48),
        ("M05", m2,  (20,  284, 363,  752), 116, False, 0.48),
        ("M06", ndb, (36,  336, 364,  752), 108, False, 0.45),
        ("M07", m2,  (364, 298, 684,  752), 112, False, 0.46),
        ("M08", m2,  (696, 300, 1024, 752), 114, True,  0.50),
    ]

    for fid, im, (x0, y0, x1, y1), target_h, flip_x, ax_ratio in specs:
        arr_full = np.array(im, dtype=np.int16)
        margin = np.concatenate(
            [
                arr_full[y0 + 30 : y0 + 130, x0 + 2 : x0 + 10, :].reshape(-1, 3),
                arr_full[y0 + 30 : y0 + 130, x1 - 10 : x1 - 2, :].reshape(-1, 3),
            ],
            axis=0,
        )
        bg = np.median(margin, axis=0)
        sub = im.crop((x0, y0, x1, y1)).convert("RGBA")
        arr = np.array(sub, dtype=np.int16)
        h, w, _ = arr.shape
        max_diff = np.max(np.abs(arr[:, :, :3] - bg), axis=2)

        r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
        is_bg_ext = max_diff <= 13
        bot_band = slice(max(0, h - 28), h)
        dark_shadow_bot = (
            (r[bot_band] < 20)
            & (g[bot_band] < 24)
            & (b[bot_band] < 42)
            & ((r[bot_band] + g[bot_band] + b[bot_band]) < 72)
        )
        is_bg_ext[bot_band] |= dark_shadow_bot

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

        # Clear enclosed background & dark ground-shadow pockets (>=450 source px)
        yy_grid = np.arange(h)[:, None]
        pocket_cand = (~ext) & (
            (max_diff <= 11)
            | ((yy_grid >= h - 120) & (r < 18) & (g < 22) & (b < 40))
        )
        nl, lbls, st, _ = cv2.connectedComponentsWithStats(pocket_cand.astype(np.uint8), connectivity=4)
        for k in range(1, nl):
            if st[k, cv2.CC_STAT_AREA] >= 450:
                comp = lbls == k
                dil = cv2.dilate(comp.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
                ext |= comp | (dil & ((max_diff <= 13) | ((yy_grid >= h - 120) & (r < 20) & (g < 24) & (b < 42))))

        alpha = np.where(ext, 0, 255).astype(np.uint8)
        nl2, lbls2, st2, _ = cv2.connectedComponentsWithStats((alpha > 0).astype(np.uint8), connectivity=8)
        for k in range(1, nl2):
            if st2[k, cv2.CC_STAT_AREA] < 95:
                alpha[lbls2 == k] = 0

        rgba_arr = np.array(sub, dtype=np.uint8)
        rgba_arr[:, :, 3] = alpha
        rgba = Image.fromarray(rgba_arr, "RGBA")
        bb = rgba.getbbox()
        if bb:
            rgba = rgba.crop(bb)
        if flip_x:
            rgba = rgba.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        spr = strip_sole_floor_shadow(scale_pixel_sprite(rgba, target_h))
        bb2 = spr.getbbox()
        if bb2:
            spr = spr.crop(bb2)
        spr.save(FIGHTERS_DIR / f"{fid}_base.png", "PNG")
        base_manifest[fid] = {
            "w": spr.width,
            "h": spr.height,
            "ax": max(0, min(spr.width - 1, round(spr.width * ax_ratio))),
            "ay": spr.height - 1,
        }
        print(f"Re-baked clean base {fid}: {spr.width}x{spr.height} (ax={base_manifest[fid]['ax']})")


def main() -> None:
    vfx_meta = bake_vfx_sprites()
    base_manifest = json.loads((FIGHTERS_DIR / "manifest.json").read_text())["base"]
    extra_frames: dict[str, dict] = {}

    bake_tibo_and_poteto_gold_standard(base_manifest, extra_frames)
    bake_sam_and_dario_v9(base_manifest, extra_frames, vfx_meta)

    other_ids: list[str] = []
    for fid in other_ids:
        base_im = Image.open(FIGHTERS_DIR / f"{fid}_base.png").convert("RGBA")
        bm = base_manifest[fid]
        poses = synthesize_poses_from_base(base_im, bm["ax"])
        for suffix, (pim, pax, pay) in poses.items():
            key = f"{fid}_{suffix}"
            pim.save(FIGHTERS_DIR / f"{key}.png", "PNG")
            extra_frames[key] = {"w": pim.width, "h": pim.height, "ax": pax, "ay": pay}

    # Update H01_base / H02_base metadata to align with idle1 cleanly
    extra_frames_sorted = dict(sorted(extra_frames.items()))
    (FIGHTERS_DIR / "manifest.json").write_text(
        json.dumps({"base": base_manifest, "extra": extra_frames_sorted}, indent=2),
        encoding="utf-8",
    )
    rebuild_sprite_registry(extra_frames_sorted, vfx_meta)
    build_tibo_poteto_proof_sheet(extra_frames_sorted)

    # Normalize every project PNG to pure RGBA so Bevy/Vello never hits Unsupported output_color_type
    for sub in ["fighters", "vfx", "portraits", "stages"]:
        for png_p in sorted((ROOT / "assets" / sub).glob("*.png")):
            cur_im = Image.open(png_p)
            if cur_im.mode != "RGBA":
                cur_im.convert("RGBA").save(png_p, "PNG")


if __name__ == "__main__":
    main()
