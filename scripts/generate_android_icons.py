"""Generate adaptive Android launcher icons (60% scaled foreground on #050807) using Pillow."""

from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SRC_ICON = ROOT / "public" / "icon-512.png"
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
    """Convert pure #050807 background pixels to transparent, keeping only the crisp #00ff88 emblem."""
    rgba = src.convert("RGBA")
    pixels = rgba.load()
    w, h = rgba.size
    for y in range(h):
        for x in range(w):
            _, g, _, a = pixels[x, y]
            # Background is (5, 8, 7); monogram is (0, 255, 136)
            alpha = max(0.0, min(1.0, (g - 8.0) / (255.0 - 8.0))) * (a / 255.0)
            if alpha <= 0.01:
                pixels[x, y] = (0, 0, 0, 0)
            else:
                pixels[x, y] = (0, 255, 136, int(round(alpha * 255)))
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
    # Adaptive icon safe zone: scale transparent #00ff88 monogram to 60% centered over #050807 background
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    emblem = extract_clean_monogram(src)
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
