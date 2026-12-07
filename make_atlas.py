import hashlib, json, os, re, sys
from PIL import Image

CELL = 80
PAD = 4
COLS = 24
ROWS = 24

repo = sys.argv[1] if len(sys.argv) > 1 else "."
data_js = os.path.join(repo, "data.js")
img_dir = os.path.join(repo, "assets", "images", "items")
out_dir = os.path.join(repo, "assets", "atlas")
os.makedirs(out_dir, exist_ok=True)

src = open(data_js, encoding="utf-8").read()
items = json.loads(src[src.index("["):src.rindex("]") + 1])

order, seen = [], {}
for it in items:
    img = str(it.get("img", "")).strip()
    model = it.get("model")
    if not img or model is None:
        continue
    path = os.path.join(img_dir, img + ".png")
    if not os.path.exists(path):
        print("нет картинки:", img, it.get("name"))
        continue
    if img not in seen:
        seen[img] = len(order)
        order.append(img)

def thumb(path):
    im = Image.open(path).convert("RGBA")
    bbox = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    if bbox:
        im = im.crop(bbox)
    inner = CELL - PAD * 2
    w, h = im.size
    k = inner / max(w, h)
    im = im.resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS)
    cell = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
    cell.alpha_composite(im, ((CELL - im.size[0]) // 2, (CELL - im.size[1]) // 2))
    return cell

per_page = COLS * ROWS
pages, digest = [], hashlib.sha1()
for p in range(0, len(order), per_page):
    chunk = order[p:p + per_page]
    rows = (len(chunk) + COLS - 1) // COLS
    sheet = Image.new("RGBA", (COLS * CELL, rows * CELL), (0, 0, 0, 0))
    for i, img in enumerate(chunk):
        sheet.alpha_composite(thumb(os.path.join(img_dir, img + ".png")), ((i % COLS) * CELL, (i // COLS) * CELL))
    name = "atlas_%d.png" % len(pages)
    sheet.save(os.path.join(out_dir, name), optimize=True)
    raw = open(os.path.join(out_dir, name), "rb").read()
    digest.update(raw)
    pages.append({"file": name, "w": sheet.size[0], "h": sheet.size[1], "sha": hashlib.sha1(raw).hexdigest()[:12]})

models = {}
for it in items:
    img = str(it.get("img", "")).strip()
    if img in seen and str(it["model"]) not in models:
        i = seen[img]
        page, k = divmod(i, per_page)
        models[str(it["model"])] = [page, k % COLS, k // COLS]

meta = {"v": digest.hexdigest()[:12], "cell": CELL, "pages": pages, "items": models}
json.dump(meta, open(os.path.join(out_dir, "atlas.json"), "w", encoding="utf-8"), separators=(",", ":"))
print("иконок:", len(order), "моделей:", len(models), "страниц:", len(pages), "версия:", meta["v"])
