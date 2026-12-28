// Pianificatore di base: cammino minimo sulla rete salvata in rete.json.
// Non conosce gli orari, solo tempi di percorrenza e frequenze diurne: l'attesa
// a una fermata vale metà della frequenza della linea.

const PASSO = 73; // metri al minuto
const TORTUOSITA = 1.25; // strada reale rispetto alla linea d'aria
const RAGGIO_LUOGO = 1000; // metri in linea d'aria tra luogo e fermata
const RAGGIO_CAMBIO = 320;
const TEMPO_CAMBIO = 2;
const PESO_SALITA = 4; // minuti "percepiti" in più per ogni mezzo preso
const SOLO_PIEDI_MAX = 2000;

// All'inizio si esce sapendo l'orario, quindi per le linee rare si aspetta
// meno di metà della frequenza; a un cambio no.
const attesaIniziale = (ogni) => Math.min(ogni / 2, Math.max(8, ogni / 4));

export function metri(a, b) {
  const dy = (a[0] - b[0]) * 111200;
  const dx = (a[1] - b[1]) * 111200 * Math.cos((a[0] * Math.PI) / 180);
  return Math.hypot(dx, dy);
}

const cammino = (m) => Math.ceil((m * TORTUOSITA) / PASSO);

export const cantieriAttivi = (cantieri, giorno) =>
  cantieri.filter((c) => c.dal <= giorno && giorno <= c.al);

/** Toglie dalla rete ciò che i cantieri del giorno rendono inutilizzabile. */
export function applicaCantieri(linee, attivi) {
  let risultato = linee;
  for (const c of attivi) {
    if (c.linee)
      risultato = risultato.filter((l) => !c.linee.includes(l.linea));
    if (c.salta) {
      risultato = risultato.map((l) => {
        if (l.linea !== c.salta.linea) return l;
        const posti = c.salta.fermate.map((f) => l.fermate.indexOf(f));
        if (!posti.every((p, i) => p >= 0 && (i === 0 || p > posti[i - 1])))
          return l;
        return { ...l, chiuse: new Set(c.salta.fermate) };
      });
    }
  }
  return risultato;
}

class Coda {
  #v = [];
  get vuota() {
    return this.#v.length === 0;
  }
  aggiungi(costo, nodo) {
    const v = this.#v;
    let i = v.push([costo, nodo]) - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (v[p][0] <= v[i][0]) break;
      [v[p], v[i]] = [v[i], v[p]];
      i = p;
    }
  }
  togli() {
    const v = this.#v;
    const primo = v[0];
    const ultimo = v.pop();
    if (v.length) {
      v[0] = ultimo;
      for (let i = 0; ;) {
        let m = i;
        for (const f of [2 * i + 1, 2 * i + 2])
          if (f < v.length && v[f][0] < v[m][0]) m = f;
        if (m === i) break;
        [v[m], v[i]] = [v[i], v[m]];
        i = m;
      }
    }
    return primo;
  }
}

const memorieVicini = new WeakMap();

function preparaRete(rete, linee) {
  const salite = new Map();
  linee.forEach((l, li) =>
    l.fermate.forEach((f, i) => {
      if (i === l.fermate.length - 1 || l.chiuse?.has(f)) return;
      if (!salite.has(f)) salite.set(f, []);
      salite.get(f).push([li, i]);
    }),
  );
  if (!memorieVicini.has(rete)) memorieVicini.set(rete, new Map());
  return { rete, linee, salite, vicini: memorieVicini.get(rete) };
}

function vicini(contesto, id) {
  const { rete, vicini: memoria } = contesto;
  if (!memoria.has(id)) {
    const qui = rete.fermate[id].slice(1);
    memoria.set(
      id,
      Object.entries(rete.fermate)
        .map(([f, v]) => [f, metri(qui, v.slice(1))])
        .filter(([f, m]) => f !== id && m <= RAGGIO_CAMBIO),
    );
  }
  return memoria.get(id);
}

// Nodi: "F|id" fermata prima di salire, "f|id" fermata dopo il primo mezzo,
// "s|linea|indice" appena saliti, "m|linea|indice" in viaggio, "fine".
function cerca(contesto, da, a, vietate) {
  const { rete, linee, salite } = contesto;
  const partenza = [da.lat, da.lon];
  const arrivo = [a.lat, a.lon];
  const costi = new Map();
  const origine = new Map();
  const coda = new Coda();

  const prova = (nodo, costo, prima, passo) => {
    if (costo < (costi.get(nodo) ?? Infinity)) {
      costi.set(nodo, costo);
      origine.set(nodo, [prima, passo]);
      coda.aggiungi(costo, nodo);
    }
  };

  for (const [id, [, lat, lon]] of Object.entries(rete.fermate)) {
    const m = metri(partenza, [lat, lon]);
    if (da.fermata === id) prova(`F|${id}`, 0, null, null);
    else if (m <= (da.fermata ? RAGGIO_CAMBIO : RAGGIO_LUOGO))
      prova(`F|${id}`, cammino(m), null, { piedi: m, a: id });
  }

  while (!coda.vuota) {
    const [costo, nodo] = coda.togli();
    if (costo > costi.get(nodo)) continue;
    if (nodo === "fine") break;
    const [tipo, x, y] = nodo.split("|");

    if (tipo === "s" || tipo === "m") {
      const l = linee[x];
      const i = Number(y);
      if (i + 1 < l.fermate.length)
        prova(`m|${x}|${i + 1}`, costo + l.minuti[i + 1] - l.minuti[i], nodo, {
          avanti: true,
        });
      if (tipo === "m" && !l.chiuse?.has(l.fermate[i]))
        prova(`f|${l.fermate[i]}`, costo, nodo, { scendi: true });
      continue;
    }

    const primo = tipo === "F";
    for (const [li, i] of salite.get(x) ?? []) {
      const l = linee[li];
      if (vietate.has(l.linea)) continue;
      const attesa = primo ? attesaIniziale(l.ogni) : l.ogni / 2 + TEMPO_CAMBIO;
      prova(`s|${li}|${i}`, costo + attesa + PESO_SALITA, nodo, {
        sali: attesa,
      });
    }
    if (!primo) {
      const qui = rete.fermate[x].slice(1);
      const m = metri(qui, arrivo);
      if (a.fermata === x) prova("fine", costo, nodo, null);
      else if (m <= (a.fermata ? RAGGIO_CAMBIO : RAGGIO_LUOGO))
        prova("fine", costo + cammino(m), nodo, { piedi: m });
      for (const [f, d] of vicini(contesto, x))
        prova(`f|${f}`, costo + cammino(d), nodo, { piedi: d, a: f });
    }
  }

  if (!origine.has("fine")) return null;
  const passi = [];
  for (let nodo = "fine"; nodo;) {
    const [prima, passo] = origine.get(nodo);
    passi.unshift([nodo, passo, prima]);
    nodo = prima;
  }
  return componi(contesto, da, a, passi);
}

export function percorsoLinea(rete, l, inizio, fine) {
  const punti = [];
  for (let i = inizio; i <= fine; i++) {
    punti.push(rete.fermate[l.fermate[i]].slice(1));
    if (i < fine) punti.push(...l.tratti[i]);
  }
  return punti;
}

function componi({ rete, linee }, da, a, passi) {
  const tratte = [];
  let luogo = { nome: da.nome, punto: [da.lat, da.lon] };
  let salita = null;
  let totale = 0;

  const aPiedi = (m, meta) => {
    const minuti = cammino(m);
    totale += minuti;
    if (minuti > 0)
      tratte.push({
        modo: "piedi",
        da: luogo.nome,
        a: meta.nome,
        minuti,
        metri: Math.round((m * TORTUOSITA) / 10) * 10,
        percorso: [luogo.punto, meta.punto],
      });
    luogo = meta;
  };
  const fermata = (id) => ({
    nome: rete.fermate[id][0],
    punto: rete.fermate[id].slice(1),
  });

  for (const [nodo, passo] of passi) {
    if (!passo) continue;
    if (passo.piedi !== undefined)
      aPiedi(
        passo.piedi,
        passo.a ? fermata(passo.a) : { nome: a.nome, punto: [a.lat, a.lon] },
      );
    else if (passo.sali !== undefined) {
      const [, li, i] = nodo.split("|");
      salita = { l: linee[li], i: Number(i), fine: Number(i) };
      salita.attesa = passo.sali;
      totale += passo.sali;
    } else if (passo.avanti) salita.fine++;
    else if (passo.scendi) {
      const { l, i, fine, attesa } = salita;
      const minuti = l.minuti[fine] - l.minuti[i];
      totale += minuti;
      const meta = fermata(l.fermate[fine]);
      tratte.push({
        modo: "mezzo",
        linea: l.linea,
        tipo: l.tipo,
        verso: l.verso,
        da: rete.fermate[l.fermate[i]][0],
        a: meta.nome,
        minuti,
        attesa: Math.round(attesa),
        ogni: l.ogni,
        fermate: fine - i,
        percorso: percorsoLinea(rete, l, i, fine),
      });
      luogo = meta;
    }
  }
  return riassumi(tratte, Math.round(totale), "stima");
}

export function riassumi(tratte, minuti, fonte) {
  const mezzi = tratte.filter((t) => t.modo === "mezzo");
  return {
    id: `${fonte}-${mezzi.map((t) => `${t.linea}:${t.da}`).join("-") || "piedi"}`,
    fonte,
    minuti,
    cambi: Math.max(0, mezzi.length - 1),
    camminata: tratte
      .filter((t) => t.modo === "piedi")
      .reduce((s, t) => s + t.minuti, 0),
    tratte,
  };
}

/** Fino a `massimo` alternative da `da` ad `a`, dalla più rapida. */
export function pianifica(rete, cantieri, da, a, giorno, massimo = 4) {
  if (!da || !a || da.id === a.id) return [];
  const linee = applicaCantieri(rete.linee, cantieriAttivi(cantieri, giorno));
  const contesto = preparaRete(rete, linee);
  const trovati = new Map();
  const provate = new Set();
  const daProvare = [[]];

  // Ogni soluzione suggerisce le successive: la si ricalcola vietando, una alla
  // volta, le linee che usa.
  while (daProvare.length && provate.size < 14) {
    const vietate = daProvare.shift();
    const chiave = [...vietate].sort().join();
    if (provate.has(chiave)) continue;
    provate.add(chiave);
    const v = cerca(contesto, da, a, new Set(vietate));
    if (!v) continue;
    const usate = v.tratte.filter((t) => t.linea).map((t) => t.linea);
    const firma = usate.join(">");
    if (!trovati.has(firma)) trovati.set(firma, v);
    for (const l of usate) daProvare.push([...vietate, l]);
  }

  const distanza = metri([da.lat, da.lon], [a.lat, a.lon]);
  if (distanza <= SOLO_PIEDI_MAX) {
    const minuti = cammino(distanza);
    trovati.set(
      "piedi",
      riassumi(
        [
          {
            modo: "piedi",
            da: da.nome,
            a: a.nome,
            minuti,
            metri: Math.round((distanza * TORTUOSITA) / 10) * 10,
            percorso: [
              [da.lat, da.lon],
              [a.lat, a.lon],
            ],
          },
        ],
        minuti,
        "stima",
      ),
    );
  }

  const ordinati = [...trovati.values()].sort(
    (x, y) => x.minuti + 3 * x.cambi - (y.minuti + 3 * y.cambi),
  );
  const limite = (ordinati[0]?.minuti ?? 0) * 1.6 + 6;
  return ordinati.filter((v) => v.minuti <= limite).slice(0, massimo);
}
