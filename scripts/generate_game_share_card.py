"""Render a 1200x630 game card from the pinned physics engine.

Run: uv run --with cairosvg python scripts/generate_game_share_card.py
Requires Cairo and local Georgia/Arial fonts. No browser or screenshot is used.
On Apple Silicon Homebrew, set DYLD_FALLBACK_LIBRARY_PATH=/opt/homebrew/lib.
"""
import json
from pathlib import Path
import subprocess

import cairosvg

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "public/assets"
scene = json.loads(subprocess.check_output([
    "node", "--input-type=module", "-e", """
import { createRound, rotateBumper, launch, tick, bumperEnds } from './external/bing-bong/src/game/engine.mjs';
const round = createRound('share-23', 'easy');
rotateBumper(round, round.challenge.solution.angle);
launch(round);
while (round.phase === 'flying') tick(round);
if (round.phase !== 'won') throw new Error('The share-card puzzle no longer solves. Review its illustration.');
console.log(JSON.stringify({launcher: round.challenge.launcher, target: round.target,
  paddle: round.bumper, ends: bumperEnds(round.bumper), trace: round.trace}));
""",
], cwd=ROOT, text=True))

def point(p):
    return f"{p['x']:.3f},{p['y']:.3f}"

trace = " ".join(point(p) for p in scene["trace"])
launcher, target, paddle, ends = (scene[k] for k in ("launcher", "target", "paddle", "ends"))
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <title>bing bong — a browser physics puzzle</title>
  <desc>A solved Easy puzzle, generated from the game's physics engine: a ball reflects off the paddle into the target.</desc>
  <defs>
    <pattern id="dots" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1.5" fill="#d8dde7"/></pattern>
  </defs>
  <rect width="1200" height="630" fill="#f8f9fc"/>
  <g font-family="Satoshi, Arial, sans-serif">
    <text x="64" y="123" font-size="22" fill="#576374">A browser physics puzzle</text>
    <text x="60" y="220" font-family="Georgia, serif" font-size="84" fill="#17263b">bing<tspan font-style="italic" fill="#264de2"> bong</tspan></text>
    <text x="64" y="291" font-size="28" fill="#17263b">Angles, equations,</text>
    <text x="64" y="332" font-size="28" fill="#17263b">and a moving target.</text>
    <text x="64" y="411" font-size="21" fill="#576374">Siddhant Tiwary</text>
    <rect x="520" y="95" width="616" height="433" rx="24" fill="#ffffff" stroke="#d8dde7" stroke-width="2"/>
    <g transform="translate(548 140) scale(.7)">
      <rect width="800" height="480" rx="16" fill="url(#dots)"/>
      <polyline points="{trace}" fill="none" stroke="#264de2" stroke-width="4" stroke-dasharray="6 9" stroke-linecap="round" stroke-linejoin="round"/>
      <g transform="translate({target['x']:.3f} {target['y']:.3f})">
        <circle r="38" fill="#d7ede0"/>
        <circle r="26" fill="#d7ede0" stroke="#487b59" stroke-width="3"/>
        <circle r="7" fill="#487b59"/>
      </g>
      <g transform="translate({launcher['x']:.3f} {launcher['y']:.3f})">
        <circle r="23" fill="#e7edff" stroke="#7185b6" stroke-width="2"/>
        <circle r="12" fill="#17263b"/>
      </g>
      <circle cx="{paddle['x']}" cy="{paddle['y']}" r="88" fill="none" stroke="#7185b6" stroke-width="1.5" stroke-dasharray="4 8"/>
      <line x1="{ends['a']['x']:.3f}" y1="{ends['a']['y']:.3f}" x2="{ends['b']['x']:.3f}" y2="{ends['b']['y']:.3f}" stroke="#264de2" stroke-width="14" stroke-linecap="round"/>
      <circle cx="{paddle['x']}" cy="{paddle['y']}" r="5" fill="#ffffff"/>
    </g>
    <text x="548" y="500" font-size="16" fill="#576374">One solved Easy puzzle</text>
    <path d="M64 551H1136" stroke="#d8dde7" stroke-width="2"/>
    <text x="64" y="592" font-size="22" fill="#17263b">siddhanttiwary.xyz/bing-bong</text>
  </g>
</svg>'''

ASSETS.mkdir(parents=True, exist_ok=True)
(ASSETS / "bing-bong-share.svg").write_text(svg)
cairosvg.svg2png(bytestring=svg.encode(), write_to=str(ASSETS / "bing-bong-share.png"))
print(ASSETS / "bing-bong-share.png")
