"""ムニスケ温湿度計のアイコンを生成するスクリプト (python3 tools/make_ondo_icons.py)
images/munisuke.png(羊の服のムニスケ)を水色の背景に乗せ、ondo/icons/ に保存します。Pillow が必要です。
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

S = 1024
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "ondo" / "icons"
CHAR = ROOT / "images" / "munisuke.png"


def background():
    top, bottom = (140, 215, 255), (40, 120, 200)
    grad = Image.new("RGB", (1, S))
    for y in range(S):
        t = y / (S - 1)
        grad.putpixel((0, y), tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)))
    img = grad.resize((S, S)).convert("RGBA")
    glow = Image.new("L", (S, S), 0)
    ImageDraw.Draw(glow).ellipse([S * 0.12, S * 0.1, S * 0.88, S * 0.86], fill=110)
    glow = glow.filter(ImageFilter.GaussianBlur(S * 0.08))
    img = Image.composite(Image.new("RGBA", (S, S), (225, 245, 255, 255)), img, glow)
    # 水玉
    d = ImageDraw.Draw(img)
    for x, y, r in [(0.13, 0.16, 0.035), (0.86, 0.22, 0.025), (0.9, 0.78, 0.03), (0.1, 0.8, 0.022)]:
        d.ellipse([S * (x - r), S * (y - r), S * (x + r), S * (y + r)], fill=(255, 255, 255, 150))
    return img


def draw_icon(fill=0.84):
    img = background()
    ch = Image.open(CHAR).convert("RGBA")
    size = int(S * fill)
    ch = ch.resize((size, int(size * ch.height / ch.width)), Image.LANCZOS)
    x = (S - ch.width) // 2
    y = (S - ch.height) // 2 + int(S * 0.02)
    shadow = Image.new("RGBA", img.size, (0, 0, 0, 0))
    a = ch.getchannel("A").point(lambda v: v * 0.35)
    shadow.paste(Image.new("RGBA", ch.size, (10, 50, 110, 255)), (x, y + int(S * 0.015)), a)
    img.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(S * 0.012)))
    img.alpha_composite(ch, (x, y))
    return img.convert("RGB")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    full = draw_icon()
    for name, size in [("apple-touch-icon.png", 180), ("icon-192.png", 192),
                       ("icon-512.png", 512), ("favicon-32.png", 32)]:
        full.resize((size, size), Image.LANCZOS).save(OUT / name, optimize=True)
    draw_icon(fill=0.64).resize((512, 512), Image.LANCZOS).save(OUT / "icon-maskable-512.png", optimize=True)


if __name__ == "__main__":
    main()
