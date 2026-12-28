"""Builds every post in posts.json from the glp1-redesign template.

Run from this folder: python3 build.py
Writes <slug>/story.html, square.html, their -animated versions, and captions.md.
"""
import json, os

LOCS = [("3405 South Millway", "Mississauga, ON L5L 3R1", "(905) 820-2002"),
        ("3024 Hurontario St", "Mississauga, ON L5B 4M4", "(905) 848-9955"),
        ("160 Dundas St E", "Mississauga, ON L5A 1W4", "(905) 279-5151")]
T = "../../glp1-redesign/"
FIELD = ('<svg class="field" aria-hidden="true"><defs><pattern id="x" width="44" height="44" '
         'patternUnits="userSpaceOnUse" x="18"><rect x="12" y="19.4" width="20" height="5.2" rx="2.6"/>'
         '<rect x="19.4" y="12" width="5.2" height="20" rx="2.6"/></pattern></defs>'
         '<rect width="100%" height="100%" fill="url(#x)"/></svg>')


def page(p, fmt, animated):
    css = "motion.css" if animated else "styles.css"
    lines = "".join(f'<span class="line">{l}</span>' for l in p["head"])
    locs = "".join(f'\n        <li><address class="loc"><p class="loc__street">{a}</p>'
                   f'<p class="loc__city">{b}</p><p class="loc__phone">{c}</p></address></li>'
                   for a, b, c in LOCS)
    title = " ".join(p["head"])
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=1080">
<title>{title} Total Health Pharmacy</title>
<meta name="description" content="Total Health Pharmacy post: {title}">
<link rel="stylesheet" href="{T}{css}">
<link rel="stylesheet" href="../series.css">
</head>
<body>
<main class="post post--{fmt}">
  <header class="brand">
    <img src="{T}logo-mark.png" alt="">
    <img src="{T}logo-wordmark.png" alt="Total Health Pharmacy">
  </header>
  <div class="sheet">
    <svg class="watermark" viewBox="0 0 100 100" aria-hidden="true"><rect x="0" y="33" width="100" height="34" rx="17"/><rect x="33" y="0" width="34" height="100" rx="17"/></svg>
    <h1 class="head">{lines}</h1>
    <section class="card fact">
      <p class="label">Did you know?</p>
      <p class="fact__text">{p["fact"]}</p>
    </section>
    <section class="card tip">
      <p class="label">Tip</p>
      <p class="tip__text">{p["tip"]}</p>
      <p class="tip__punch">{p["punch"]}</p>
    </section>
    <ul class="locs">{locs}
    </ul>
    <p class="cta">Questions? Ask your Total Health pharmacist.</p>
    {FIELD}
  </div>
</main>
</body>
</html>
'''


posts = json.load(open("posts.json"))
for p in posts:
    os.makedirs(p["slug"], exist_ok=True)
    for fmt in ("story", "square"):
        for anim in (False, True):
            name = f'{p["slug"]}/{fmt}{"-animated" if anim else ""}.html'
            open(name, "w").write(page(p, fmt, anim))
caps = ["# Pharmacy questions: post captions", "",
        "One caption per post, ready to paste. Each post folder has a Stories picture and video (9:16) "
        "and a feed picture and video (4:5).", ""]
for p in posts:
    caps += [f'## {p["slug"][:2]}. {" ".join(p["head"])}', "", f'Files: `{p["slug"]}/`', "", p["caption"], "",
             "#TotalHealthPharmacy #Mississauga #AskYourPharmacist #PharmacyTips", ""]
open("captions.md", "w").write("\n".join(caps))
print("built")
