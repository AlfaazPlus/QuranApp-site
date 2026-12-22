#!/usr/bin/env python3
"""
Reusable script to frame, crop, annotate, watermark, and optimize QuranApp help screenshots.

Usage:
  python3 scripts/frame_help_image.py <input.png> <output.webp> [options]

Options:
  --crop-top PX           Pixels to remove from top (status bar). Default: 100
  --crop-bottom PX        Y coordinate to crop bottom at (0 = auto/full). Default: 0
  --auto-trim             Trim excessive solid trailing whitespace at the bottom.
  --trim-x PX             Pixels to trim symmetrically from left/right edges. Default: 0
  --width PX              Inner screenshot width in pixels. Default: 640
  --quality N             WebP quality (1-100). Default: 88
  --dark                  Use dark canvas background matching dark-mode screenshots.
  --box x0,y0,x1,y1       Optional subtle highlight rounded box (raw screenshot pixels). Repeatable.
  --arrow x0,y0,x1,y1     Optional crisp minimal arrow from (x0,y0) to (x1,y1) (raw pixels). Repeatable.
"""

import argparse
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ICON_PATH = Path("public/images/siteicons/icon-512.png")


def load_font(size: int, bold: bool = False):
    candidates = (
        [
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
            "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf",
        ]
        if bold
        else [
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
            "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf",
        ]
    )
    for p in candidates:
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def parse_coords(spec: str) -> tuple[float, float, float, float]:
    parts = [float(x.strip()) for x in spec.split(",")]
    if len(parts) != 4:
        raise ValueError(f"Expected 4 comma-separated numbers, got: {spec}")
    return parts[0], parts[1], parts[2], parts[3]


def detect_bottom_trim(img: Image.Image, pad_after: int = 80, min_ratio: float = 0.55) -> int:
    rgb = img.convert("RGB")
    w, h = rgb.size
    bg = rgb.getpixel((w // 2, h - 4))
    px = rgb.load()
    min_y = int(h * min_ratio)
    last_content_y = h

    for y in range(h - 1, min_y, -4):
        row_diff = False
        for x in range(20, w - 20, 8):
            r, g, b = px[x, y]
            if abs(r - bg[0]) + abs(g - bg[1]) + abs(b - bg[2]) > 18:
                row_diff = True
                break
        if row_diff:
            last_content_y = min(h, y + pad_after)
            break

    return last_content_y


def draw_arrow(draw: ImageDraw.ImageDraw, x0: float, y0: float, x1: float, y1: float, color, width: int = 5):
    draw.line((x0, y0, x1, y1), fill=color, width=width)
    angle = math.atan2(y1 - y0, x1 - x0)
    head_len = 16
    spread = 0.52
    p1 = (x1 - head_len * math.cos(angle - spread), y1 - head_len * math.sin(angle - spread))
    p2 = (x1 - head_len * math.cos(angle + spread), y1 - head_len * math.sin(angle + spread))
    draw.polygon([(x1, y1), p1, p2], fill=color)


def frame_screenshot(
    src: Path,
    dst: Path,
    crop_top: int = 100,
    crop_bottom: int = 0,
    auto_trim: bool = False,
    trim_x: int = 0,
    inner_w: int = 640,
    quality: int = 88,
    dark: bool = False,
    boxes: list[str] | None = None,
    arrows: list[str] | None = None,
) -> None:
    im = Image.open(src).convert("RGBA")
    w, h = im.size

    top = max(0, min(crop_top, h - 10))
    bottom = crop_bottom if crop_bottom > top else h
    left = max(0, trim_x)
    right = max(left + 10, w - trim_x)
    cropped = im.crop((left, top, right, bottom))

    if auto_trim and crop_bottom == 0:
        trimmed_h = detect_bottom_trim(cropped)
        cropped = cropped.crop((0, 0, cropped.width, trimmed_h))

    ratio = inner_w / cropped.width
    inner_h = int(cropped.height * ratio)
    shot = cropped.resize((inner_w, inner_h), Image.Resampling.LANCZOS)

    # Optional editorial annotation (distinct warm coral-amber so it never blends into QuranApp's green UI)
    if boxes or arrows:
        overlay = Image.new("RGBA", (inner_w, inner_h), (0, 0, 0, 0))
        odraw = ImageDraw.Draw(overlay)
        accent_stroke = (224, 90, 43, 240) if not dark else (255, 138, 86, 240)  # #E05A2B / #FF8A56
        accent_fill = (224, 90, 43, 18) if not dark else (255, 138, 86, 24)
        halo = (255, 255, 255, 225) if not dark else (17, 24, 21, 225)

        for spec in boxes or []:
            x0, y0, x1, y1 = parse_coords(spec)
            bx0 = (x0 - left) * ratio
            by0 = (y0 - top) * ratio
            bx1 = (x1 - left) * ratio
            by1 = (y1 - top) * ratio
            # Subtle outer halo + crisp coral highlight border
            odraw.rounded_rectangle((bx0 - 2, by0 - 2, bx1 + 2, by1 + 2), radius=20, outline=halo, width=3)
            odraw.rounded_rectangle((bx0, by0, bx1, by1), radius=18, fill=accent_fill, outline=accent_stroke, width=4)

        for spec in arrows or []:
            x0, y0, x1, y1 = parse_coords(spec)
            ax0 = (x0 - left) * ratio
            ay0 = (y0 - top) * ratio
            ax1 = (x1 - left) * ratio
            ay1 = (y1 - top) * ratio
            draw_arrow(odraw, ax0, ay0, ax1, ay1, color=halo, width=9)
            draw_arrow(odraw, ax0, ay0, ax1, ay1, color=accent_stroke, width=5)

        shot = Image.alpha_composite(shot, overlay)

    # Generic, simple flat mobile frame geometry
    bezel_side = 18
    bezel_top = 44
    bezel_bottom = 26
    screen_r = 26
    frame_r = 44

    frame_w = inner_w + bezel_side * 2
    frame_h = inner_h + bezel_top + bezel_bottom

    pad_x = 56
    pad_top = 44
    footer_h = 74
    canvas_w = frame_w + pad_x * 2
    canvas_h = frame_h + pad_top + footer_h

    if dark:
        canvas_bg = (17, 24, 21, 255)
        frame_fill = (32, 39, 36, 255)
        frame_outline = (55, 68, 62, 255)
        speaker_fill = (60, 72, 66, 255)
        brand_fill = (110, 211, 174, 240)
        url_fill = (160, 178, 170, 210)
    else:
        canvas_bg = (242, 247, 244, 255)
        frame_fill = (28, 33, 31, 255)
        frame_outline = (16, 20, 18, 255)
        speaker_fill = (64, 72, 68, 255)
        brand_fill = (0, 112, 74, 240)
        url_fill = (92, 112, 103, 215)

    canvas = Image.new("RGBA", (canvas_w, canvas_h), canvas_bg)
    draw = ImageDraw.Draw(canvas)

    fx0, fy0 = pad_x, pad_top
    fx1, fy1 = fx0 + frame_w, fy0 + frame_h
    draw.rounded_rectangle((fx0, fy0, fx1, fy1), radius=frame_r, fill=frame_fill, outline=frame_outline, width=2)

    sp_w, sp_h = 84, 8
    sp_x = fx0 + (frame_w - sp_w) // 2
    sp_y = fy0 + (bezel_top - sp_h) // 2
    draw.rounded_rectangle((sp_x, sp_y, sp_x + sp_w, sp_y + sp_h), radius=4, fill=speaker_fill)

    sx0, sy0 = fx0 + bezel_side, fy0 + bezel_top
    mask = Image.new("L", (inner_w, inner_h), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, inner_w - 1, inner_h - 1), radius=screen_r, fill=255)
    canvas.paste(shot, (sx0, sy0), mask)

    fy = fy1 + footer_h // 2
    font_brand = load_font(22, bold=True)
    font_url = load_font(18, bold=False)

    if ICON_PATH.exists():
        icon = Image.open(ICON_PATH).convert("RGBA").resize((28, 28), Image.Resampling.LANCZOS)
        canvas.paste(icon, (fx0, fy - 14), icon)
        text_x = fx0 + 38
    else:
        text_x = fx0

    draw.text((text_x, fy), "QuranApp", font=font_brand, fill=brand_fill, anchor="lm")
    draw.text((fx1, fy), "quran.alfaazplus.com", font=font_url, fill=url_fill, anchor="rm")

    dst.parent.mkdir(parents=True, exist_ok=True)
    canvas.convert("RGB").save(dst, "WEBP", quality=quality, method=6)
    print(f"Saved {dst} ({canvas_w}x{canvas_h}, {dst.stat().st_size} bytes)")


def main():
    parser = argparse.ArgumentParser(description="Frame, annotate & watermark QuranApp help screenshots.")
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--crop-top", type=int, default=100)
    parser.add_argument("--crop-bottom", type=int, default=0)
    parser.add_argument("--auto-trim", action="store_true")
    parser.add_argument("--trim-x", type=int, default=0)
    parser.add_argument("--width", type=int, default=640)
    parser.add_argument("--quality", type=int, default=88)
    parser.add_argument("--dark", action="store_true")
    parser.add_argument("--box", action="append", default=[])
    parser.add_argument("--arrow", action="append", default=[])
    args = parser.parse_args()

    frame_screenshot(
        src=args.input,
        dst=args.output,
        crop_top=args.crop_top,
        crop_bottom=args.crop_bottom,
        auto_trim=args.auto_trim,
        trim_x=args.trim_x,
        inner_w=args.width,
        quality=args.quality,
        dark=args.dark,
        boxes=args.box,
        arrows=args.arrow,
    )


if __name__ == "__main__":
    main()
