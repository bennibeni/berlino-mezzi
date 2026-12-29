# Berlino coi mezzi

Come spostarsi con U-Bahn, S-Bahn, tram e bus tra hotel, casa, centro storico,
stazioni e aeroporto di Berlino.

```powershell
npm install
npm run dev
```

`npm run check` esegue formattazione, lint, test e build. Su Vercel non servono
variabili d'ambiente.

## Come funziona

- **Stima di base**, immediata e senza rete: cammino minimo su
  `src/data/rete.json` (percorrenze e frequenze di un giorno feriale).
- **Orari reali**: `/api/viaggi` e `/api/partenze` interrogano
  `v6.bvg.transport.rest` e, se non risponde, `v6.vbb.transport.rest`. Quando
  arrivano sostituiscono la stima; se entrambi falliscono resta la stima.

Lo stato è nell'indirizzo: `/?da=casa&a=ber&quando=2027-01-12T10:00`.

## Modificare i dati

- Muro: `python scripts/aggiorna_muro.py` riscarica il tracciato del 1989 dal
  Geoportal Berlin (licenza dl-de/zero-2-0) in `src/data/muro.json`.
- Settori: `python scripts/aggiorna_settori.py` (richiede `pip install
shapely`) unisce i quartieri di oggi in `src/data/settori.json`. Va eseguito
  dopo lo script del Muro.
- Sprea: `python scripts/aggiorna_sprea.py`, stessa fonte, in
  `src/data/sprea.json`.
- Luoghi: `src/data/luoghi.js`.
- Cantieri: `src/data/cantieri.js` (agiscono solo sulla stima).
- Rete: `python scripts/aggiorna_rete.py 2026-12-29`, scegliendo un giorno
  feriale senza cantieri. Usa solo la libreria standard di Python.
