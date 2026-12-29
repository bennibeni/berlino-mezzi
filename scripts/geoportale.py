"""Funzioni comuni agli script che leggono il Geoportal Berlin.

Licenza dei dati: Datenlizenz Deutschland - Zero - Version 2.0.
"""

import json
import math
import pathlib
import urllib.parse
import urllib.request

DATI = pathlib.Path(__file__).parent.parent / "src" / "data"


def scarica(servizio, livello):
    """Restituisce gli elementi GeoJSON di un livello WFS, in [lon, lat]."""
    parametri = urllib.parse.urlencode(
        {
            "service": "WFS",
            "version": "2.0.0",
            "request": "GetFeature",
            "typeNames": f"{servizio}:{livello}",
            "srsName": "EPSG:4326",
            "outputFormat": "application/json",
        }
    )
    url = f"https://gdi.berlin.de/services/wfs/{servizio}?{parametri}"
    with urllib.request.urlopen(url, timeout=120) as risposta:
        return json.load(risposta)["features"]


def piano(p):
    return p[0] * 67663.47, p[1] * 111200


def distanza(a, b):
    return math.dist(piano(a), piano(b))


def semplifica(punti, soglia):
    """Douglas-Peucker, con la soglia in metri."""
    if len(punti) < 3:
        return punti
    (x1, y1), (x2, y2) = piano(punti[0]), piano(punti[-1])
    dx, dy = x2 - x1, y2 - y1
    norma = math.hypot(dx, dy)
    scarti = []
    for p in punti[1:-1]:
        x, y = piano(p)
        scarti.append(
            abs(dx * (y - y1) - dy * (x - x1)) / norma
            if norma
            else math.hypot(x - x1, y - y1)
        )
    massimo = max(scarti)
    if massimo < soglia:
        return [punti[0], punti[-1]]
    i = scarti.index(massimo) + 1
    return semplifica(punti[: i + 1], soglia)[:-1] + semplifica(
        punti[i:], soglia
    )


def scrivi(nome, linee, soglia):
    """Salva le linee semplificate; come in rete.json le coppie sono [lat, lon]."""
    risultato = [
        [[round(lat, 5), round(lon, 5)] for lon, lat in semplifica(linea, soglia)]
        for linea in linee
    ]
    uscita = DATI / nome
    uscita.write_text(
        json.dumps(risultato, separators=(",", ":")) + "\n", encoding="utf-8"
    )
    punti = sum(map(len, risultato))
    print(f"{nome}: {len(risultato)} linee, {punti} punti, {uscita.stat().st_size // 1024} KB")
