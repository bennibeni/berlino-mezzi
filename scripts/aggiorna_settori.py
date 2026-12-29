"""Ricostruisce i quattro settori di Berlino e scrive src/data/settori.json.

Uso:  pip install shapely
      python scripts/aggiorna_settori.py

I settori seguivano i distretti: qui si uniscono gli Ortsteile di oggi (Geoportal
Berlin). I confini sono quindi quelli attuali, con una correzione: la parte
occidentale di Staaken, dal 1951 amministrata dalla DDR, si separa lungo il Muro.
"""

import json

import shapely
from shapely.geometry import LineString, shape
from shapely.ops import polygonize

from geoportale import DATI, scarica

SETTORI = {
    "francese": "Borsigwalde Frohnau Gesundbrunnen Heiligensee Hermsdorf Konradshöhe"
    " Lübars Märkisches_Viertel Reinickendorf Tegel Waidmannslust Wedding Wittenau",
    "britannico": "Charlottenburg Charlottenburg-Nord Falkenhagener_Feld Gatow"
    " Grunewald Hakenfelde Halensee Hansaviertel Haselhorst Kladow Moabit"
    " Schmargendorf Siemensstadt Spandau Staaken Tiergarten Westend Wilhelmstadt"
    " Wilmersdorf",
    "americano": "Britz Buckow Dahlem Friedenau Gropiusstadt Kreuzberg Lankwitz"
    " Lichtenrade Lichterfelde Mariendorf Marienfelde Neukölln Nikolassee Rudow"
    " Schlachtensee Schöneberg Steglitz Tempelhof Wannsee Zehlendorf",
}
DI = {n.replace("_", " "): s for s, nomi in SETTORI.items() for n in nomi.split()}
SOGLIA = 20  # metri


def in_metri(g):
    return shapely.transform(g, lambda c: c * [67663.47, 111200])


quartieri = {
    e["properties"]["nam"]: shapely.make_valid(in_metri(shape(e["geometry"])))
    for e in scarica("alkis_ortsteile", "ortsteile")
}
mancanti = set(DI) - set(quartieri)
assert not mancanti, mancanti

gruppi = {"sovietico": []}
for nome, forma in quartieri.items():
    gruppi.setdefault(DI.get(nome, "sovietico"), []).append(forma)

muro = [
    in_metri(LineString([(lon, lat) for lat, lon in t]))
    for t in json.loads((DATI / "muro.json").read_text(encoding="utf-8"))
]
staaken = quartieri["Staaken"]
vicini = [t for t in muro if t.distance(staaken) < 300]
estremi = [shapely.Point(c) for t in vicini for c in (t.coords[0], t.coords[-1])]
# Il tracciato ha piccole interruzioni (valichi, ferrovia): si chiudono.
ponti = [
    LineString([a, b])
    for i, a in enumerate(estremi)
    for b in estremi[i + 1 :]
    if 0 < a.distance(b) < 300
]
taglio = shapely.union_all([staaken.boundary, *vicini, *ponti])
ovest = [
    p
    for p in polygonize(taglio)
    if p.area > 1e4
    and staaken.contains(p.representative_point())
    and p.representative_point().x < staaken.centroid.x
]
gruppi["sovietico"] += ovest

unioni = {s: shapely.union_all(g, grid_size=0.5) for s, g in gruppi.items()}
unioni["britannico"] = unioni["britannico"].difference(shapely.union_all(ovest))

nomi = list(unioni)
semplici = shapely.coverage_simplify([unioni[n] for n in nomi], SOGLIA)
risultato = {}
for nome, forma in zip(nomi, semplici):
    poligoni = [p for p in getattr(forma, "geoms", [forma]) if p.area > 5000]
    risultato[nome] = [
        [[round(y / 111200, 5), round(x / 67663.47, 5)] for x, y in anello.coords]
        for p in poligoni
        for anello in (p.exterior, *p.interiors)
    ]
    print(nome, round(forma.area / 1e6), "km²", len(risultato[nome]), "contorni")

uscita = DATI / "settori.json"
uscita.write_text(json.dumps(risultato, separators=(",", ":")) + "\n", encoding="utf-8")
print(uscita.stat().st_size // 1024, "KB; Staaken ovest:", [round(p.area / 1e6, 1) for p in ovest], "km²")
