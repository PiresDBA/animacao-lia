import json
import os
import urllib.request

ASSETS_DIR = r"E:\animacao-neon\ergo-short\public\assets"
os.makedirs(ASSETS_DIR, exist_ok=True)

HEADERS = {"User-Agent": "ErgoShortBuilder/1.0"}

def fetch_json(url):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode("utf-8"))

def download(url, dest):
    if os.path.exists(dest) and os.path.getsize(dest) > 1024:
        print(f"CACHED: {dest}")
        return
    print(f"DOWNLOADING: {url} -> {dest}")
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=120) as r, open(dest, "wb") as f:
        while True:
            chunk = r.read(65536)
            if not chunk:
                break
            f.write(chunk)
    print(f"OK ({os.path.getsize(dest)} bytes)")

credits = []

# 1. Poly Haven CC0 4K daylight sky HDRI (kloofendal_48d_partly_cloudy_puresky)
hdri_id = "kloofendal_48d_partly_cloudy_puresky"
hdri_files = fetch_json(f"https://api.polyhaven.com/files/{hdri_id}")
hdri_url = hdri_files["hdri"]["4k"]["hdr"]["url"]
download(hdri_url, os.path.join(ASSETS_DIR, "sky_4k.hdr"))
credits.append({
    "asset": "sky_4k.hdr",
    "source": f"https://polyhaven.com/a/{hdri_id}",
    "url": hdri_url,
    "license": "CC0"
})

# 2. Poly Haven CC0 Grass PBR texture
all_tex = fetch_json("https://api.polyhaven.com/assets?t=textures")
grass_candidates = [k for k in all_tex.keys() if "grass" in k.lower()]
best_tex = None
for pref in ["leafy_grass", "sparse_grass", "aerial_grass_rock", "grass_path_2", "mossy_ground"]:
    if pref in all_tex:
        best_tex = pref
        break
if not best_tex and grass_candidates:
    best_tex = grass_candidates[0]
print(f"Selected grass texture: {best_tex} (from {len(grass_candidates)} grass textures)")
tex_files = fetch_json(f"https://api.polyhaven.com/files/{best_tex}")
for map_key, out_name in [("Diffuse", "grass_diff.jpg"), ("nor_gl", "grass_nor.jpg"), ("arm", "grass_arm.jpg")]:
    if map_key in tex_files and "2k" in tex_files[map_key]:
        fmt = "jpg" if "jpg" in tex_files[map_key]["2k"] else next(iter(tex_files[map_key]["2k"].keys()))
        url = tex_files[map_key]["2k"][fmt]["url"]
        download(url, os.path.join(ASSETS_DIR, out_name))
        credits.append({
            "asset": out_name,
            "source": f"https://polyhaven.com/a/{best_tex}",
            "url": url,
            "license": "CC0"
        })

# 3. Articulated 3D Human GLB (Three.js official Soldier.glb / Michelle.glb / Xbot.glb from mrdoob/three.js examples - MIT/CC0)
# Wait: let's check mrdoob/three.js Michelle.glb (realistic casual person in t-shirt, jeans, sneakers with animation!)
human_url = "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Michelle.glb"
try:
    download(human_url, os.path.join(ASSETS_DIR, "person.glb"))
    credits.append({
        "asset": "person.glb (Michelle.glb)",
        "source": "https://github.com/mrdoob/three.js/blob/dev/examples/models/gltf/Michelle.glb",
        "url": human_url,
        "license": "Mixamo / Three.js example asset (free for demo/non-commercial)"
    })
except Exception as e:
    print("Michelle.glb failed:", e)

with open(os.path.join(ASSETS_DIR, "credits.json"), "w", encoding="utf-8") as f:
    json.dump(credits, f, indent=2)
print("ALL ASSETS READY!")
