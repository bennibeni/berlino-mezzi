# Berlino coi mezzi

- Next.js (App Router), JavaScript, Tailwind 4. Testi e identificatori in
  italiano.
- `src/lib/pianifica.js` (stima) e `src/lib/bvg.js` (dati reali) producono la
  stessa forma di viaggio: i componenti non distinguono le due fonti se non da
  `fonte`.
- Gli orari dell'utente sono sempre ora di Berlino (`src/lib/tempo.js`).
- `src/data/rete.json` è generato da `scripts/aggiorna_rete.py`: non
  modificarlo a mano.
- Conservare il footer `projects-footer` con link a
  `https://links-page-bennibeni.vercel.app/`.
- Eseguire `npm run check` dopo modifiche sostanziali.
