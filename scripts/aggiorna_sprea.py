"""Scarica la superficie della Sprea e scrive src/data/sprea.json.

Uso:  python scripts/aggiorna_sprea.py

Fonte: Geoportal Berlin, «Gewässerkarte». Oltre alla Sprea c'è il Kupfergraben,
il braccio che chiude l'Isola dei Musei. Ogni linea è un contorno chiuso: le
isole sono contorni interni, da riempire con la regola "evenodd".
"""

from geoportale import scarica, scrivi

NOMI = {"Spree", "Kupfergraben (Spreekanal)"}

contorni = [
    anello
    for e in scarica("gewaesserkarte", "e_gew_gewaesser_fl")
    if e["properties"]["gewname"] in NOMI
    for poligono in e["geometry"]["coordinates"]
    for anello in poligono
]
scrivi("sprea.json", contorni, 4)
