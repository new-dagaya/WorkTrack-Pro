"""Generate adaptive Android launcher icons (60% scaled foreground on #050807) using Pillow."""

from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SRC_ICON = ROOT / "public" / "icon-512.png"
SRC_FG_ICON = ROOT / "public" / "icon-foreground-512.png"
RES_DIR = ROOT / "android" / "app" / "src" / "main" / "res"
BG_COLOR = (5, 8, 7, 255)  # #050807
BG_HEX = "#050807"
FOREGROUND_SCALE = 0.60

DENSITIES = [
    ("mipmap-mdpi", 48, 108),
    ("mipmap-hdpi", 72, 162),
    ("mipmap-xhdpi", 96, 216),
    ("mipmap-xxhdpi", 144, 324),
    ("mipmap-xxxhdpi", 192, 432),
]

ADAPTIVE_XML = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
"""

BG_COLORS_XML = f"""<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">{BG_HEX}</color>
</resources>
"""


def extract_clean_monogram(src: Image.Image) -> Image.Image:
    """Strip pure #050807 background to transparent while preserving both #00ff88 and #ffffff colors."""
    rgba = src.convert("RGBA")
    pixels = rgba.load()
    w, h = rgba.size
    bg_r, bg_g, bg_b = 5.0, 8.0, 7.0
    for y in range(h):
        for x in range(w):
            r, g, b, a = pixels[x, y]
            # Background is (5, 8, 7); green W/check is (0, 255, 136); white T is (255, 255, 255)
            dr = max(0.0, r - bg_r) / (255.0 - bg_r)
            dg = max(0.0, g - bg_g) / (255.0 - bg_g)
            db = max(0.0, b - bg_b) / (255.0 - bg_b)
            alpha = max(dr, dg, db) * (a / 255.0)
            if alpha <= 0.02:
                pixels[x, y] = (0, 0, 0, 0)
            else:
                out_r = max(0, min(255, int(round((r - bg_r * (1.0 - alpha)) / alpha))))
                out_g = max(0, min(255, int(round((g - bg_g * (1.0 - alpha)) / alpha))))
                out_b = max(0, min(255, int(round((b - bg_b * (1.0 - alpha)) / alpha))))
                pixels[x, y] = (out_r, out_g, out_b, int(round(alpha * 255)))
    return rgba


def make_square_icon(src: Image.Image, size: int) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), BG_COLOR)
    resized = src.resize((size, size), Image.Resampling.LANCZOS)
    canvas.alpha_composite(resized, (0, 0))
    return canvas


def make_round_icon(src: Image.Image, size: int) -> Image.Image:
    square = make_square_icon(src, size)
    mask = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(mask)
    draw.ellipse((0, 0, size - 1, size - 1), fill=255)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(square, (0, 0), mask)
    return out


def make_adaptive_foreground(src: Image.Image, size: int) -> Image.Image:
    # Adaptive icon safe zone: scale exact transparent logo graphic to 60% centered over #050807 background
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    emblem = (
        Image.open(SRC_FG_ICON).convert("RGBA")
        if SRC_FG_ICON.exists()
        else extract_clean_monogram(src)
    )
    inner = max(1, int(round(size * FOREGROUND_SCALE)))
    resized = emblem.resize((inner, inner), Image.Resampling.LANCZOS)
    offset = ((size - inner) // 2, (size - inner) // 2)
    canvas.alpha_composite(resized, offset)
    return canvas


def main() -> None:
    if not SRC_ICON.exists():
        raise FileNotFoundError(f"Source icon not found: {SRC_ICON}")
    if not RES_DIR.exists():
        print("android/app/src/main/res not found yet; skipping Python icon generation.")
        return

    src = Image.open(SRC_ICON).convert("RGBA")

    for folder, launcher_size, fg_size in DENSITIES:
        out_dir = RES_DIR / folder
        out_dir.mkdir(parents=True, exist_ok=True)
        make_square_icon(src, launcher_size).save(out_dir / "ic_launcher.png", "PNG")
        make_round_icon(src, launcher_size).save(out_dir / "ic_launcher_round.png", "PNG")
        make_adaptive_foreground(src, fg_size).save(
            out_dir / "ic_launcher_foreground.png", "PNG"
        )

    values_dir = RES_DIR / "values"
    values_dir.mkdir(parents=True, exist_ok=True)
    (values_dir / "ic_launcher_background.xml").write_text(BG_COLORS_XML, encoding="utf-8")

    anydpi_dir = RES_DIR / "mipmap-anydpi-v26"
    anydpi_dir.mkdir(parents=True, exist_ok=True)
    (anydpi_dir / "ic_launcher.xml").write_text(ADAPTIVE_XML, encoding="utf-8")
    (anydpi_dir / "ic_launcher_round.xml").write_text(ADAPTIVE_XML, encoding="utf-8")

    print("Generated 60%-scaled adaptive Android launcher icons on #050807.")


if __name__ == "__main__":
    main()
