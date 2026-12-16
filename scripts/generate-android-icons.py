"""Draw Meridian launcher, splash, and notification artwork."""

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path("/workspace/android/app/src/main/res")
BG = (14, 15, 16, 255)
TEAL = (47, 158, 146, 255)
CREAM = (236, 234, 228, 255)

LAUNCHER = {
    "mipmap-mdpi": 48,
    "mipmap-hdpi": 72,
    "mipmap-xhdpi": 96,
    "mipmap-xxhdpi": 144,
    "mipmap-xxxhdpi": 192,
}
FOREGROUND = {
    "mipmap-mdpi": 108,
    "mipmap-hdpi": 162,
    "mipmap-xhdpi": 216,
    "mipmap-xxhdpi": 324,
    "mipmap-xxxhdpi": 432,
}
SPLASH = {
    "drawable-port-mdpi": (320, 480),
    "drawable-port-hdpi": (480, 800),
    "drawable-port-xhdpi": (720, 1280),
    "drawable-port-xxhdpi": (960, 1600),
    "drawable-port-xxxhdpi": (1280, 1920),
    "drawable-land-mdpi": (480, 320),
    "drawable-land-hdpi": (800, 480),
    "drawable-land-xhdpi": (1280, 720),
    "drawable-land-xxhdpi": (1600, 960),
    "drawable-land-xxxhdpi": (1920, 1280),
    "drawable": (480, 800),
}


def mark(size: int, pad: float, background: bool) -> Image.Image:
    image = Image.new("RGBA", (size, size), BG if background else (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    inset = int(size * pad)
    box = [inset, inset, size - inset - 1, size - inset - 1]
    width = max(2, size // 22)
    draw.ellipse(box, outline=TEAL, width=width)
    y = int(size * 0.62)
    draw.line([(int(size * 0.30), y), (int(size * 0.70), y)], fill=CREAM, width=max(2, size // 28))
    radius = max(2, size // 36)
    cx = size // 2
    cy = int(size * 0.46)
    draw.ellipse([cx - radius, cy - radius, cx + radius, cy + radius], fill=CREAM)
    return image


def circle_mask(size: int) -> Image.Image:
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).ellipse([0, 0, size - 1, size - 1], fill=255)
    return mask


def save(image: Image.Image, folder: str, name: str) -> None:
    path = ROOT / folder
    path.mkdir(parents=True, exist_ok=True)
    image.save(path / name)


def main() -> None:
    for folder, size in LAUNCHER.items():
        icon = mark(size, 0.18, True)
        save(icon, folder, "ic_launcher.png")
        round_icon = icon.copy()
        round_icon.putalpha(circle_mask(size))
        save(round_icon, folder, "ic_launcher_round.png")
    for folder, size in FOREGROUND.items():
        save(mark(size, 0.28, False), folder, "ic_launcher_foreground.png")
    for folder, (width, height) in SPLASH.items():
        image = Image.new("RGBA", (width, height), BG)
        glyph = mark(int(min(width, height) * 0.28), 0.12, False)
        image.alpha_composite(glyph, ((width - glyph.width) // 2, (height - glyph.height) // 2))
        save(image.convert("RGB"), folder, "splash.png")


if __name__ == "__main__":
    main()
