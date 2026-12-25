"""Erzeugt die PWA-Icons aus dem gemeinsamen Motiv (Petrol, Sonne, Wellen).

Benötigt Pillow:  python3 -m pip install pillow
Aufruf:          python3 tools/generate-icons.py
"""
import math
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "web" / "icons"
OUT.mkdir(parents=True, exist_ok=True)

PETROL = (14, 107, 116, 255)
CREAM = (250, 247, 242, 255)


def wavy_line(draw, x1, x2, y, amplitude, wavelength, width):
    points = []
    x = x1
    while x <= x2:
        points.append((x, y + amplitude * math.sin(2 * math.pi * (x - x1) / wavelength)))
        x += 4
    points.append((x2, y + amplitude * math.sin(2 * math.pi * (x2 - x1) / wavelength)))
    draw.line([(int(round(x)), int(round(y))) for x, y in points], fill=CREAM, width=int(round(width)), joint="curve")


def draw_icon(size, maskable):
    image = Image.new("RGBA", (size, size), PETROL)
    draw = ImageDraw.Draw(image)
    scale = size / 512

    if maskable:
        # Sichere Zone: Inhalt im zentrierten 80-%-Kreis.
        sun_cx, sun_cy, sun_r = 256, 196, 76
        wave_x1, wave_x2 = 142, 370
        waves = (312, 354, 396)
    else:
        sun_cx, sun_cy, sun_r = 332, 192, 96
        wave_x1, wave_x2 = 78, 434
        waves = (326, 374, 422)

    draw.ellipse(
        (
            (sun_cx - sun_r) * scale,
            (sun_cy - sun_r) * scale,
            (sun_cx + sun_r) * scale,
            (sun_cy + sun_r) * scale,
        ),
        fill=CREAM,
    )

    for index, y in enumerate(waves):
        wavy_line(
            draw,
            wave_x1 * scale,
            wave_x2 * scale,
            (y + index * 4) * scale,
            amplitude=10 * scale,
            wavelength=95 * scale,
            width=20 * scale,
        )

    return image


def save(image, name):
    image.save(OUT / name, "PNG", optimize=True)


save(draw_icon(512, maskable=False), "icon-512.png")
save(draw_icon(512, maskable=True).resize((512, 512), Image.LANCZOS), "icon-maskable-512.png")
save(draw_icon(512, maskable=False).resize((192, 192), Image.LANCZOS), "icon-192.png")
save(draw_icon(512, maskable=True).resize((192, 192), Image.LANCZOS), "icon-maskable-192.png")
save(draw_icon(512, maskable=False).resize((180, 180), Image.LANCZOS), "apple-touch-icon.png")