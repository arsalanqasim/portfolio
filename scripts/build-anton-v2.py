"""Anton v2 Remaster Pipeline (Blender 5.2 LTS).

Builds a remastered, anatomically accurate, PBR-calibrated Anton from the
preserved original blend (`assets/anton/original/original-prepared.blend`).

Strict ownership:
- Reads ONLY from `assets/anton/original/*` (never modifies original files).
- Writes working files, enhanced 2K textures, renders, and manifest into
  `assets/anton/v2/*`.
- Writes uncompressed GLB to `assets/anton/v2/anton-editorial-uncompressed.glb`
  and hero transparent portrait PNG to `public/anton/anton-editorial.png`.
- Verifies SHA-256 hashes of all protected original files before and after.
"""

import bpy
import os
import sys
import math
import json
import hashlib
import tempfile
import numpy as np
from mathutils import Vector, Matrix, Quaternion, Euler

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ORIG_BASE = os.path.join(ROOT, 'assets', 'anton', 'original')
V2_BASE = os.path.join(ROOT, 'assets', 'anton', 'v2')
TEX_DIR = os.path.join(V2_BASE, 'textures')
RENDER_DIR = os.path.join(V2_BASE, 'renders')
TEMP_DIR = os.path.join(V2_BASE, 'export-temp')
PUBLIC_DIR = os.path.join(ROOT, 'public', 'anton')

for d in (V2_BASE, TEX_DIR, RENDER_DIR, TEMP_DIR, PUBLIC_DIR):
    os.makedirs(d, exist_ok=True)

tempfile.tempdir = TEMP_DIR

# ---------------------------------------------------------------------------
# 0. Verify Protected Original SHA-256 Hashes (BEFORE)
# ---------------------------------------------------------------------------
protected_files = [
    os.path.join(PUBLIC_DIR, 'anton-original.glb'),
    os.path.join(PUBLIC_DIR, 'anton-original.png'),
]
orig_source_dir = os.path.join(ORIG_BASE, 'source')
for fname in sorted(os.listdir(orig_source_dir)):
    fpath = os.path.join(orig_source_dir, fname)
    if os.path.isfile(fpath):
        protected_files.append(fpath)

def hash_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(65536), b''):
            h.update(chunk)
    return h.hexdigest()

protected_hashes_before = {p: hash_file(p) for p in protected_files}
print("[v2] Verified protected files before build:", len(protected_hashes_before))

# ---------------------------------------------------------------------------
# 1. Open Original Prepared Blend
# ---------------------------------------------------------------------------
bpy.ops.wm.open_mainfile(filepath=os.path.join(ORIG_BASE, 'original-prepared.blend'))
scene = bpy.context.scene
rig = bpy.data.objects['Rango_Rig']
body = bpy.data.objects['Rango_Sheriff_HD']
components = json.load(open(os.path.join(ORIG_BASE, 'reports', 'components.json'), encoding='utf8'))
bpy.context.view_layer.update()

# ---------------------------------------------------------------------------
# 2. Remaster 2K PBR Textures (Albedo, ORM, Normal) via Polygon UV Masks
# ---------------------------------------------------------------------------
def build_uv_category_masks(mesh_obj, size=2048):
    """Rasterize per-material-category binary masks directly from mesh UVs."""
    mesh = mesh_obj.data
    uv_data = mesh.uv_layers.active.data

    # Build connected components of body mesh
    adj = {v.index: set() for v in mesh.vertices}
    for e in mesh.edges:
        a, b = e.vertices
        adj[a].add(b)
        adj[b].add(a)
    seen = set()
    v_comp = {}
    comp_verts = []
    for v in mesh.vertices:
        if v.index in seen:
            continue
        st = [v.index]
        c = []
        while st:
            cur = st.pop()
            if cur in seen:
                continue
            seen.add(cur)
            c.append(cur)
            st.extend(adj[cur] - seen)
        cid = len(comp_verts)
        comp_verts.append(c)
        for vi in c:
            v_comp[vi] = cid

    # Classify each polygon by its 3D bounds, component, and UV coordinates
    cats = [
        'skin', 'iris', 'vest', 'leather', 'denim',
        'shirt', 'bandana', 'hat', 'metal_silver', 'metal_brass', 'mouth'
    ]
    cat_to_id = {c: i + 1 for i, c in enumerate(cats)}
    label_map = np.zeros((size, size), dtype=np.uint8)

    def classify_poly(poly):
        verts = [mesh.vertices[vi].co for vi in poly.vertices]
        uvs = [uv_data[li].uv for li in poly.loop_indices]
        cu = sum(u.x for u in uvs) / len(uvs)
        cv = sum(u.y for u in uvs) / len(uvs)
        cx = sum(v.x for v in verts) / len(verts)
        cy = sum(v.y for v in verts) / len(verts)
        cz = sum(v.z for v in verts) / len(verts)
        cid = v_comp[poly.vertices[0]]
        c_size = len(comp_verts[cid])

        # Eye irises (tiny 13-vert disks at UV left edge)
        if c_size == 13 and cz > 1.18:
            return 'iris'
        if cu < 0.07 and 0.60 <= cv <= 0.68:
            return 'iris'

        # Mouth interior / teeth / tongue (bottom strip or UV=0)
        if cv < 0.042 or (cu > 0.82 and cv < 0.12):
            return 'mouth'
        if cu < 0.002 and cv < 0.002:
            return 'mouth'

        # Hat (brim, crown, hatband)
        if cz > 1.29 or (cz > 1.13 and 0.32 <= cu <= 0.57 and 0.15 <= cv <= 0.40):
            if cu > 0.96:
                return 'leather'  # hatband
            return 'hat'
        if 0.70 <= cu <= 0.89 and 0.37 <= cv <= 0.67 and cz > 1.20:
            return 'hat'

        # Eye turrets & head/neck/tail/hands skin
        if cz > 1.03 and not (0.32 <= cu <= 0.57 and 0.15 <= cv <= 0.40) and not (0.70 <= cu <= 0.89 and 0.37 <= cv <= 0.67):
            # Inside mouth/socket pink patches
            if 0.19 <= cu <= 0.27 and 0.76 <= cv <= 0.85:
                return 'mouth'
            if 0.39 <= cu <= 0.47 and 0.77 <= cv <= 0.86:
                return 'mouth'
            return 'skin'

        # Bandana (ONLY the actual bandana UV islands, NOT the shirt collar!)
        if 0.90 <= cz <= 1.05 and (
            (0.535 <= cu <= 0.670 and 0.470 <= cv <= 0.625) or
            (0.265 <= cu <= 0.338 and 0.578 <= cv <= 0.635) or
            (0.505 <= cu <= 0.556 and 0.572 <= cv <= 0.610) or
            (0.402 <= cu <= 0.460 and 0.785 <= cv <= 0.852)
        ):
            return 'bandana'

        # Hands skin
        if 0.75 <= cu <= 0.96 and 0.17 <= cv <= 0.37:
            return 'skin'

        # Tail skin (top strip)
        if 0.005 <= cu <= 0.53 and 0.87 <= cv <= 1.00 and cy > 0.01 and cz < 0.55:
            return 'skin'

        # Spurs (metal_silver)
        if cz < 0.08 and 0.005 <= cu <= 0.14 and 0.34 <= cv <= 0.49:
            return 'metal_silver'

        # Denim jeans (checked BEFORE boots so bottom jeans hem stays denim!)
        if cz < 0.52 and 0.01 <= cu <= 0.35 and 0.16 <= cv <= 0.39:
            return 'denim'

        # Boots (leather uppers + soles)
        if cz < 0.07:
            return 'leather'

        # Cartridges / bullets (brass)
        if 0.44 <= cz <= 0.62 and 0.57 <= cu <= 0.73 and 0.19 <= cv <= 0.31:
            return 'metal_brass'
        if 0.44 <= cz <= 0.62 and 0.53 <= cu <= 0.67 and 0.39 <= cv <= 0.48:
            return 'metal_brass'

        # Belt buckle (metal_brass)
        if 0.44 <= cz <= 0.62 and cu >= 0.91 and cv >= 0.87:
            return 'metal_brass'

        # Holster & gunbelt leather
        if 0.28 <= cz <= 0.63 and (cu >= 0.74 or (0.15 <= cu <= 0.35 and 0.34 <= cv <= 0.45)):
            return 'leather'
        if 0.44 <= cz <= 0.62 and cv >= 0.68:
            return 'leather'

        # Leather vest (center UV island)
        if 0.22 <= cu <= 0.55 and 0.39 <= cv <= 0.61 and 0.55 <= cz <= 1.00:
            return 'vest'

        # Shirt sleeves (bottom-left strip)
        if 0.00 <= cu <= 0.42 and 0.04 <= cv <= 0.17:
            return 'shirt'

        # Shirt torso / collar
        if 0.46 <= cu <= 0.91 and 0.30 <= cv <= 0.71 and 0.54 <= cz <= 1.02:
            return 'shirt'

        # Fallback by UV region
        if cv > 0.40 and cu < 0.68:
            return 'skin'
        return 'leather'

    # Rasterize every triangle into label_map
    for poly in mesh.polygons:
        cid_label = cat_to_id[classify_poly(poly)]
        uvs = [uv_data[li].uv for li in poly.loop_indices]
        if len(uvs) < 3:
            continue
        # Fan triangulate polygon
        for k in range(1, len(uvs) - 1):
            p0, p1, p2 = uvs[0], uvs[k], uvs[k + 1]
            x0, y0 = p0.x * (size - 1), p0.y * (size - 1)
            x1, y1 = p1.x * (size - 1), p1.y * (size - 1)
            x2, y2 = p2.x * (size - 1), p2.y * (size - 1)
            xmin = max(0, int(math.floor(min(x0, x1, x2))))
            xmax = min(size - 1, int(math.ceil(max(x0, x1, x2))))
            ymin = max(0, int(math.floor(min(y0, y1, y2))))
            ymax = min(size - 1, int(math.ceil(max(y0, y1, y2))))
            if xmax < xmin or ymax < ymin:
                continue
            xs = np.arange(xmin, xmax + 1, dtype=np.float32) + 0.5
            ys = np.arange(ymin, ymax + 1, dtype=np.float32) + 0.5
            gx, gy = np.meshgrid(xs, ys)
            denom = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
            if abs(denom) < 1e-8:
                continue
            w0 = ((y1 - y2) * (gx - x2) + (x2 - x1) * (gy - y2)) / denom
            w1 = ((y2 - y0) * (gx - x2) + (x0 - x2) * (gy - y2)) / denom
            w2 = 1.0 - w0 - w1
            inside = (w0 >= -0.01) & (w1 >= -0.01) & (w2 >= -0.01)
            patch = label_map[ymin:ymax + 1, xmin:xmax + 1]
            patch[inside] = cid_label

    # Dilate labels by 8 pixels into background gutters so UV mipmaps never bleed
    for _ in range(8):
        empty = (label_map == 0)
        if not np.any(empty):
            break
        shifted = np.zeros_like(label_map)
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            s = np.roll(np.roll(label_map, dy, axis=0), dx, axis=1)
            fill = empty & (shifted == 0) & (s > 0)
            shifted[fill] = s[fill]
        label_map[empty] = shifted[empty]

    return {c: (label_map == i + 1) for i, c in enumerate(cats)}


def box_blur_2d(arr, radius=3):
    """Fast separable box blur using numpy cumulative sum."""
    k = 2 * radius + 1
    pad = np.pad(arr, ((radius, radius), (radius, radius), (0, 0)), mode='edge')
    cs = np.cumsum(pad, axis=0)
    tmp = (cs[k:, :, :] - cs[:-k, :, :]) / k
    # Fix boundary indexing cleanly with prepend 0
    pad_y = np.pad(arr, ((radius, radius), (0, 0), (0, 0)), mode='edge')
    cs_y = np.cumsum(np.pad(pad_y, ((1, 0), (0, 0), (0, 0)), mode='constant'), axis=0)
    blur_y = (cs_y[k:, :, :] - cs_y[:-k, :, :]) / k
    pad_x = np.pad(blur_y, ((0, 0), (radius, radius), (0, 0)), mode='edge')
    cs_x = np.cumsum(np.pad(pad_x, ((0, 0), (1, 0), (0, 0)), mode='constant'), axis=1)
    return (cs_x[:, k:, :] - cs_x[:, :-k, :]) / k


def adjust_hsv_rgb(rgb, sat_mult=1.0, gamma=1.0, tint=(1.0, 1.0, 1.0), gain=1.0, bias=0.0):
    """Adjust saturation, gamma, tint, gain on sRGB [0,1] numpy array (N,3)."""
    c = np.clip(rgb, 0.0, 1.0)
    # Gamma first for rich midtones
    if gamma != 1.0:
        c = np.power(np.clip(c, 1e-5, 1.0), gamma)
    # Saturation around luminance
    lum = (0.2126 * c[:, 0] + 0.7152 * c[:, 1] + 0.0722 * c[:, 2])[:, None]
    c = lum + (c - lum) * sat_mult
    # Color tint + gain + bias
    c = c * np.array(tint, dtype=np.float32)[None, :] * gain + bias
    return np.clip(c, 0.0, 1.0)


def remaster_textures(mesh_obj):
    print("[v2] Building 2K UV masks and remastering PBR textures...")
    albedo_im = bpy.data.images['Rango_Albedo_2K.png']
    normal_im = bpy.data.images['Rango_Normal_2K.png']
    skin_mask_im = bpy.data.images['mask_skin.png']

    W, H = albedo_im.size
    assert W == 2048 and H == 2048, f"Expected 2048x2048, got {W}x{H}"

    # Read pixels as (H, W, 4) float32; Blender image pixels are bottom-up (v=0 at row 0)
    alb = np.empty(W * H * 4, dtype=np.float32)
    albedo_im.pixels.foreach_get(alb)
    alb = alb.reshape((H, W, 4))

    nrm = np.empty(W * H * 4, dtype=np.float32)
    normal_im.pixels.foreach_get(nrm)
    nrm = nrm.reshape((H, W, 4))

    skm = np.empty(W * H * 4, dtype=np.float32)
    skin_mask_im.pixels.foreach_get(skm)
    skm = skm.reshape((H, W, 4))[:, :, 0]

    masks = build_uv_category_masks(mesh_obj, size=W)
    # Refine skin mask using mask_skin.png where available (excluding iris & mouth & bandana)
    uv_skin = masks['skin'] | ((skm > 0.5) & (~masks['iris']) & (~masks['mouth']) & (~masks['bandana']))
    masks['skin'] = uv_skin

    rgb = alb[:, :, :3].copy()
    # Local micro-contrast detail layer (unsharp mask) for crisp scales & leather grain
    blurred = box_blur_2d(rgb, radius=4)
    detail = rgb - blurred

    out_rgb = rgb.copy()
    # Default ORM: R=1.0 (AO), G=0.75 (Roughness), B=0.0 (Metallic)
    orm = np.zeros((H, W, 4), dtype=np.float32)
    orm[:, :, 0] = 1.0
    orm[:, :, 1] = 0.75
    orm[:, :, 2] = 0.0
    orm[:, :, 3] = 1.0

    # Luminance micro-variation for organic roughness modulation
    lum_full = 0.2126 * rgb[:, :, 0] + 0.7152 * rgb[:, :, 1] + 0.0722 * rgb[:, :, 2]
    micro_var = np.clip((lum_full - box_blur_2d(lum_full[:, :, None], radius=6)[:, :, 0]) * 1.5, -0.08, 0.08)

    # 1. SKIN: Rich, vibrant desert chameleon olive-emerald green with crisp scale micro-detail
    m = masks['skin']
    if np.any(m):
        c = rgb[m] + detail[m] * 0.42
        # Remove chalky blue/cyan cast -> cinematic desert chameleon olive-emerald green!
        c = adjust_hsv_rgb(c, sat_mult=1.40, gamma=1.18, tint=(0.95, 1.06, 0.76), gain=0.98)
        # Warm sunlit olive lift on raised scale highlights
        hl = np.clip((c[:, 1] - 0.38) * 1.6, 0.0, 1.0)[:, None]
        c = np.clip(c + hl * np.array([0.06, 0.05, -0.03], dtype=np.float32), 0.0, 1.0)
        out_rgb[m] = c
        # Slight organic satin scale sheen (0.48..0.58)
        orm[:, :, 1][m] = np.clip(0.52 - micro_var[m] * 0.65, 0.42, 0.64)
        orm[:, :, 2][m] = 0.0

    # 2. EYE IRIS: Vivid warm golden-amber iris with crisp radial contrast & glossy wet finish
    m = masks['iris']
    if np.any(m):
        c = rgb[m] + detail[m] * 0.45
        # Keep deep pupil black, boost warm amber-gold iris ring!
        l = (0.2126 * c[:, 0] + 0.7152 * c[:, 1] + 0.0722 * c[:, 2])
        iris_boost = adjust_hsv_rgb(c, sat_mult=1.75, gamma=1.08, tint=(1.22, 0.96, 0.42), gain=1.08)
        # Deepen the pupil center cleanly
        pupil_w = np.clip((0.20 - l) / 0.14, 0.0, 1.0)[:, None]
        out_rgb[m] = np.clip(iris_boost * (1.0 - pupil_w * 0.92), 0.0, 1.0)
        orm[:, :, 1][m] = 0.08
        orm[:, :, 2][m] = 0.0

    # 3. LEATHER VEST: Rich warm saddle-brown weathered leather
    m = masks['vest']
    if np.any(m):
        c = rgb[m] + detail[m] * 0.60
        c = adjust_hsv_rgb(c, sat_mult=1.65, gamma=1.32, tint=(1.18, 0.88, 0.62), gain=0.96)
        out_rgb[m] = c
        orm[:, :, 1][m] = np.clip(0.58 - micro_var[m] * 0.9, 0.46, 0.70)
        orm[:, :, 2][m] = 0.0

    # 4. LEATHER GEAR (Gunbelt, Holster, Boots, Hatband): Deep warm chestnut/saddle brown
    m = masks['leather']
    if np.any(m):
        c = rgb[m] + detail[m] * 0.55
        c = adjust_hsv_rgb(c, sat_mult=1.55, gamma=1.34, tint=(1.15, 0.84, 0.58), gain=0.92)
        out_rgb[m] = c
        orm[:, :, 1][m] = np.clip(0.56 - micro_var[m] * 0.8, 0.44, 0.68)
        orm[:, :, 2][m] = 0.0

    # 5. DENIM JEANS: Deeper dusty indigo-charcoal denim (zero metallic!)
    m = masks['denim']
    if np.any(m):
        c = rgb[m] + detail[m] * 0.45
        c = adjust_hsv_rgb(c, sat_mult=1.30, gamma=1.42, tint=(0.68, 0.78, 1.02), gain=0.88)
        out_rgb[m] = c
        orm[:, :, 1][m] = np.clip(0.84 - micro_var[m] * 0.5, 0.76, 0.92)
        orm[:, :, 2][m] = 0.0

    # 6. WARM CREAM SHIRT (Torso + Sleeves)
    m = masks['shirt']
    if np.any(m):
        c = rgb[m] + detail[m] * 0.30
        c = adjust_hsv_rgb(c, sat_mult=1.18, gamma=0.96, tint=(1.03, 0.99, 0.89), gain=1.02)
        out_rgb[m] = c
        orm[:, :, 1][m] = np.clip(0.86 - micro_var[m] * 0.4, 0.78, 0.93)
        orm[:, :, 2][m] = 0.0

    # 7. TERRACOTTA BANDANA
    m = masks['bandana']
    if np.any(m):
        c = rgb[m] + detail[m] * 0.35
        c = adjust_hsv_rgb(c, sat_mult=1.75, gamma=1.22, tint=(1.18, 0.72, 0.54), gain=0.98)
        out_rgb[m] = c
        orm[:, :, 1][m] = np.clip(0.84 - micro_var[m] * 0.4, 0.76, 0.92)
        orm[:, :, 2][m] = 0.0

    # 8. WEATHERED FELT COWBOY HAT: Richer warm desert felt with stronger brim/crown contrast
    m = masks['hat']
    if np.any(m):
        c = rgb[m] + detail[m] * 0.45
        c = adjust_hsv_rgb(c, sat_mult=1.35, gamma=1.18, tint=(1.04, 0.95, 0.81), gain=0.96)
        out_rgb[m] = c
        orm[:, :, 1][m] = np.clip(0.88 - micro_var[m] * 0.4, 0.80, 0.95)
        orm[:, :, 2][m] = 0.0

    # 9. SPURS (Brushed Aged Steel)
    m = masks['metal_silver']
    if np.any(m):
        c = adjust_hsv_rgb(rgb[m], sat_mult=0.85, gamma=1.05, tint=(0.95, 0.96, 1.00), gain=1.04)
        out_rgb[m] = c
        orm[:, :, 1][m] = 0.30
        orm[:, :, 2][m] = 0.88

    # 10. BUCKLE & CARTRIDGES (Aged Brass / Metal)
    m = masks['metal_brass']
    if np.any(m):
        c = adjust_hsv_rgb(rgb[m], sat_mult=1.35, gamma=1.08, tint=(1.10, 0.94, 0.68), gain=1.02)
        out_rgb[m] = c
        orm[:, :, 1][m] = 0.32
        orm[:, :, 2][m] = 0.84

    # 11. MOUTH INTERIOR
    m = masks['mouth']
    if np.any(m):
        out_rgb[m] = adjust_hsv_rgb(rgb[m], sat_mult=1.15, gamma=1.12, tint=(1.0, 0.92, 0.90))
        orm[:, :, 1][m] = 0.45
        orm[:, :, 2][m] = 0.0

    # Enhance Normal map: crisp scale & leather relief, clean gentle smoothing on cloth striping
    out_nrm = nrm.copy()
    n_xy = out_nrm[:, :, :2] * 2.0 - 1.0
    # Boost scale & leather normal crispness slightly (+15%), tame wavy scan lines on cloth/hat
    skin_leather = masks['skin'] | masks['vest'] | masks['leather']
    cloth_hat = masks['hat'] | masks['bandana'] | masks['shirt']
    n_xy_blur = box_blur_2d(n_xy, radius=2)
    n_xy[skin_leather] = np.clip(n_xy[skin_leather] * 1.12, -0.98, 0.98)
    n_xy[cloth_hat] = n_xy[cloth_hat] * 0.55 + n_xy_blur[cloth_hat] * 0.15
    # Reconstruct unit Z normal
    nz = np.sqrt(np.clip(1.0 - n_xy[:, :, 0] ** 2 - n_xy[:, :, 1] ** 2, 0.05, 1.0))
    out_nrm[:, :, 0] = n_xy[:, :, 0] * 0.5 + 0.5
    out_nrm[:, :, 1] = n_xy[:, :, 1] * 0.5 + 0.5
    out_nrm[:, :, 2] = nz * 0.5 + 0.5
    out_nrm[:, :, 3] = 1.0

    # Save 2K PNGs into assets/anton/v2/textures/
    def save_img(name, arr, colorspace):
        path = os.path.join(TEX_DIR, name)
        im = bpy.data.images.new(name=name, width=W, height=H, alpha=False, float_buffer=False)
        im.colorspace_settings.name = colorspace
        im.pixels.foreach_set(arr.astype(np.float32).ravel())
        im.filepath_raw = path
        im.file_format = 'PNG'
        im.save()
        # Reload from disk cleanly and pack into v2 blend
        im2 = bpy.data.images.load(path, check_existing=True)
        im2.colorspace_settings.name = colorspace
        im2.pack()
        return im2

    alb_out = np.concatenate([out_rgb, np.ones((H, W, 1), dtype=np.float32)], axis=2)
    im_alb = save_img('Anton_Albedo_2K.png', alb_out, 'sRGB')
    im_orm = save_img('Anton_ORM_2K.png', orm, 'Non-Color')
    im_nrm = save_img('Anton_Normal_2K.png', out_nrm, 'Non-Color')

    # Rewire body material cleanly for Cycles & glTF PBR
    mat = body.data.materials[0]
    nt = mat.node_tree
    nt.nodes.clear()
    out_node = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.inputs['Specular IOR Level'].default_value = 0.45
    bsdf.inputs['Subsurface Weight'].default_value = 0.0
    nt.links.new(bsdf.outputs['BSDF'], out_node.inputs['Surface'])

    tex_alb = nt.nodes.new('ShaderNodeTexImage')
    tex_alb.image = im_alb
    nt.links.new(tex_alb.outputs['Color'], bsdf.inputs['Base Color'])

    tex_orm = nt.nodes.new('ShaderNodeTexImage')
    tex_orm.image = im_orm
    sep = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(tex_orm.outputs['Color'], sep.inputs['Color'])
    nt.links.new(sep.outputs['Green'], bsdf.inputs['Roughness'])
    nt.links.new(sep.outputs['Blue'], bsdf.inputs['Metallic'])

    tex_nrm = nt.nodes.new('ShaderNodeTexImage')
    tex_nrm.image = im_nrm
    nrm_node = nt.nodes.new('ShaderNodeNormalMap')
    nrm_node.inputs['Strength'].default_value = 0.85
    nt.links.new(tex_nrm.outputs['Color'], nrm_node.inputs['Color'])
    nt.links.new(nrm_node.outputs['Normal'], bsdf.inputs['Normal'])

    # Dedicated wet glossy eye iris material (keeps same albedo UVs, super glossy wet finish!)
    eye_mat = bpy.data.materials.new('M_Anton_Eyes')
    eye_mat.use_nodes = True
    ent = eye_mat.node_tree
    ent.nodes.clear()
    e_out = ent.nodes.new('ShaderNodeOutputMaterial')
    e_bsdf = ent.nodes.new('ShaderNodeBsdfPrincipled')
    e_bsdf.inputs['Metallic'].default_value = 0.0
    e_bsdf.inputs['Roughness'].default_value = 0.07
    e_bsdf.inputs['Specular IOR Level'].default_value = 0.85
    if 'Coat Weight' in e_bsdf.inputs:
        e_bsdf.inputs['Coat Weight'].default_value = 1.0
        e_bsdf.inputs['Coat Roughness'].default_value = 0.03
    e_tex = ent.nodes.new('ShaderNodeTexImage')
    e_tex.image = im_alb
    ent.links.new(e_tex.outputs['Color'], e_bsdf.inputs['Base Color'])
    ent.links.new(e_bsdf.outputs['BSDF'], e_out.inputs['Surface'])
    body.data.materials.append(eye_mat)

    print("[v2] Enhanced 2K textures saved to", TEX_DIR)
    return im_alb, im_orm, im_nrm, eye_mat

remaster_textures(body)

# ---------------------------------------------------------------------------
# 3. Vertex Weights Cleanup + Armpit Seam Harmonization + Iris Enlargement
# ---------------------------------------------------------------------------
for comp in components:
    xlo, xhi = comp['bounds'][0]
    zlo, zhi = comp['bounds'][2]
    waist = zlo > 0.43 and zhi < 0.62
    holster = zlo > 0.28 and zhi < 0.62 and xlo > 0.14 and xhi < 0.27 and comp['count'] < 100
    if waist or holster:
        for g in body.vertex_groups:
            g.remove(comp['ids'])
        body.vertex_groups['pelvis'].add(comp['ids'], 1.0, 'REPLACE')
        continue
    eye = next((n for n in ['eye_L', 'eye_R'] if comp['weights'].get(n, 0) > comp['count'] * 0.95), None)
    if eye:
        for g in body.vertex_groups:
            g.remove(comp['ids'])
        body.vertex_groups[eye].add(comp['ids'], 1.0, 'REPLACE')
    elif zlo > 1.105:
        for g in body.vertex_groups:
            g.remove(comp['ids'])
        body.vertex_groups['head'].add(comp['ids'], 1.0, 'REPLACE')
    elif comp['count'] == 497:
        for name in ['eye_L', 'eye_R']:
            body.vertex_groups[name].remove(comp['ids'])
        skull = [i for i in comp['ids'] if body.data.vertices[i].co.z > 1.105]
        for g in body.vertex_groups:
            g.remove(skull)
        body.vertex_groups['head'].add(skull, 1.0, 'REPLACE')

# Normalize valid influences, remapping unused `root` to `pelvis`
valid_bones = set(rig.data.bones.keys())
for v in body.data.vertices:
    weights = {body.vertex_groups[w.group].name: w.weight for w in v.groups}
    usable = {n: w for n, w in weights.items() if n in valid_bones}
    usable['pelvis'] = usable.get('pelvis', 0.0) + weights.get('root', 0.0)
    total = sum(usable.values())
    if not total:
        usable = {'pelvis': 1.0}
        total = 1.0
    for g in body.vertex_groups:
        g.remove([v.index])
    for n, w in usable.items():
        if w > 1e-6:
            body.vertex_groups[n].add([v.index], w / total, 'REPLACE')

# Harmonize coincident vertex pairs at both armpit/vest-armhole seams so raising
# the arm NEVER rips a black hole between vest armhole and sleeve root!
shoulder_zone = [
    v.index for v in body.data.vertices
    if 0.065 <= abs(v.co.x) <= 0.135 and 0.79 <= v.co.z <= 0.96
]
coincident_groups = []
used_sz = set()
for i in shoulder_zone:
    if i in used_sz:
        continue
    pi = body.data.vertices[i].co
    grp = [i]
    used_sz.add(i)
    for j in shoulder_zone:
        if j in used_sz:
            continue
        if (body.data.vertices[j].co - pi).length < 0.0045:
            grp.append(j)
            used_sz.add(j)
    if len(grp) > 1:
        coincident_groups.append(grp)

for grp in coincident_groups:
    # Keep coincident vest-armhole & sleeve-root seam welded together with
    # gentle shoulder/torso bias so the vest strap doesn't over-stretch when waving
    avg_w = {}
    for vi in grp:
        v = body.data.vertices[vi]
        for g in v.groups:
            name = body.vertex_groups[g.group].name
            scale_bias = 0.55 if name.startswith('upper_arm') else 1.25
            avg_w[name] = avg_w.get(name, 0.0) + (g.weight * scale_bias) / len(grp)
    tot = sum(avg_w.values()) or 1.0
    for vi in grp:
        for g in body.vertex_groups:
            g.remove([vi])
        for name, w in avg_w.items():
            if w / tot > 1e-5:
                body.vertex_groups[name].add([vi], w / tot, 'REPLACE')
print(f"[v2] Harmonized {len(coincident_groups)} coincident shoulder/armpit vertex pairs")

# Enlarge eye irises slightly before subdivision and assign M_Anton_Eyes material
iris_vert_set = set()
for comp in components:
    zlo, zhi = comp['bounds'][2]
    if comp['count'] == 13 and zlo > 1.18:
        ids = comp['ids']
        center = sum((body.data.vertices[i].co for i in ids), Vector()) / len(ids)
        for i in ids:
            body.data.vertices[i].co = center + (body.data.vertices[i].co - center) * 1.85
        iris_vert_set.update(ids)

for poly in body.data.polygons:
    if all(vi in iris_vert_set for vi in poly.vertices):
        poly.material_index = 1  # M_Anton_Eyes

# Apply 2 levels of Catmull-Clark subdivision + smooth normals
bpy.context.view_layer.objects.active = body
sub = next(m for m in body.modifiers if m.type == 'SUBSURF')
sub.levels = 2
sub.render_levels = 2
bpy.ops.object.modifier_apply(modifier=sub.name)
for p in body.data.polygons:
    p.use_smooth = True
print(f"[v2] Subdivided body mesh: {len(body.data.vertices)} verts, {len(body.data.polygons)} polys")

# ---------------------------------------------------------------------------
# 4. Shape Keys (ALL created with from_mix=False!)
# ---------------------------------------------------------------------------
body.shape_key_add(name='Basis', from_mix=False)

# Grip: tight pistol-fist curl of hand.R fingers snugly around the revolver wooden grip
grip_sk = body.shape_key_add(name='Grip', from_mix=False)
hand_r_space = rig.data.bones['hand.R'].matrix_local
hand_r_inv = hand_r_space.inverted()
g_hand_r = body.vertex_groups['hand.R']
for v in body.data.vertices:
    weight = next((w.weight for w in v.groups if w.group == g_hand_r.index), 0.0)
    if weight > 0.85:
        local = hand_r_inv @ v.co
        if local.y > 0.032:
            length = local.y - 0.032
            radius = 0.025
            angle = min(length / radius, 2.35)
            local.y = 0.032 + radius * math.sin(angle)
            local.x -= radius * (1.0 - math.cos(angle))
            # Gently gather splayed chameleon fingers inward around the wooden grip
            gather = min(1.0, length / 0.075)
            local.z *= (1.0 - 0.48 * gather)
            grip_sk.data[v.index].co = hand_r_space @ local

# RelaxL / RelaxR: natural gentle finger curl
for side in ('L', 'R'):
    sk = body.shape_key_add(name='Relax' + side, from_mix=False)
    space = rig.data.bones['hand.' + side].matrix_local
    inv = space.inverted()
    grp = body.vertex_groups['hand.' + side]
    curl_sign = 1.0 if side == 'L' else -1.0
    for v in body.data.vertices:
        weight = next((w.weight for w in v.groups if w.group == grp.index), 0.0)
        if weight > 0.90:
            local = inv @ v.co
            if local.y > 0.045:
                dist = local.y - 0.045
                angle = min(dist / 0.11, 0.72)
                local.y = 0.045 + 0.11 * math.sin(angle)
                local.x += curl_sign * 0.11 * (1.0 - math.cos(angle))
                sk.data[v.index].co = space @ local

# Eye expression morphs: Attentive, Blink
# For Blink: narrow the iris strongly (0.10) while only gently narrowing the outer
# chameleon eye turret (0.62) so the eye sphere NEVER pancakes out sideways!
sk_att = body.shape_key_add(name='Attentive', from_mix=False)
sk_blk = body.shape_key_add(name='Blink', from_mix=False)
for v in body.data.vertices:
    for eye in ('eye_L', 'eye_R'):
        grp = body.vertex_groups[eye]
        weight = next((w.weight for w in v.groups if w.group == grp.index), 0.0)
        if weight > 0.99:
            center = rig.data.bones[eye].head_local
            sk_att.data[v.index].co.z = center.z + (v.co.z - center.z) * 1.065
            # Check if vertex is near front/pupil of turret (smaller radial offset from eye axis)
            eye_dir = (rig.data.bones[eye].tail_local - center).normalized()
            rel = v.co - center
            along = rel.dot(eye_dir)
            perp_sq = max(0.0, rel.length_squared - along * along)
            # Iris / inner lid vertices sit close to the optical axis at the front of turret
            is_inner = (along > 0.015 and perp_sq < 0.0014)
            z_scale = 0.08 if is_inner else 0.78
            sk_blk.data[v.index].co.z = center.z + (v.co.z - center.z) * z_scale

# Smile: friendly lift of mouth corners
smile_sk = body.shape_key_add(name='Smile', from_mix=False)
for v in body.data.vertices:
    if 1.115 < v.co.z < 1.175 and v.co.y < -0.068:
        influence = min(1.0, abs(v.co.x) / 0.095)
        smile_sk.data[v.index].co.z += 0.0085 * influence * influence

# ---------------------------------------------------------------------------
# 5. Polished Brass Sheriff Badge (Raycast-Snapped Flush onto Vest Breast!)
# ---------------------------------------------------------------------------
# Raycast onto Anton's left vest panel (viewer's right, +X = +0.048, Z = 0.872)
bpy.context.view_layer.update()
hit, loc_hit, norm_hit, _ = body.ray_cast(Vector((0.048, -0.5, 0.872)), Vector((0.0, 1.0, 0.0)))
if not hit:
    loc_hit = Vector((0.048, -0.082, 0.872))
    norm_hit = Vector((0.25, -0.96, 0.08)).normalized()
else:
    norm_hit = norm_hit.normalized()
    if norm_hit.y > 0:
        norm_hit = -norm_hit

badge_center = loc_hit + norm_hit * 0.0035
# Local orthonormal frame on vest surface (n_out = norm_hit)
b_up = Vector((0.0, 0.0, 1.0))
b_right = b_up.cross(norm_hit).normalized()
b_up = norm_hit.cross(b_right).normalized()

verts = []
# Back ring (0..9), front beveled ring (10..19), center front apex (20), back center (21)
for depth in (0.0, 0.0032):
    for i in range(10):
        a = math.pi / 2.0 + i * math.pi / 5.0
        r = 0.025 if i % 2 == 0 else 0.0115
        p = badge_center + b_right * (r * math.cos(a)) + b_up * (r * math.sin(a)) + norm_hit * depth
        verts.append(tuple(p))
verts.append(tuple(badge_center + norm_hit * 0.0055))  # 20: faceted star apex
verts.append(tuple(badge_center))                       # 21: back center

faces = []
for i in range(10):
    ni = (i + 1) % 10
    faces.append((21, ni, i))                  # back fan
    faces.append((20, 10 + i, 10 + ni))        # faceted front star
    faces.append((i, ni, 10 + ni, 10 + i))     # rim

bmesh = bpy.data.meshes.new('SheriffBadge')
bmesh.from_pydata(verts, [], faces)
bmesh.update()
badge = bpy.data.objects.new('Sheriff_Badge', bmesh)
scene.collection.objects.link(badge)

badge_mat = bpy.data.materials.new('M_Brass_Sheriff_Badge')
badge_mat.use_nodes = True
b_bsdf = badge_mat.node_tree.nodes.get('Principled BSDF')
b_bsdf.inputs['Base Color'].default_value = (0.88, 0.64, 0.20, 1.0)
b_bsdf.inputs['Metallic'].default_value = 0.90
b_bsdf.inputs['Roughness'].default_value = 0.25
badge.data.materials.append(badge_mat)
badge.parent = rig
badge.vertex_groups.new(name='spine_02').add(list(range(len(verts))), 1.0, 'REPLACE')
badge.modifiers.new('Badge follows vest', 'ARMATURE').object = rig
print(f"[v2] Sheriff badge snapped onto vest at {tuple(round(x,4) for x in badge_center)}")

# ---------------------------------------------------------------------------
# 6. Original Revolver (Blued Steel + Walnut Wood Grip) + revolver_muzzle Bone
# ---------------------------------------------------------------------------
hidden_gun = bpy.data.objects.get('Master_Hand_Revolver')
if hidden_gun:
    bpy.data.objects.remove(hidden_gun, do_unlink=True)

gun = bpy.data.objects['Master_Holster_Revolver']
bpy.context.view_layer.update()
gun_world = gun.matrix_world.copy()

# Measure exact barrel, grip, and orientation BEFORE baking world transform!
# From mesh inspection:
#   Barrel cylinder: local X,Y in [-0.0084, 0.0084], local Z in [-0.0630, +0.0630]
#   Muzzle tip = local (0, 0, -0.0630); barrel direction = local (0, 0, -1)
#   Top of gun (sight/hammer side) = local (0, +1, 0)
#   Wooden grip block = connected component with local Z >= 0.089, local Y in [-0.0533, -0.0167]
barrel_breech_w = gun_world @ Vector((0.0, 0.0, 0.0630))
barrel_muzzle_w = gun_world @ Vector((0.0, 0.0, -0.0630))
barrel_dir_w = (barrel_muzzle_w - barrel_breech_w).normalized()
gun_top_w = (gun_world.to_3x3() @ Vector((0.0, 1.0, 0.0))).normalized()
gun_right_w = gun_top_w.cross(barrel_dir_w).normalized()
# Re-orthogonalize gun_top_w
gun_top_w = barrel_dir_w.cross(gun_right_w).normalized()
gun_grip_w = gun_world @ Vector((0.0, -0.032, 0.100))

# Identify wooden grip vertices in local space BEFORE baking
wood_vert_ids = {
    v.index for v in gun.data.vertices
    if v.co.z > 0.088 and v.co.y < -0.015
}

# Bake world transform into Original_Revolver mesh
for v in gun.data.vertices:
    v.co = gun_world @ v.co
gun.parent = None
gun.matrix_world = Matrix.Identity(4)
gun.name = 'Original_Revolver'
gun.data.update()

# Two PBR materials: Blued Steel (0) and Oiled Walnut Wood Grip (1)
mat_steel = bpy.data.materials.new('M_Revolver_BluedSteel')
mat_steel.use_nodes = True
s_bsdf = mat_steel.node_tree.nodes.get('Principled BSDF')
s_bsdf.inputs['Base Color'].default_value = (0.14, 0.16, 0.21, 1.0)
s_bsdf.inputs['Metallic'].default_value = 0.85
s_bsdf.inputs['Roughness'].default_value = 0.28

mat_wood = bpy.data.materials.new('M_Revolver_WalnutGrip')
mat_wood.use_nodes = True
w_bsdf = mat_wood.node_tree.nodes.get('Principled BSDF')
w_bsdf.inputs['Base Color'].default_value = (0.28, 0.12, 0.045, 1.0)
w_bsdf.inputs['Metallic'].default_value = 0.0
w_bsdf.inputs['Roughness'].default_value = 0.42

gun.data.materials.clear()
gun.data.materials.append(mat_steel)
gun.data.materials.append(mat_wood)
for p in gun.data.polygons:
    p.use_smooth = True
    if all(vi in wood_vert_ids for vi in p.vertices):
        p.material_index = 1
    else:
        p.material_index = 0

# Add `revolver_control` (head at grip center, Y along barrel_dir, Z along gun_top)
# and child `revolver_muzzle` (head at exact barrel tip, Y pointing out along barrel_dir!)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')

eb_pelvis = rig.data.edit_bones['pelvis']
eb_ctrl = rig.data.edit_bones.new('revolver_control')
eb_ctrl.head = gun_grip_w
eb_ctrl.tail = gun_grip_w + barrel_dir_w * 0.10
eb_ctrl.align_roll(gun_top_w)
eb_ctrl.parent = eb_pelvis

eb_muzzle = rig.data.edit_bones.new('revolver_muzzle')
eb_muzzle.head = barrel_muzzle_w
eb_muzzle.tail = barrel_muzzle_w + barrel_dir_w * 0.06
eb_muzzle.align_roll(gun_top_w)
eb_muzzle.parent = eb_ctrl

bpy.ops.object.mode_set(mode='OBJECT')
bpy.context.view_layer.update()

gun.parent = rig
gun.vertex_groups.clear()
gun.vertex_groups.new(name='revolver_control').add(list(range(len(gun.data.vertices))), 1.0, 'REPLACE')
gun.modifiers.new('Prop follows control', 'ARMATURE').object = rig

print(f"[v2] Revolver grip={tuple(round(x,4) for x in gun_grip_w)} muzzle={tuple(round(x,4) for x in barrel_muzzle_w)} dir={tuple(round(x,3) for x in barrel_dir_w)}")

# ---------------------------------------------------------------------------
# 7. Twist-Controlled Anatomical IK/FK Rig Helpers
# ---------------------------------------------------------------------------
for pb in rig.pose.bones:
    pb.rotation_mode = 'XYZ'

def reset_pose():
    for pb in rig.pose.bones:
        pb.location = (0.0, 0.0, 0.0)
        pb.rotation_euler = (0.0, 0.0, 0.0)
        pb.scale = (1.0, 1.0, 1.0)
    for sk in body.data.shape_keys.key_blocks:
        if sk.name != 'Basis':
            sk.value = 0.0
    bpy.context.view_layer.update()

def turn_bone(name, deg_xyz):
    pb = rig.pose.bones[name]
    pb.rotation_euler = tuple(math.radians(a) for a in deg_xyz)
    bpy.context.view_layer.update()

def add_turn_bone(name, deg_xyz):
    pb = rig.pose.bones[name]
    e = pb.rotation_euler
    pb.rotation_euler = (
        e.x + math.radians(deg_xyz[0]),
        e.y + math.radians(deg_xyz[1]),
        e.z + math.radians(deg_xyz[2]),
    )
    bpy.context.view_layer.update()

def orthonormal_bone_matrix(head_pos, tail_pos, z_hint, roll_rad=0.0):
    """Build exact right-handed bone matrix: Y=(tail-head), Z≈z_hint (back of elbow), X=Y×Z."""
    y_ax = (tail_pos - head_pos).normalized()
    z_proj = z_hint - y_ax * z_hint.dot(y_ax)
    if z_proj.length < 1e-6:
        z_proj = Vector((0.0, 1.0, 0.0))
        z_proj = z_proj - y_ax * z_proj.dot(y_ax)
    z_ax = z_proj.normalized()
    x_ax = y_ax.cross(z_ax).normalized()
    z_ax = x_ax.cross(y_ax).normalized()
    if abs(roll_rad) > 1e-6:
        rot = Matrix.Rotation(roll_rad, 3, y_ax)
        x_ax = rot @ x_ax
        z_ax = rot @ z_ax
    m = Matrix((
        (x_ax.x, y_ax.x, z_ax.x, head_pos.x),
        (x_ax.y, y_ax.y, z_ax.y, head_pos.y),
        (x_ax.z, y_ax.z, z_ax.z, head_pos.z),
        (0.0,    0.0,    0.0,    1.0),
    ))
    return m

def solve_arm_anatomical(side, wrist_target, pole_target, blend=1.0, upper_roll_deg=0.0, forearm_roll_deg=0.0):
    """Twist-controlled 2-bone anatomical arm IK.

    `blend` in [0, 1] smoothly blends between the bone's rest orientation and
    the pole-aligned IK solution so starting/ending at rest has zero snap or twist.
    """
    if blend <= 1e-5:
        return
    pb_u = rig.pose.bones['upper_arm.' + side]
    pb_f = rig.pose.bones['forearm.' + side]
    bpy.context.view_layer.update()

    # Rest (parent-transformed) matrices before IK
    u_rest_m = pb_u.matrix.copy()
    f_rest_m = pb_f.matrix.copy()
    rest_wrist_pos = pb_f.tail.copy()

    origin = pb_u.head.copy()
    target = rest_wrist_pos.lerp(Vector(wrist_target), blend)

    L1 = pb_u.length
    L2 = pb_f.length
    vec = target - origin
    d = min(max(vec.length, abs(L1 - L2) + 0.005), L1 + L2 - 0.002)
    axis = vec.normalized()
    x_proj = (L1 * L1 - L2 * L2 + d * d) / (2.0 * d)
    h_perp = math.sqrt(max(0.0, L1 * L1 - x_proj * x_proj))

    pole_v = Vector(pole_target) - origin
    pole_perp = pole_v - axis * pole_v.dot(axis)
    if pole_perp.length < 1e-6:
        pole_perp = Vector((0.0, 1.0, 0.0))
        pole_perp = pole_perp - axis * pole_perp.dot(axis)
    bend_dir = pole_perp.normalized()

    elbow = origin + axis * x_proj + bend_dir * h_perp

    # Upper arm Z (back of elbow) aligns with bend_dir (blended smoothly from rest Z)
    rest_u_z = u_rest_m.col[2].to_3d().normalized()
    u_z_hint = rest_u_z.lerp(bend_dir, blend).normalized()
    u_m = orthonormal_bone_matrix(origin, elbow, u_z_hint, math.radians(upper_roll_deg * blend))
    pb_u.matrix = u_m
    bpy.context.view_layer.update()

    # Forearm Z (back of elbow/forearm) aligns with bend_dir (blended smoothly from rest Z)
    rest_f_z = pb_f.matrix.col[2].to_3d().normalized()
    f_z_hint = rest_f_z.lerp(bend_dir, blend).normalized()
    f_m = orthonormal_bone_matrix(pb_f.head.copy(), target, f_z_hint, math.radians(forearm_roll_deg * blend))
    pb_f.matrix = f_m
    bpy.context.view_layer.update()

def set_hand_world_rot(side, desired_rot_mat3, blend=1.0):
    """Smoothly slerp hand bone toward a target world orientation (3x3)."""
    if blend <= 1e-5:
        return
    pb = rig.pose.bones['hand.' + side]
    bpy.context.view_layer.update()
    cur_q = pb.matrix.to_quaternion()
    tgt_q = desired_rot_mat3.to_quaternion()
    if cur_q.dot(tgt_q) < 0:
        tgt_q = -tgt_q
    q = cur_q.slerp(tgt_q, blend)
    pb.matrix = Matrix.Translation(pb.head.copy()) @ q.to_matrix().to_4x4()
    bpy.context.view_layer.update()

def smoothstep(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)

def smootherstep(t):
    t = max(0.0, min(1.0, t))
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0)

def gun_world_matrix_from_aim(grip_pos, aim_dir, up_hint):
    """Construct exact world 4x4 matrix for `revolver_control` given grip pos, barrel aim dir, and up hint.
    Recall `revolver_control` bone has: head = grip, +Y = barrel_dir, +Z = gun_top, +X = Y × Z.
    """
    return orthonormal_bone_matrix(grip_pos, grip_pos + aim_dir.normalized() * 0.1, up_hint.normalized())

# ---------------------------------------------------------------------------
# 8. Calibrate QuickDraw Holster Grab Pose & Rigid Hand-to-Revolver Offset
# ---------------------------------------------------------------------------
# Measure rest revolver_control matrix in world space
reset_pose()
GUN_CTRL_REST_M = rig.pose.bones['revolver_control'].matrix.copy()
REST_WRIST_L = rig.data.bones['hand.L'].head_local.copy()
REST_WRIST_R = rig.data.bones['hand.R'].head_local.copy()
# Local palm/fist center inside hand.R when Grip=1 (curled fingers wrap around -X, Y~0.052)
HAND_R_GRIP_LOCAL = Vector((-0.022, 0.052, 0.0))

def apply_qd_torso(lean_amt, twist_amt=0.0, crouch_amt=0.0, recoil_torso=0.0, head_pitch_add=0.0, head_yaw_add=0.0, head_roll_add=0.0):
    """Gunslinger lean-back torso + grounded slight crouch + head level on target."""
    # Negative X rotation on spine_01/spine_02 pitches upper body BACKWARD (+Y)!
    s1_pitch = -3.8 * lean_amt - 1.4 * recoil_torso
    s2_pitch = -4.8 * lean_amt - 2.0 * recoil_torso
    # Slight gunslinger twist: drawing shoulder (+X) slightly back, free shoulder (-X) slightly forward
    s1_yaw = 4.0 * twist_amt
    s2_yaw = 5.0 * twist_amt
    if crouch_amt > 1e-4:
        turn_bone('pelvis', (-1.5 * crouch_amt, 0.0, -2.0 * twist_amt))
    turn_bone('spine_01', (s1_pitch, 0.0, s1_yaw))
    turn_bone('spine_02', (s2_pitch, 0.0, s2_yaw))
    # Counter-rotate neck & head so Anton's gaze stays dead level & locked on target!
    turn_bone('neck_01', (-0.35 * (s1_pitch + s2_pitch), 0.0, -0.35 * (s1_yaw + s2_yaw)))
    turn_bone('neck_02', (-0.35 * (s1_pitch + s2_pitch), 0.0, -0.35 * (s1_yaw + s2_yaw)))
    turn_bone('head', (-0.30 * (s1_pitch + s2_pitch) + head_pitch_add, head_roll_add, -0.30 * (s1_yaw + s2_yaw) + head_yaw_add))

# Define EXACT anatomical hand.R -> revolver_control rigid grip offset!
# When holding a revolver at Aim:
#   - `revolver_control` has: origin at wooden grip center, +Y = barrel forward (-Y world), +Z = gun top/hammer (+Z world), +X = Y×Z = (-1,0,0) (left/inward -X world)
#   - `hand.R` at Aim has: +X = outward (+X world, back of hand), +Y = forward (-Y world, fingers wrapping forward & curling inward -X around wooden grip!),
#     -Z = UP (+Z world, thumb resting cleanly on top of backstrap/hammer!) => +Z = DOWN (-Z world, pinky!)
# Therefore in `hand.R` local space:
#   - gun origin (grip center) = HAND_R_GRIP_LOCAL = (-0.022, 0.052, 0.0)
#   - gun +Y (barrel forward) = hand.R +Y (0, +1, 0) tilted slightly 8 deg down into natural wrist line!
#   - gun +Z (gun top / hammer) = hand.R -Z (0, 0, -1) (thumb side!)
#   - gun +X = gun_Y × gun_Z = (0,1,0) × (0,0,-1) = (-1, 0, 0) = hand.R -X (palm side!)
# Check right-handedness: det([[-1,0,0],[0,1,0],[0,0,-1]]) = +1! 100% EXACT ANATOMICAL PISTOL GRIP!
_g_y = Vector((0.0, 0.992, 0.122)).normalized()   # Barrel forward along hand +Y (subtle natural wrist angle)
_g_z = Vector((0.0, 0.122, -0.992)).normalized()  # Hammer/sight along hand -Z (thumb side!)
_g_x = _g_y.cross(_g_z).normalized()
GUN_IN_HAND_M = Matrix((
    (_g_x.x, _g_y.x, _g_z.x, HAND_R_GRIP_LOCAL.x),
    (_g_x.y, _g_y.y, _g_z.y, HAND_R_GRIP_LOCAL.y),
    (_g_x.z, _g_y.z, _g_z.z, HAND_R_GRIP_LOCAL.z),
    (0.0,    0.0,    0.0,    1.0),
))

# Sleek gunslinger elbow pole (tucked cleanly back behind hip, NOT chicken-winged sideways!)
QD_GRAB_POLE = Vector((0.27, 0.36, 0.68))

# Compute exact calibrated keyframe hand matrices from desired world revolver matrices:
# 1) Heroic extended forward Aim pose (arm extended cleanly forward along -Y, barrel dead straight -Y!)
AIM_GRIP_POS = Vector((0.175, -0.39, 0.835))
AIM_BARREL_DIR = Vector((-0.02, -1.0, 0.03)).normalized()
AIM_GUN_UP = Vector((0.0, 0.0, 1.0))
AIM_GUN_M = gun_world_matrix_from_aim(AIM_GRIP_POS, AIM_BARREL_DIR, AIM_GUN_UP)
AIM_HAND_M = AIM_GUN_M @ GUN_IN_HAND_M.inverted()
AIM_WRIST_POS = AIM_HAND_M.translation.copy()

# 2) Cowboy face-inspect / blow-smoke pose (muzzle held cleanly ~12cm in front of mouth/cheek, angled up & across!)
FACE_GRIP_POS = Vector((0.165, -0.33, 0.94))
FACE_BARREL_DIR = Vector((-0.34, -0.40, 0.85)).normalized()
FACE_GUN_UP = Vector((-0.25, 0.88, 0.40)).normalized()
FACE_GUN_M = gun_world_matrix_from_aim(FACE_GRIP_POS, FACE_BARREL_DIR, FACE_GUN_UP)
FACE_HAND_M = FACE_GUN_M @ GUN_IN_HAND_M.inverted()
FACE_WRIST_POS = FACE_HAND_M.translation.copy()

print(f"[v2] QuickDraw calibrated: aim_wrist={tuple(round(x,3) for x in AIM_WRIST_POS)} face_wrist={tuple(round(x,3) for x in FACE_WRIST_POS)}")

# ---------------------------------------------------------------------------
# 9. Author ONLY 3 Anatomically Accurate Clips (30 fps)
# ---------------------------------------------------------------------------
FPS = 30
SHOT_TIME_SEC = 1.12
CLIPS = {
    'Idle': 6.0,
    'Wave': 2.8,
    'QuickDraw': 3.8,
}

# Remove any pre-existing actions/NLA tracks
for act in list(bpy.data.actions):
    bpy.data.actions.remove(act)
if rig.animation_data:
    rig.animation_data_clear()
if body.data.shape_keys.animation_data:
    body.data.shape_keys.animation_data_clear()

rig.animation_data_create()
body.data.shape_keys.animation_data_create()

def pose_idle(t, duration):
    """6.0s seamless looping idle: breathing, head micro-drift, tail sway, double-blink."""
    phase = (t / duration) * math.tau
    breath = math.sin(phase)
    breath2 = math.sin(phase - 0.35)
    drift = math.sin(phase) * 0.65 + math.sin(2.0 * phase + 0.5) * 0.35

    turn_bone('spine_01', (0.75 * breath, 0.0, 0.25 * math.sin(phase)))
    turn_bone('spine_02', (1.10 * breath2, 0.0, 0.35 * math.sin(phase)))
    turn_bone('shoulder.L', (0.0, 0.0, 0.8 * breath))
    turn_bone('shoulder.R', (0.0, 0.0, -0.8 * breath))
    turn_bone('neck_01', (0.45 * breath2, 0.0, 0.55 * drift))
    turn_bone('head', (0.85 * breath2, 0.5 * math.sin(phase), 1.45 * drift))

    # Traveling chameleon tail sway (periodic!)
    tail_bones = ['tail_01', 'tail_02', 'tail_03', 'tail_04', 'tail_05', 'tail_06', 'tail_07']
    for idx, tname in enumerate(tail_bones):
        if tname in rig.pose.bones:
            w = math.sin(phase - idx * 0.45)
            turn_bone(tname, (0.4 * w, 2.2 * w, 0.0))

    # Subtle natural double-blink around t=2.35s and t=2.68s
    b1 = max(0.0, 1.0 - abs(t - 2.35) / 0.11)
    b2 = max(0.0, 1.0 - abs(t - 2.68) / 0.11)
    blink = smoothstep(max(b1, b2))
    body.data.shape_keys.key_blocks['Blink'].value = blink
    body.data.shape_keys.key_blocks['RelaxL'].value = 0.35
    body.data.shape_keys.key_blocks['RelaxR'].value = 0.35


def pose_wave(t, duration):
    """2.8s anatomically accurate Wave with free (.L) arm, palm facing forward (-Y)."""
    # Raise: 0.00 -> 0.65s | Wave: 0.65 -> 2.10s | Return: 2.10 -> 2.80s
    if t < 0.65:
        e = smootherstep(t / 0.65)
        wave_env = 0.0
    elif t <= 2.10:
        e = 1.0
        wave_env = smoothstep(min(1.0, (t - 0.65) / 0.18)) * smoothstep(min(1.0, (2.10 - t) / 0.20))
    else:
        e = smootherstep((duration - t) / (duration - 2.10))
        wave_env = 0.0

    # Wave oscillation (~2.5 smooth swings over 1.45s)
    w_phase = (t - 0.65) * (2.5 * math.tau / 1.45)
    forearm_swing = math.sin(w_phase) * wave_env              # ±1
    wrist_lag = math.sin(w_phase - 0.55) * wave_env           # natural follow-through!

    # Subtle friendly torso counter-lean & shoulder lift (prevents armpit compression!)
    turn_bone('spine_01', (-0.8 * e, -1.2 * e + 0.6 * forearm_swing, 1.5 * e))
    turn_bone('spine_02', (-1.0 * e, -1.8 * e + 0.9 * forearm_swing, 2.0 * e))
    turn_bone('neck_01', (0.6 * e, 1.2 * e, -1.5 * e))
    turn_bone('head', (2.2 * e, 5.5 * e - 1.5 * forearm_swing, -3.5 * e))

    # Gentle shoulder lift (~8 deg) keeps vest armhole tailored with ZERO stretching!
    turn_bone('shoulder.L', (8.0 * e, 0.0, 0.0))

    # Natural ~58 deg upper-arm abduction (elbow lower at Z~0.73, outward & slightly back),
    # elbow bends ~102 deg upward so forearm & open palm rise cleanly to shoulder/cheek height
    # and wave smoothly left-right (±18-22 deg) with ZERO forearm/wrist corkscrew twist!
    wave_x_offset = 0.072 * forearm_swing
    wave_z_arc = -0.014 * (forearm_swing * forearm_swing)
    wrist_target = Vector((-0.345 + wave_x_offset, -0.105, 0.965 + wave_z_arc))
    # Explicit elbow pole: OUTWARD (-X), clearly DOWN (-Z), and slightly BACK (+Y)
    elbow_pole = Vector((-0.46, 0.16, 0.56))

    # Distribute anatomical supination smoothly across upper_arm + forearm so the wrist cuff
    # NEVER pinches or twists when turning the palm forward!
    solve_arm_anatomical('L', wrist_target, elbow_pole, blend=e, upper_roll_deg=18.0, forearm_roll_deg=32.0)

    # Orient hand.L cleanly palm-forward (-Y) with ±10 deg wrist follow-through!
    total_hand_tilt = math.radians(18.0 * forearm_swing + 10.0 * wrist_lag)
    hand_up = Vector((math.sin(total_hand_tilt), -0.06, math.cos(total_hand_tilt))).normalized()
    hand_pinky_z = Vector((-math.cos(total_hand_tilt), 0.12, math.sin(total_hand_tilt))).normalized()
    pb_hl = rig.pose.bones['hand.L']
    hand_m = orthonormal_bone_matrix(pb_hl.head.copy(), pb_hl.head.copy() + hand_up * 0.1, hand_pinky_z)
    set_hand_world_rot('L', hand_m.to_3x3(), blend=e)

    # Subtle opposite hand balance & tail wag
    turn_bone('tail_03', (0.0, 2.5 * forearm_swing, 0.0))
    turn_bone('tail_05', (0.0, -3.0 * forearm_swing, 0.0))

    # Facial expressions & open waving fingers!
    body.data.shape_keys.key_blocks['Smile'].value = 0.78 * e
    body.data.shape_keys.key_blocks['Attentive'].value = 0.25 * e
    # Gentle blink near end of wave
    blink = smoothstep(max(0.0, 1.0 - abs(t - 1.95) / 0.10))
    body.data.shape_keys.key_blocks['Blink'].value = blink
    body.data.shape_keys.key_blocks['RelaxL'].value = 0.35 * (1.0 - e) + 0.10 * e
    body.data.shape_keys.key_blocks['RelaxR'].value = 0.35


def pose_quickdraw(t, duration):
    """3.8s 5-beat Western QuickDraw with calibrated rigid revolver-in-hand lock."""
    # Beat timings:
    #   0.00 - 0.60s: Lean slightly back, pelvis crouch, head locked on target, hand drops to grip
    #   0.60 - 1.05s: Snappy draw out of holster (vertical clear -> hip/chest aim forward -Y)
    #   1.05 - 1.45s: Fire at shotTimeSec = 1.12s (crisp upward muzzle recoil + settle)
    #   1.45 - 2.55s: Bring revolver up in front of Anton's face (cowboy inspect / blow-smoke, Smile!)
    #   2.55 - 3.25s: Sweep cleanly to holster mouth & slide straight back into exact rest holster
    #   3.25 - 3.80s: Release grip & return smoothly to exact Idle rest pose

    # Compute phase envelopes
    if t < 0.60:
        lean_amt = smootherstep(t / 0.55)
        twist_amt = smootherstep(t / 0.55)
        crouch_amt = smootherstep(t / 0.55)
    elif t < 1.45:
        lean_amt = 1.0
        twist_amt = 1.0
        crouch_amt = 1.0
    elif t < 2.55:
        # Relax lean slightly into confident upright cowboy inspect stance
        u = smootherstep((t - 1.45) / 0.55)
        lean_amt = 1.0 - 0.65 * u
        twist_amt = 1.0 - 0.70 * u
        crouch_amt = 1.0 - 0.65 * u
    elif t < 3.25:
        # Return gently to holster posture
        u = smootherstep((t - 2.55) / 0.55)
        lean_amt = 0.35 + 0.65 * u
        twist_amt = 0.30 + 0.70 * u
        crouch_amt = 0.35 + 0.65 * u
    else:
        u = smootherstep((duration - t) / (duration - 3.25))
        lean_amt = u
        twist_amt = u
        crouch_amt = u

    # Recoil curve starting right at SHOT_TIME_SEC = 1.12s!
    recoil = 0.0
    if t >= SHOT_TIME_SEC and t < 1.48:
        dt = t - SHOT_TIME_SEC
        if dt < 0.075:
            # Fast crisp muzzle kick up
            recoil = smoothstep(dt / 0.075)
        else:
            # Damped settle back onto aim
            u = min(1.0, (dt - 0.075) / 0.28)
            recoil = (1.0 - smoothstep(u)) * math.cos(u * math.pi * 0.5)

    # Head pose for face-inspect beat (1.45..2.55s)
    inspect_e = 0.0
    if 1.45 < t < 2.75:
        inspect_e = smoothstep(min(1.0, (t - 1.45) / 0.40)) * smoothstep(min(1.0, (2.75 - t) / 0.35))

    apply_qd_torso(
        lean_amt=lean_amt,
        twist_amt=twist_amt,
        crouch_amt=crouch_amt,
        recoil_torso=recoil,
        head_pitch_add=-4.5 * inspect_e,
        head_yaw_add=-7.5 * inspect_e,
        head_roll_add=4.5 * inspect_e,
    )

    # Free arm (.L) gunslinger counter-balance during draw & shoot
    bal_e = smoothstep(min(1.0, t / 0.65)) * smoothstep(min(1.0, (duration - t) / 0.65))
    bal_kick = 1.0 - 0.45 * inspect_e
    bal_wrist = REST_WRIST_L.lerp(Vector((-0.34, 0.02, 0.54)), bal_e * bal_kick)
    bal_pole = Vector((-0.38, 0.22, 0.68))
    solve_arm_anatomical('L', bal_wrist, bal_pole, blend=bal_e * bal_kick)

    # Shoulder.R slight mobilization
    sh_r_lift = 0.0
    if 0.60 <= t <= 3.25:
        sh_r_lift = 6.0 * smoothstep(min(1.0, (t - 0.60) / 0.35)) * smoothstep(min(1.0, (3.25 - t) / 0.35))
    sh_r_back = -5.0 * lean_amt
    turn_bone('shoulder.R', (-sh_r_lift, 0.0, sh_r_back))

    # Recompute current holstered gun transform (follows pelvis)
    gun_holstered_now = rig.pose.bones['revolver_control'].matrix.copy()
    grab_hand_now = gun_holstered_now @ GUN_IN_HAND_M.inverted()
    clear_gun_now = Matrix.Translation(-barrel_dir_w * 0.125) @ gun_holstered_now
    clear_hand_now = clear_gun_now @ GUN_IN_HAND_M.inverted()

    # Determine hand.R target matrix, elbow pole, and whether revolver is locked to hand
    gun_locked = False
    pole_r = QD_GRAB_POLE.copy()

    def interp_mat(m0, m1, u):
        p = m0.translation.lerp(m1.translation, u)
        q0 = m0.to_quaternion()
        q1 = m1.to_quaternion()
        if q0.dot(q1) < 0:
            q1 = -q1
        q = q0.slerp(q1, u)
        return Matrix.Translation(p) @ q.to_matrix().to_4x4()

    if t < 0.60:
        # Beat 1: Reach hand.R smoothly onto holstered revolver grip (elbow tucked sleekly back!)
        u = smootherstep(t / 0.60)
        solve_arm_anatomical('R', grab_hand_now.translation, pole_r, blend=u, upper_roll_deg=0.0, forearm_roll_deg=0.0)
        set_hand_world_rot('R', grab_hand_now.to_3x3(), blend=u)
        grip_val = smoothstep(max(0.0, (t - 0.30) / 0.30))
        gun_locked = False

    elif t < 0.78:
        # Beat 2a: Snappy vertical clear straight out of holster leather
        u = smoothstep((t - 0.60) / 0.18)
        tgt_hand_m = interp_mat(grab_hand_now, clear_hand_now, u)
        pole_r = QD_GRAB_POLE.lerp(Vector((0.28, 0.30, 0.72)), u)
        solve_arm_anatomical('R', tgt_hand_m.translation, pole_r, blend=1.0, upper_roll_deg=0.0, forearm_roll_deg=0.0)
        set_hand_world_rot('R', tgt_hand_m.to_3x3(), blend=1.0)
        grip_val = 1.0
        gun_locked = True

    elif t < 1.05:
        # Beat 2b: Fast sweep forward into confident extended gunslinger aim (barrel dead straight -Y!)
        u = smootherstep((t - 0.78) / 0.27)
        tgt_hand_m = interp_mat(clear_hand_now, AIM_HAND_M, u)
        pole_r = Vector((0.28, 0.30, 0.72)).lerp(Vector((0.28, 0.08, 0.56)), u)
        solve_arm_anatomical('R', tgt_hand_m.translation, pole_r, blend=1.0, upper_roll_deg=0.0, forearm_roll_deg=0.0)
        set_hand_world_rot('R', tgt_hand_m.to_3x3(), blend=1.0)
        grip_val = 1.0
        gun_locked = True

    elif t < 1.45:
        # Beat 3: Aim hold + FIRE at 1.12s with crisp upward muzzle recoil kick!
        recoil_pitch_rad = math.radians(26.0 * recoil)
        recoil_rot = Matrix.Rotation(-recoil_pitch_rad, 4, 'X')
        recoil_offset = Vector((0.0, 0.030 * recoil, 0.035 * recoil))
        gun_m = Matrix.Translation(recoil_offset) @ AIM_GUN_M @ recoil_rot
        tgt_hand_m = gun_m @ GUN_IN_HAND_M.inverted()
        pole_r = Vector((0.28, 0.08, 0.56 + 0.03 * recoil))
        solve_arm_anatomical('R', tgt_hand_m.translation, pole_r, blend=1.0, upper_roll_deg=0.0, forearm_roll_deg=0.0)
        set_hand_world_rot('R', tgt_hand_m.to_3x3(), blend=1.0)
        grip_val = 1.0
        gun_locked = True

    elif t < 1.92:
        # Beat 4a: Smoothly bend elbow to bring revolver UP in front of Anton's face!
        u = smootherstep((t - 1.45) / 0.47)
        tgt_hand_m = interp_mat(AIM_HAND_M, FACE_HAND_M, u)
        pole_r = Vector((0.28, 0.08, 0.56)).lerp(Vector((0.30, 0.02, 0.54)), u)
        solve_arm_anatomical('R', tgt_hand_m.translation, pole_r, blend=1.0, upper_roll_deg=0.0, forearm_roll_deg=0.0)
        set_hand_world_rot('R', tgt_hand_m.to_3x3(), blend=1.0)
        grip_val = 1.0
        gun_locked = True

    elif t < 2.55:
        # Beat 4b: Cowboy face-inspect / blow-smoke hold with subtle cool wrist tilt!
        u = (t - 1.92) / (2.55 - 1.92)
        sway = math.sin(u * math.pi)
        sub_rot = Matrix.Rotation(math.radians(5.0 * sway), 4, 'Y') @ Matrix.Rotation(math.radians(-4.0 * sway), 4, 'X')
        gun_m = Matrix.Translation(Vector((0.0, 0.0, 0.010 * sway))) @ FACE_GUN_M @ sub_rot
        tgt_hand_m = gun_m @ GUN_IN_HAND_M.inverted()
        pole_r = Vector((0.30, 0.02, 0.54))
        solve_arm_anatomical('R', tgt_hand_m.translation, pole_r, blend=1.0, upper_roll_deg=0.0, forearm_roll_deg=0.0)
        set_hand_world_rot('R', tgt_hand_m.to_3x3(), blend=1.0)
        grip_val = 1.0
        gun_locked = True

    elif t < 2.98:
        # Beat 5a: Sweep cleanly from face inspect down to holster mouth
        u = smootherstep((t - 2.55) / 0.43)
        tgt_hand_m = interp_mat(FACE_HAND_M, clear_hand_now, u)
        pole_r = Vector((0.30, 0.02, 0.54)).lerp(Vector((0.28, 0.30, 0.72)), u)
        solve_arm_anatomical('R', tgt_hand_m.translation, pole_r, blend=1.0, upper_roll_deg=0.0, forearm_roll_deg=0.0)
        set_hand_world_rot('R', tgt_hand_m.to_3x3(), blend=1.0)
        grip_val = 1.0
        gun_locked = True

    elif t < 3.25:
        # Beat 5b: Slide revolver straight down into exact holstered rest transform!
        u = smootherstep((t - 2.98) / 0.27)
        tgt_hand_m = interp_mat(clear_hand_now, grab_hand_now, u)
        pole_r = Vector((0.28, 0.30, 0.72)).lerp(QD_GRAB_POLE, u)
        solve_arm_anatomical('R', tgt_hand_m.translation, pole_r, blend=1.0, upper_roll_deg=0.0, forearm_roll_deg=0.0)
        set_hand_world_rot('R', tgt_hand_m.to_3x3(), blend=1.0)
        grip_val = 1.0
        gun_locked = True

    else:
        # Beat 5c: Release grip & return smoothly to exact Idle rest pose
        u = smootherstep((duration - t) / (duration - 3.25))
        solve_arm_anatomical('R', grab_hand_now.translation, QD_GRAB_POLE, blend=u, upper_roll_deg=0.0, forearm_roll_deg=0.0)
        set_hand_world_rot('R', grab_hand_now.to_3x3(), blend=u)
        grip_val = smoothstep(max(0.0, 1.0 - (t - 3.25) / 0.25))
        gun_locked = False

    # Lock revolver_control rigidly to hand.R during active draw/aim/fire/inspect/holster!
    if gun_locked:
        rig.pose.bones['revolver_control'].matrix = rig.pose.bones['hand.R'].matrix @ GUN_IN_HAND_M
        bpy.context.view_layer.update()

    # Tail counter-balance
    turn_bone('tail_02', (0.0, -3.5 * lean_amt, 0.0))
    turn_bone('tail_04', (0.0, 4.5 * lean_amt + 3.0 * recoil, 0.0))

    # Facial & hand morphs (eyes stay locked & focused on target during shot — NO blink pancake!)
    body.data.shape_keys.key_blocks['Grip'].value = grip_val
    body.data.shape_keys.key_blocks['RelaxR'].value = 0.35 * (1.0 - grip_val)
    body.data.shape_keys.key_blocks['RelaxL'].value = 0.35
    attentive = smoothstep(min(1.0, t / 0.45)) * (1.0 - inspect_e) * smoothstep(min(1.0, (duration - t) / 0.55))
    body.data.shape_keys.key_blocks['Attentive'].value = 0.85 * attentive
    body.data.shape_keys.key_blocks['Smile'].value = 0.88 * inspect_e
    body.data.shape_keys.key_blocks['Blink'].value = 0.0


# Bake all 3 clips at full 30fps (every single frame for silky smooth cubic motion!)
for clip_name, duration in CLIPS.items():
    rig.animation_data.action = None
    body.data.shape_keys.animation_data.action = None
    num_frames = round(duration * FPS) + 1  # frame 1 .. num_frames => exact duration!

    for frame in range(1, num_frames + 1):
        t = (frame - 1) / FPS
        reset_pose()
        if clip_name == 'Idle':
            pose_idle(t, duration)
        elif clip_name == 'Wave':
            pose_wave(t, duration)
        elif clip_name == 'QuickDraw':
            pose_quickdraw(t, duration)

        for pb in rig.pose.bones:
            pb.keyframe_insert('rotation_euler', frame=frame, group=pb.name)
            if pb.name in ('revolver_control', 'pelvis'):
                pb.keyframe_insert('location', frame=frame, group=pb.name)
        for sk in body.data.shape_keys.key_blocks:
            if sk.name != 'Basis':
                sk.keyframe_insert('value', frame=frame)

    # Push Rig Action to NLA track
    act_rig = rig.animation_data.action
    act_rig.name = clip_name
    trk_rig = rig.animation_data.nla_tracks.new()
    trk_rig.name = clip_name
    strip_rig = trk_rig.strips.new(clip_name, 1, act_rig)
    strip_rig.name = clip_name
    strip_rig.extrapolation = 'NOTHING'
    trk_rig.mute = True

    # Push Shape Keys Action to matching NLA track
    sk_anim = body.data.shape_keys.animation_data
    act_sk = sk_anim.action
    act_sk.name = clip_name + '_Face'
    trk_sk = sk_anim.nla_tracks.new()
    trk_sk.name = clip_name
    strip_sk = trk_sk.strips.new(clip_name, 1, act_sk)
    strip_sk.name = clip_name
    strip_sk.extrapolation = 'NOTHING'
    trk_sk.mute = True

    print(f"[v2] Authored clip '{clip_name}': {duration:.2f}s ({num_frames} frames @ {FPS}fps)")

rig.animation_data.action = None
body.data.shape_keys.animation_data.action = None
reset_pose()

# Log revolver_muzzle world position & direction at shotTimeSec for diagnostics!
pose_quickdraw(SHOT_TIME_SEC, CLIPS['QuickDraw'])
muzzle_pb = rig.pose.bones['revolver_muzzle']
muzzle_pos_shot = muzzle_pb.head.copy()
muzzle_dir_shot = (muzzle_pb.tail - muzzle_pb.head).normalized()
print(f"[v2] At shotTimeSec={SHOT_TIME_SEC}s: revolver_muzzle pos={tuple(round(x,4) for x in muzzle_pos_shot)} dir={tuple(round(x,3) for x in muzzle_dir_shot)}")
reset_pose()

# ---------------------------------------------------------------------------
# 10. Save Working .blend & Export Uncompressed GLB (for Meshopt compression)
# ---------------------------------------------------------------------------
for trk in rig.animation_data.nla_tracks:
    trk.mute = False
for trk in body.data.shape_keys.animation_data.nla_tracks:
    trk.mute = False

scene.render.fps = FPS
scene.frame_start = 1
scene.frame_end = round(CLIPS['Idle'] * FPS) + 1

blend_v2_path = os.path.join(V2_BASE, 'anton-v2-master.blend')
bpy.ops.wm.save_as_mainfile(filepath=blend_v2_path)
print("[v2] Saved working blend:", blend_v2_path)

uncompressed_glb = os.path.join(V2_BASE, 'anton-editorial-uncompressed.glb')
bpy.ops.object.select_all(action='DESELECT')
for obj in (rig, body, badge, gun):
    obj.select_set(True)
bpy.context.view_layer.objects.active = rig

bpy.ops.export_scene.gltf(
    filepath=uncompressed_glb,
    export_format='GLB',
    use_selection=True,
    export_animations=True,
    export_animation_mode='NLA_TRACKS',
    export_nla_strips=True,
    export_force_sampling=True,
    export_frame_range=False,
    export_skins=True,
    export_morph=True,
    export_yup=True,
    export_apply=False,
    export_tangents=True,
    export_image_format='JPEG',
    export_jpeg_quality=95,
    export_extras=False,
    export_def_bones=False,
)
print(f"[v2] Exported uncompressed GLB: {uncompressed_glb} ({os.path.getsize(uncompressed_glb)/1024/1024:.2f} MB)")

# ---------------------------------------------------------------------------
# 11. Cycles RTX 4060 Warm Editorial Desert Studio Renders (AgX)
# ---------------------------------------------------------------------------
for trk in rig.animation_data.nla_tracks:
    trk.mute = True
for trk in body.data.shape_keys.animation_data.nla_tracks:
    trk.mute = True

# Configure RTX 4060 OPTIX GPU rendering
scene.render.engine = 'CYCLES'
scene.cycles.samples = 48
scene.cycles.use_denoising = True
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'OPTIX'
    prefs.get_devices()
    for dev in prefs.devices:
        dev.use = (dev.type == 'OPTIX')
    scene.cycles.device = 'GPU'
    print("[v2] Cycles GPU enabled: OPTIX")
except Exception as exc:
    scene.cycles.device = 'CPU'
    print("[v2] Cycles GPU fallback to CPU:", exc)

# Clean warm 3-point desert studio lighting calibrated for #f7f4ed editorial card
for ob in list(scene.objects):
    if ob.type == 'LIGHT':
        bpy.data.objects.remove(ob, do_unlink=True)

def add_area_light(name, loc, power, size, color, target=(0.0, 0.0, 0.85)):
    ldata = bpy.data.lights.new(name, 'AREA')
    ldata.energy = power
    ldata.shape = 'DISK'
    ldata.size = size
    ldata.color = color
    lob = bpy.data.objects.new(name, ldata)
    scene.collection.objects.link(lob)
    lob.location = loc
    lob.rotation_euler = (Vector(target) - lob.location).to_track_quat('-Z', 'Y').to_euler()

add_area_light('Desert_Key',  (-2.2, -3.2, 3.2), 420, 3.2, (1.00, 0.91, 0.78))
add_area_light('Desert_Fill', ( 2.4, -2.1, 1.5), 140, 3.0, (0.86, 0.92, 1.00))
add_area_light('Desert_Rim',  ( 1.6,  1.8, 2.3), 300, 2.2, (1.00, 0.82, 0.60))

# Warm subtle world bounce
if scene.world and scene.world.use_nodes:
    bg = scene.world.node_tree.nodes.get('Background')
    if bg:
        bg.inputs['Color'].default_value = (0.14, 0.13, 0.11, 1.0)
        bg.inputs['Strength'].default_value = 0.65
elif scene.world:
    scene.world.color = (0.14, 0.13, 0.11)

scene.view_settings.view_transform = 'AgX'
try:
    scene.view_settings.look = 'AgX - Medium High Contrast'
except Exception:
    pass
scene.view_settings.exposure = 0.15

scene.render.film_transparent = True
scene.render.resolution_x = 720
scene.render.resolution_y = 900
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'

cam = scene.camera
cam.data.type = 'ORTHO'

def set_cam(pos, target=(0.0, 0.0, 0.70), scale=1.67):
    cam.location = Vector(pos)
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.ortho_scale = scale

def activate_clip_frame(clip_name, frame_num):
    rig.animation_data.action = bpy.data.actions[clip_name]
    body.data.shape_keys.animation_data.action = bpy.data.actions[clip_name + '_Face']
    scene.frame_set(frame_num)
    bpy.context.view_layer.update()

# Render static hero & diagnostic views (Idle frame 1)
activate_clip_frame('Idle', 1)
rendered_files = []

hero_views = [
    ('front',        (0.0, -4.0, 1.10), (0.0, 0.0, 0.70), 1.67),
    ('threequarter', (1.55, -4.0, 1.55), (0.0, 0.0, 0.70), 1.67),
    ('face',         (0.42, -3.0, 1.48), (-0.01, -0.02, 1.23), 0.56),
]
for vname, pos, tgt, sc in hero_views:
    set_cam(pos, tgt, sc)
    out_p = os.path.join(RENDER_DIR, vname + '.png')
    scene.render.filepath = out_p
    bpy.ops.render.render(write_still=True)
    rendered_files.append(out_p)
    if vname == 'threequarter':
        pub_png = os.path.join(PUBLIC_DIR, 'anton-editorial.png')
        bpy.data.images['Render Result'].save_render(filepath=pub_png, scene=scene)
        print("[v2] Saved transparent hero portrait:", pub_png)

# Render 4 key frames of Wave (front-3/4 view so palm, elbow & wrist are crystal clear!)
wave_frames = [
    ('wave_raise',  18, (0.65, -4.0, 1.30), (-0.06, 0.0, 0.76), 1.65),
    ('wave_left',   33, (0.65, -4.0, 1.30), (-0.06, 0.0, 0.76), 1.65),
    ('wave_right',  45, (0.65, -4.0, 1.30), (-0.06, 0.0, 0.76), 1.65),
    ('wave_return', 73, (0.65, -4.0, 1.30), (-0.06, 0.0, 0.76), 1.65),
]
for rname, fnum, pos, tgt, sc in wave_frames:
    activate_clip_frame('Wave', fnum)
    set_cam(pos, tgt, sc)
    out_p = os.path.join(RENDER_DIR, rname + '.png')
    scene.render.filepath = out_p
    bpy.ops.render.render(write_still=True)
    rendered_files.append(out_p)

# Render 5 key frames of QuickDraw (3/4 view from holster/+X side so gun, grip & aim are unmistakable!)
qd_frames = [
    ('qd_lean',    11, (1.75, -3.8, 1.35), (0.04, 0.0, 0.72), 1.65),
    ('qd_grip',    19, (1.75, -3.8, 1.35), (0.04, 0.0, 0.72), 1.65),
    ('qd_shoot',   36, (1.75, -3.8, 1.35), (0.04, -0.04, 0.74), 1.65),
    ('qd_face',    66, (1.20, -3.8, 1.40), (0.02, -0.04, 0.88), 1.35),
    ('qd_holster', 99, (1.75, -3.8, 1.35), (0.04, 0.0, 0.72), 1.65),
]
for rname, fnum, pos, tgt, sc in qd_frames:
    activate_clip_frame('QuickDraw', fnum)
    set_cam(pos, tgt, sc)
    out_p = os.path.join(RENDER_DIR, rname + '.png')
    scene.render.filepath = out_p
    bpy.ops.render.render(write_still=True)
    rendered_files.append(out_p)

# ---------------------------------------------------------------------------
# 12. Write Manifest & Verify Protected Original Hashes (AFTER)
# ---------------------------------------------------------------------------
manifest = {
    'version': 2,
    'source': '../original/original-prepared.blend',
    'model': '/anton/anton-editorial.glb',
    'portrait': '/anton/anton-editorial.png',
    'fps': FPS,
    'shotTimeSec': SHOT_TIME_SEC,
    'muzzleNode': 'revolver_muzzle',
    'muzzleAtShot': {
        'position': [round(x, 4) for x in muzzle_pos_shot],
        'direction': [round(x, 4) for x in muzzle_dir_shot],
    },
    'clips': CLIPS,
    'morphs': [k.name for k in body.data.shape_keys.key_blocks],
    'vertices': len(body.data.vertices),
    'textures': [
        'textures/Anton_Albedo_2K.png',
        'textures/Anton_ORM_2K.png',
        'textures/Anton_Normal_2K.png',
    ],
    'renders': [os.path.basename(p) for p in rendered_files],
}
manifest_path = os.path.join(V2_BASE, 'manifest.json')
with open(manifest_path, 'w', encoding='utf8') as f:
    json.dump(manifest, f, indent=2)

# Verify protected files byte-for-byte unchanged!
protected_hashes_after = {p: hash_file(p) for p in protected_files}
for p, h_before in protected_hashes_before.items():
    assert protected_hashes_after[p] == h_before, f"Protected file modified: {p}"

print("[v2] BUILD COMPLETE. Protected original SHA-256 hashes verified unchanged.")
