"""Packs the pictures and fonts from ../pharmacy-reels into assets.js. Run: python3 build-assets.py"""
import base64, io
from PIL import Image
R = "../pharmacy-reels/"
NAMES = {"box": "box", "syrup": "syrup", "capsule": "capsule", "lens": "lens", "blue tablet": "pill2", "orange tablet": "pill3", "blue capsule": "pill5",
         "virus": "virus", "eye": "eye", "clipboard": "clipboard", "syringe": "syringe", "bandage": "bandage", "grapefruit": "grapefruit", "vitamin jar": "jar",
         "blister pack": "blister", "pill organiser": "pillbox", "alarm clock": "clock", "shower": "shower", "cabinet": "cabinet", "piggy bank": "piggy",
         "toilet": "toilet", "pharmacy bag": "bag", "pill bottles": "bottles", "injector pen": "pen", "weekly blister card": "blistercard", "single dose": "dose", "calendar": "calendar", "delivery van": "van", "house": "house", "speech bubbles": "bubbles", "logo-mark": "logo-mark", "logo-wordmark": "logo-wordmark"}
def pic(f):
    im = Image.open(f"{R}art/{f}.png").convert("RGBA"); im.thumbnail((700, 300) if f.startswith("logo") else (720, 720), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, "WEBP", quality=86, method=6); return base64.b64encode(b.getvalue()).decode()
font = lambda f: base64.b64encode(open(f"{R}fonts/{f}.woff2", "rb").read()).decode()
out = "// Pictures and fonts as data, so the page can draw and export them without any other file. Made by build-assets.py.\nconst ART = {\n"
out += "".join(f'  {n!r}: "data:image/webp;base64,{pic(f)}",\n' for n, f in NAMES.items())
out += f'}};\nconst FONTS = {{\n  Bricolage: "data:font/woff2;base64,{font("bricolage")}",\n  Gochi: "data:font/woff2;base64,{font("gochi")}",\n}};\n'
open("assets.js", "w").write(out); print(len(out))
