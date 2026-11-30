"""Render the site's typographic social card. Requires Pillow and the listed fonts."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
FONT_DIR = Path('/System/Library/Fonts/Supplemental')
def font(name, size):
    return ImageFont.truetype(str(FONT_DIR / name), size)

paper, ink, blue = '#f8f9fc', '#17263b', '#264de2'
card = Image.new('RGB', (1200, 630), paper)
draw = ImageDraw.Draw(card)
draw.rounded_rectangle((56, 46, 117, 110), radius=8, fill='white', outline=ink, width=2)
draw.text((64, 40), 'st.', fill=blue, font=font('Georgia Bold.ttf', 42))
draw.text((137, 56), 'Siddhant Tiwary', fill=ink, font=font('Arial Bold.ttf', 28))
draw.text((138, 88), 'SOFTWARE ENGINEER · BENGALURU', fill='#576374', font=font('Arial.ttf', 15))
draw.line((56, 144, 1144, 144), fill='#d8dde7', width=2)
draw.text((56, 188), 'Full-time engineer.', fill=ink, font=font('Georgia.ttf', 86))
draw.text((53, 292), 'Always tinkering.', fill=blue, font=font('Georgia Italic.ttf', 86))
draw.text((60, 439), 'Writing. Side projects. Ideas worth trying.', fill='#576374', font=font('Arial.ttf', 28))
draw.line((56, 523, 1144, 523), fill='#d8dde7', width=2)
draw.text((59, 551), 'siddhanttiwary.xyz', fill=ink, font=font('Arial.ttf', 24))
for end in [(1128, 549), (1128, 593), (1106, 571), (1150, 571), (1112, 555), (1144, 587), (1112, 587), (1144, 555)]:
    draw.line((1128, 571, *end), fill=blue, width=2)
card.save(ROOT / 'public/assets/og-image.png', optimize=True)
print(ROOT / 'public/assets/og-image.png')
