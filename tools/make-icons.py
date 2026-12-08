# Erzeugt die App-Symbole in icons/ (Fuchs mit Kochmütze).
# Start im Projektordner mit Python 3 und Pillow:
#   python tools/make-icons.py
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "icons"
OUT.mkdir(exist_ok=True)

S = 1024  # groß zeichnen, dann verkleinern (glatte Kanten)

BG = (58, 163, 143)        # Türkisgrün
ORANGE = (240, 122, 26)
DARK_ORANGE = (196, 88, 12)
WHITE = (255, 250, 243)
DARK = (44, 42, 51)
HAT_LINE = (222, 214, 204)


def mirror(points):
    return [(S - x, y) for x, y in points]


def draw():
    img = Image.new("RGB", (S, S), BG)
    d = ImageDraw.Draw(img)

    # Ohren (außen orange, innen dunkel)
    ear = [(250, 520), (290, 250), (470, 470)]
    ear_in = [(295, 470), (315, 330), (420, 460)]
    for pts, col in ((ear, ORANGE), (ear_in, DARK_ORANGE)):
        d.polygon(pts, fill=col)
        d.polygon(mirror(pts), fill=col)

    # Kopf: breite Wangen, spitzes Kinn
    head = [(220, 470), (804, 470), (840, 610), (512, 900), (184, 610)]
    d.polygon(head, fill=ORANGE)
    # helle Schnauze unten
    d.polygon([(250, 640), (512, 700), (774, 640), (512, 900)], fill=WHITE)
    # Augen
    for cx in (395, 629):
        d.ellipse([cx - 34, 585 - 40, cx + 34, 585 + 40], fill=DARK)
        d.ellipse([cx - 10, 560 - 12, cx + 14, 560 + 12], fill=WHITE)
    # Nase
    d.ellipse([512 - 44, 860 - 34, 512 + 44, 860 + 34], fill=DARK)

    # Kochmütze zwischen den Ohren
    d.rectangle([360, 290, 664, 370], fill=WHITE)
    d.rounded_rectangle([392, 360, 632, 478], radius=18, fill=WHITE, outline=HAT_LINE, width=6)
    for cx, cy, r in ((420, 300, 82), (604, 300, 82), (512, 250, 100)):
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=WHITE)
    d.line([(400, 420), (624, 420)], fill=HAT_LINE, width=6)
    return img


img = draw()
for name, size in (("icon-512.png", 512), ("icon-192.png", 192), ("apple-touch-icon.png", 180)):
    img.resize((size, size), Image.LANCZOS).save(OUT / name, optimize=True)
print("Symbole erzeugt in", OUT)
