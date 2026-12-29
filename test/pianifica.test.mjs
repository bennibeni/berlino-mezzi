import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CANTIERI } from "../src/data/cantieri.js";
import { LUOGHI, trovaLuogo } from "../src/data/luoghi.js";
import { pianifica } from "../src/lib/pianifica.js";
import { daBerlino, localeBerlino } from "../src/lib/tempo.js";

const rete = JSON.parse(
  readFileSync(new URL("../src/data/rete.json", import.meta.url)),
);
const viaggi = (da, a, giorno = "2026-12-29") =>
  pianifica(rete, CANTIERI, trovaLuogo(da), trovaLuogo(a), giorno);
const linee = (v) => v.tratte.filter((t) => t.linea).map((t) => t.linea);

test("la rete è coerente", () => {
  for (const l of rete.linee) {
    assert.equal(l.fermate.length, l.minuti.length, l.linea);
    assert.equal(l.tratti.length, l.fermate.length - 1, l.linea);
    assert.ok(l.ogni > 0);
    l.minuti.forEach((m, i) => assert.ok(!i || m >= l.minuti[i - 1], l.linea));
  }
  for (const luogo of LUOGHI)
    for (const f of luogo.fermate) assert.ok(rete.fermate[f], luogo.id);
});

test("ogni coppia di luoghi ha una soluzione, anche con i cantieri", () => {
  for (const giorno of ["2026-12-29", "2027-01-12", "2027-02-10"])
    for (const da of LUOGHI)
      for (const a of LUOGHI) {
        if (da === a) continue;
        const v = viaggi(da.id, a.id, giorno);
        assert.ok(v.length, `${da.id} → ${a.id} ${giorno}`);
        for (const x of v) {
          assert.ok(x.minuti > 0 && x.minuti < 110, `${da.id} → ${a.id}`);
          x.tratte.forEach((t, i) => {
            if (i) assert.equal(t.da, x.tratte[i - 1].a);
          });
        }
      }
});

test("da Hauptbahnhof all'aeroporto si prende il FEX, 23 minuti", () => {
  const fex = viaggi("hbf", "ber").find((v) => linee(v).join() === "FEX");
  assert.ok(fex);
  assert.ok(Math.abs(fex.tratte.at(-1).minuti - 23) <= 3);
});

test("la U8 verso sud non si prende a Pankstr. durante il cantiere", () => {
  const sale = (giorno) =>
    viaggi("casa", "alexanderplatz", giorno).some((v) =>
      v.tratte.some(
        (t) =>
          t.linea === "U8" &&
          t.da === "U Pankstr." &&
          t.a === "S+U Alexanderplatz",
      ),
    );
  assert.equal(sale("2026-12-29"), true);
  assert.equal(sale("2027-02-10"), false);
});

test("con il tunnel chiuso spariscono S1, S2, S25 e S26", () => {
  for (const v of viaggi("gesundbrunnen", "brandeburgo", "2027-01-12"))
    for (const l of linee(v))
      assert.ok(!["S1", "S2", "S25", "S26"].includes(l));
});

test("l'ora di Berlino è convertita correttamente, estate e inverno", () => {
  assert.equal(
    daBerlino("2027-01-12T10:00").toISOString(),
    "2027-01-12T09:00:00.000Z",
  );
  assert.equal(
    daBerlino("2027-07-12T10:00").toISOString(),
    "2027-07-12T08:00:00.000Z",
  );
  assert.equal(
    localeBerlino(new Date("2027-07-12T08:00:00Z")),
    "2027-07-12T10:00",
  );
});

test("i luoghi cadono nel settore giusto", () => {
  const settori = JSON.parse(
    readFileSync(new URL("../src/data/settori.json", import.meta.url)),
  );
  const dentro = (y, x, contorni) => {
    let conta = false;
    for (const c of contorni)
      for (let i = 0, j = c.length - 1; i < c.length; j = i++) {
        const [y1, x1] = c[i];
        const [y2, x2] = c[j];
        if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1)
          conta = !conta;
      }
    return conta;
  };
  const attesi = {
    casa: "francese",
    hotel: "francese",
    gesundbrunnen: "francese",
    zoo: "britannico",
    hbf: "britannico",
    reichstag: "britannico",
    alexanderplatz: "sovietico",
    musei: "sovietico",
    hackescher: "sovietico",
    brandeburgo: "sovietico",
    ostbahnhof: "sovietico",
    ber: undefined,
  };
  for (const [id, atteso] of Object.entries(attesi)) {
    const { lat, lon } = trovaLuogo(id);
    const trovati = Object.keys(settori).filter((s) =>
      dentro(lat, lon, settori[s]),
    );
    assert.deepEqual(trovati, atteso ? [atteso] : [], id);
  }
});
