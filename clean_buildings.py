import json, uuid, math

LON_M = 104570.0
LAT_M = 111320.0
MIN_AREA_M2 = 50.0     # 过滤 overture 过分割碎片
DEDUP_M = 30.0         # 与校园质心 <30m 判重
CAMPUS_MIN_LAT = 20.035  # 666.geojson 过滤南校区（与 dataClean LAT_THRESHOLD 一致）

def centroid(ring):
    # ring 已闭合（首==尾），去掉末尾重复点
    pts = ring[:-1] if ring[0] == ring[-1] else ring
    sx = sum(p[0] for p in pts)
    sy = sum(p[1] for p in pts)
    return (sx / len(pts), sy / len(pts))

def ring_area_m2(ring):
    # 鞋带公式（度²）→ 米²
    n = len(ring)
    s = 0.0
    for i in range(n - 1):
        x1, y1 = ring[i]
        x2, y2 = ring[i + 1]
        s += x1 * y2 - x2 * y1
    return abs(s) / 2.0 * LON_M * LAT_M

def dist_m(a, b):
    dx = (a[0] - b[0]) * LON_M * math.cos(math.radians(20.05))
    dy = (a[1] - b[1]) * LAT_M
    return math.hypot(dx, dy)

# 1. 校园 94 栋
campus = json.load(open('public/data/666.geojson', encoding='utf-8'))
campus_feats = [
    f for f in campus['features']
    if centroid(f['geometry']['coordinates'][0])[1] >= CAMPUS_MIN_LAT
]
campus_centroids = [centroid(f['geometry']['coordinates'][0]) for f in campus_feats]

# 2. overture
ov = json.load(open('public/data/_overture_haikou.geojson', encoding='utf-8'))
out = []
sk_frag = sk_dedup = sk_geom = 0

for f in ov['features']:
    g = f.get('geometry', {})
    gtype = g.get('type')
    if gtype == 'Polygon':
        rings = [g['coordinates'][0]]
    elif gtype == 'MultiPolygon':
        # 每个 part 是 [外环, 洞...]，只取外环，选面积最大的
        rings = [poly[0] for poly in g['coordinates'] if poly]
        if not rings:
            sk_geom += 1; continue
        rings = [max(rings, key=ring_area_m2)]
    else:
        sk_geom += 1; continue

    ring = rings[0]
    if len(ring) < 4:
        sk_geom += 1; continue
    if ring[0] != ring[-1]:
        ring = ring + [ring[0]]

    if ring_area_m2(ring) < MIN_AREA_M2:
        sk_frag += 1; continue
    c = centroid(ring)
    if any(dist_m(c, cc) < DEDUP_M for cc in campus_centroids):
        sk_dedup += 1; continue

    out.append({
        'type': 'Feature',
        'properties': {'@id': 'overture/' + str(uuid.uuid4()), 'name': None, 'building': 'yes'},
        'geometry': {'type': 'Polygon', 'coordinates': [ring]},
    })

final = {'type': 'FeatureCollection', 'features': campus_feats + out}
json.dump(final, open('public/data/buildings_merged.geojson', 'w', encoding='utf-8'), ensure_ascii=False)

print('campus:', len(campus_feats))
print('overture kept:', len(out))
print('skipped fragment:', sk_frag)
print('skipped dedup:', sk_dedup)
print('skipped geom:', sk_geom)
print('TOTAL:', len(campus_feats) + len(out))
