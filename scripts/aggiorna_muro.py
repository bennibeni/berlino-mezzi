"""Scarica il tracciato del Muro (1989) e scrive src/data/muro.json.

Uso:  python scripts/aggiorna_muro.py

Fonte: Geoportal Berlin, «Berliner Mauer», livello Grenzmauer (il muro verso
Berlino Ovest).
"""

from geoportale import distanza, scarica, scrivi

GIUNZIONE = 15  # metri entro cui due spezzoni sono lo stesso tratto


def unisci(tratti):
    tratti = [list(t) for t in tratti]
    i = 0
    while i < len(tratti):
        for j in range(len(tratti)):
            if i == j:
                continue
            a, b = tratti[i], tratti[j]
            unito = next(
                (
                    x + y
                    for x in (a, a[::-1])
                    for y in (b, b[::-1])
                    if distanza(x[-1], y[0]) <= GIUNZIONE
                ),
                None,
            )
            if unito:
                tratti[i] = unito
                del tratti[j]
                i = 0
                break
        else:
            i += 1
    return tratti


elementi = scarica("berlinermauer", "a_grenzmauer")
scrivi("muro.json", unisci(e["geometry"]["coordinates"] for e in elementi), 6)
