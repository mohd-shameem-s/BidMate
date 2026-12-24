"""Create PWA icons from the actual Last Raise gavel favicon (Pillow, one time only)."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageOps

STATIC = Path(__file__).resolve().parent.parent / "static"
SOURCE = STATIC / "favicon.png"
VIOLET = "#694be4"

# Verify the source is the correct gavel logo before running.
with Image.open(SOURCE) as source:
    logo = source.convert("RGBA")

def square_logo(size):
    canvas = Image.new("RGBA", (size, size), VIOLET)
    image = ImageOps.contain(logo, (size, size), Image.Resampling.LANCZOS)
    canvas.alpha_composite(image, ((size-image.width)//2, (size-image.height)//2))
    return canvas

def rounded_icon(size, destination):
    # Render a larger mask for smooth, anti-aliased transparent corners.
    scale = 4
    big = size * scale
    mask = Image.new("L", (big, big))
    ImageDraw.Draw(mask).rounded_rectangle(
        (0, 0, big-1, big-1), radius=round(big*.22), fill=255
    )
    icon = square_logo(size)
    icon.putalpha(mask.resize((size,size), Image.Resampling.LANCZOS))
    icon.save(STATIC / destination, optimize=True)

rounded_icon(192, "bidmate-gavel-192.png")
rounded_icon(512, "bidmate-gavel-512.png")

# Adaptive launchers can choose their own masks; leave a safe padded center.
maskable = Image.new("RGBA", (512,512), VIOLET)
center = square_logo(346)
maskable.alpha_composite(center, ((512-346)//2, (512-346)//2))
maskable.convert("RGB").save(STATIC / "bidmate-maskable-512.png", optimize=True)

# iOS supplies the home-screen corner mask itself.
square_logo(180).convert("RGB").save(STATIC / "bidmate-apple-180.png", optimize=True)
print("Created all four Last Raise PWA icons from", SOURCE)
