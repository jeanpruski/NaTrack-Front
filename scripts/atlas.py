"""Build the two static indexes. Run from the repository root, offline.

python3 scripts/atlas.py cities1000.zip ne_50m_admin_0_countries.geojson
Sources and attribution in public/atlas/SOURCES.txt.
"""
import json
import sys
import zipfile
from pathlib import Path

dest = Path("public/atlas")
dest.mkdir(exist_ok=True)
with zipfile.ZipFile(sys.argv[1]) as archive:
    towns = []
    for line in archive.open("cities1000.txt"):
        row = line.decode("utf8").strip("\n").split("\t")
        if row[7] not in {"PPL", "PPLA", "PPLA2", "PPLA3", "PPLA4", "PPLC", "PPLX"} or not row[8]:
            continue
        lat, lon = (round(float(x) * 1000) for x in row[4:6])
        # Codes régionaux minuscules pour les quartiers, exclus des totaux par ville.
        code = row[8].lower() if row[7] == "PPLX" else row[8]
        towns.append((lat, lon, code, row[1], int(row[14] or 0)))
with (dest / "towns-v1.txt").open("w", encoding="utf8") as file:
    for lat, lon, code, name, population in sorted(towns):
        file.write(f"{lat}\t{lon}\t{code}\t{name}\t{population}\n")

# Fond indépendant des tracés. Garder les îles et alléger les contours.
outlines = []
for feature in json.loads(Path(sys.argv[2]).read_text())["features"]:
    geom = feature["geometry"]
    polygons = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
    for rings in polygons:
        points = []
        for x, y in rings[0]:
            point = [round(y, 3), round(x, 3)]
            if not points or max(abs(point[i] - points[-1][i]) for i in [0, 1]) >= 0.035:
                points.append(point)
        if len(points) > 2:
            outlines.append(points)
(dest / "world-v1.json").write_text(json.dumps(outlines, separators=(",", ":")) + "\n")
