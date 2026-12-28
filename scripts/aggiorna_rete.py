"""Rigenera src/data/rete.json a partire da corse reali dell'API BVG.

Uso:  python scripts/aggiorna_rete.py 2027-01-26

Conviene un martedì-giovedì senza cantieri: per ogni linea si prende la corsa
più lunga in ciascun senso intorno alle 10, con i suoi minuti e il suo tracciato.
"""

import collections
import json
import math
import pathlib
import sys
import time
import urllib.parse
import urllib.request

API = "https://v6.bvg.transport.rest"
GIORNO = sys.argv[1] if len(sys.argv) > 1 else "2027-01-26"
QUANDO = f"{GIORNO}T10:00:00+01:00"
USCITA = pathlib.Path(__file__).parent.parent / "src" / "data" / "rete.json"

# Area utile: dal nord di Gesundbrunnen all'aeroporto.
SUD, NORD, OVEST, EST = 52.355, 52.575, 13.30, 13.54

# Fermata da cui osservare ogni linea (e contarne le corse in un'ora).
OSSERVATORI = {
    "900100003": "U2 U5 U8 S3 S5 S7 S9 RE1 RE2 RE7 100 200 300 M4 M5",
    "900100020": "S1 S2 S25 S26 FEX RE20 RE3 RE4 RE5 RE8 RB10 M41 M85",
    "900100001": "U6 147",
    "900110011": "S8 S85",
    "900007160": "M13 50",
    "900006102": "M27 255",
    "900003201": "S15 M8 M10 120 142 245",
    "900023201": "U9",
}


def chiedi(percorso, **parametri):
    url = f"{API}{percorso}?{urllib.parse.urlencode(parametri)}"
    for tentativo in range(5):
        try:
            time.sleep(0.7)
            with urllib.request.urlopen(url, timeout=40) as risposta:
                return json.load(risposta)
        except OSError as errore:
            print("  riprovo:", errore)
            time.sleep(3 * (tentativo + 1))
    raise SystemExit(f"API non raggiungibile: {url}")


def semplifica(punti, soglia=0.00012):
    """Douglas-Peucker su coppie [lat, lon]."""
    if len(punti) < 3:
        return punti
    (y1, x1), (y2, x2) = punti[0], punti[-1]
    dx, dy = (x2 - x1) * 0.61, y2 - y1
    norma = math.hypot(dx, dy)
    migliore, indice = 0, 0
    for i in range(1, len(punti) - 1):
        px, py = (punti[i][1] - x1) * 0.61, punti[i][0] - y1
        d = abs(dx * py - dy * px) / norma if norma else math.hypot(px, py)
        if d > migliore:
            migliore, indice = d, i
    if migliore < soglia:
        return [punti[0], punti[-1]]
    return semplifica(punti[: indice + 1], soglia)[:-1] + semplifica(
        punti[indice:], soglia
    )


def minuti(testo):
    from datetime import datetime

    return datetime.fromisoformat(testo).timestamp() / 60


def pulisci(nome):
    for via in (" (Berlin)", " Bhf", " [Gleis 1-8]"):
        nome = nome.replace(via, "")
    return nome


def leggi_corsa(trip_id):
    dati = chiedi(
        "/trips/" + urllib.parse.quote(trip_id, safe=""),
        stopovers="true",
        polyline="true",
        remarks="false",
    )
    corsa = dati.get("trip", dati)
    fermate = [
        s
        for s in corsa["stopovers"]
        if not s.get("cancelled")
        and SUD < s["stop"]["location"]["latitude"] < NORD
        and OVEST < s["stop"]["location"]["longitude"] < EST
    ]
    if len(fermate) < 2:
        return None
    punti = (corsa.get("polyline") or {}).get("features", [])
    tempi, tratti, cursore = [], [], 0
    inizio = minuti(fermate[0].get("plannedDeparture") or fermate[0]["plannedArrival"])
    indici = []
    for s in fermate:
        tempi.append(round(minuti(s.get("plannedArrival") or s["plannedDeparture"]) - inizio))
        trovato = next(
            (
                i
                for i in range(cursore, len(punti))
                if punti[i]["properties"].get("id") == s["stop"]["id"]
            ),
            None,
        )
        indici.append(trovato)
        cursore = trovato if trovato is not None else cursore
    tempi[0] = 0
    for i in range(len(fermate) - 1):
        a, b = indici[i], indici[i + 1]
        intermedi = []
        if a is not None and b is not None:
            coppie = [
                [p["geometry"]["coordinates"][1], p["geometry"]["coordinates"][0]]
                for p in punti[a : b + 1]
            ]
            intermedi = semplifica(coppie)[1:-1]
        tratti.append([[round(y, 5), round(x, 5)] for y, x in intermedi])
    return {"fermate": [s["stop"] for s in fermate], "minuti": tempi, "tratti": tratti}


def stesso_senso(a, b):
    ordine = {f["id"]: i for i, f in enumerate(b["fermate"])}
    comuni = [ordine[f["id"]] for f in a["fermate"] if f["id"] in ordine]
    return len(comuni) > 1 and comuni[-1] > comuni[0]


fermate, linee = {}, []
for osservatorio, elenco in OSSERVATORI.items():
    partenze = chiedi(
        f"/stops/{osservatorio}/departures",
        when=QUANDO,
        duration=60,
        results=700,
        remarks="false",
    )["departures"]
    for nome in elenco.split():
        gruppi = collections.defaultdict(list)
        for p in partenze:
            if p["line"]["name"] == nome and not p.get("cancelled"):
                gruppi[p["direction"]].append(p)
        if not gruppi:
            print("assente:", nome)
            continue
        corse = []
        for direzione, lista in gruppi.items():
            corsa = leggi_corsa(lista[0]["tripId"])
            if corsa:
                corse.append({**corsa, "verso": pulisci(direzione), "corse": len(lista)})
        corse.sort(key=lambda c: -len(c["fermate"]))
        sensi = []
        for corsa in corse:
            gemella = next((s for s in sensi if stesso_senso(corsa, s)), None)
            if gemella:
                gemella["corse"] += corsa["corse"]
            else:
                sensi.append(corsa)
        if len(sensi) == 1:
            # Osservata dal capolinea si vede solo un senso: ricavo il ritorno.
            sola = sensi[0]
            durata = sola["minuti"][-1]
            sensi.append(
                {
                    "fermate": sola["fermate"][::-1],
                    "minuti": [durata - m for m in sola["minuti"][::-1]],
                    "tratti": [t[::-1] for t in sola["tratti"][::-1]],
                    "verso": pulisci(sola["fermate"][0]["name"]),
                    "corse": sola["corse"],
                }
            )
        for corsa in sensi:
            for f in corsa["fermate"]:
                fermate[f["id"]] = [
                    pulisci(f["name"]),
                    round(f["location"]["latitude"], 5),
                    round(f["location"]["longitude"], 5),
                ]
            linee.append(
                {
                    "linea": nome,
                    "tipo": lista[0]["line"]["product"],
                    "verso": corsa["verso"],
                    "ogni": round(60 / corsa["corse"]),
                    "fermate": [f["id"] for f in corsa["fermate"]],
                    "minuti": corsa["minuti"],
                    "tratti": corsa["tratti"],
                }
            )
            print(nome, "→", corsa["verso"], len(corsa["fermate"]), "fermate, ogni", linee[-1]["ogni"], "min")

USCITA.write_text(
    json.dumps(
        {"giorno": GIORNO, "fermate": fermate, "linee": linee},
        ensure_ascii=False,
        separators=(",", ":"),
    )
    + "\n",
    encoding="utf-8",
)
print("Scritto", USCITA, USCITA.stat().st_size // 1024, "KB,", len(fermate), "fermate")
