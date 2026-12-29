"use client";

import { useEffect, useMemo, useState } from "react";
import Cantieri from "@/components/Cantieri";
import Mappa from "@/components/Mappa";
import Tabellone from "@/components/Tabellone";
import Viaggio from "@/components/Viaggio";
import { CANTIERI } from "@/data/cantieri";
import { GRUPPI, LUOGHI, trovaLuogo } from "@/data/luoghi";
import rete from "@/data/rete.json";
import { pianifica } from "@/lib/pianifica";
import { formatoGiorno } from "@/lib/tempo";

function Targa({ id, etichetta, valore, onCambia }) {
  return (
    <div className="targa relative px-4 pt-2 pb-2.5">
      <label htmlFor={id} className="block text-sm text-[#53635f]">
        {etichetta}
      </label>
      <select id={id} value={valore} onChange={(e) => onCambia(e.target.value)}>
        {GRUPPI.map((g) => (
          <optgroup key={g.id} label={g.nome}>
            {LUOGHI.filter((l) => l.gruppo === g.id).map((l) => (
              <option key={l.id} value={l.id}>
                {l.nome}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <p className="text-base text-[#53635f]">{trovaLuogo(valore).dettaglio}</p>
    </div>
  );
}

export default function Pianificatore({ iniziale, adesso }) {
  const [da, setDa] = useState(iniziale.da);
  const [a, setA] = useState(iniziale.a);
  const [quando, setQuando] = useState(iniziale.quando);
  const [giro, setGiro] = useState(0);
  const [esito, setEsito] = useState(null);
  const [voglioStima, setVoglioStima] = useState(false);
  const [scelta, setScelta] = useState(null);

  const giorno = (quando ?? adesso).slice(0, 10);
  const ora = Number((quando ?? adesso).slice(11, 13));
  const richiesta = `da=${da}&a=${a}${quando ? `&quando=${quando}` : ""}`;
  const chiave = `${richiesta}#${giro}`;

  const stime = useMemo(
    () => pianifica(rete, CANTIERI, trovaLuogo(da), trovaLuogo(a), giorno),
    [da, a, giorno],
  );

  useEffect(() => {
    window.history.replaceState(null, "", `?${richiesta}`);
    const controllo = new AbortController();
    // Un attimo di pausa, per non chiedere a ogni cifra dell'orario digitata.
    const timer = setTimeout(async () => {
      try {
        const risposta = await fetch(`/api/viaggi?${richiesta}`, {
          signal: controllo.signal,
        });
        if (!risposta.ok) throw new Error();
        setEsito({ chiave, ...(await risposta.json()) });
      } catch {
        if (!controllo.signal.aborted) setEsito({ chiave, errore: true });
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      controllo.abort();
    };
  }, [chiave, richiesta]);

  const attuale = esito?.chiave === chiave ? esito : null;
  const reali = attuale?.viaggi?.length ? attuale.viaggi : null;
  const mostraReali = Boolean(reali) && !voglioStima;
  const elenco = mostraReali ? reali : stime;
  const aperto =
    scelta === "nessuno"
      ? null
      : (elenco.find((v) => v.id === scelta) ?? elenco[0]);
  // Con tutte le schede chiuse la mappa continua a mostrare la prima.
  const sullaMappa = aperto ?? elenco[0];

  const cambia = (nuovoDa, nuovoA) => {
    setDa(nuovoDa);
    setA(nuovoA);
    setScelta(null);
  };
  const biglietto =
    trovaLuogo(da).zona === "C" || trovaLuogo(a).zona === "C" ? "ABC" : "AB";

  return (
    <>
      <main className="mx-auto max-w-[1500px] space-y-5 p-3 sm:p-5">
        <Cantieri giorno={giorno} dataScelta={Boolean(quando)} />
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(380px,460px)_minmax(0,1fr)]">
          <div className="space-y-4">
            <header className="piastrelle rounded-md p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <h1 className="font-targa text-3xl leading-tight font-bold">
                  Berlino coi mezzi
                </h1>
                <button
                  type="button"
                  onClick={() => cambia(a, da)}
                  className="h-11 rounded border border-white/50 px-3 font-semibold"
                >
                  <span aria-hidden="true">⇅ </span>Inverti
                </button>
              </div>
              <div className="mt-4 space-y-2.5">
                <Targa
                  id="da"
                  etichetta="Da"
                  valore={da}
                  onCambia={(v) => cambia(v, v === a ? da : a)}
                />
                <Targa
                  id="a"
                  etichetta="A"
                  valore={a}
                  onCambia={(v) => cambia(v === da ? a : da, v)}
                />
              </div>
              <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={!quando}
                    onClick={() => setQuando(null)}
                    className={`h-11 rounded px-3 font-semibold ${quando ? "border border-white/50" : "bg-giallo text-[#14211f]"}`}
                  >
                    Adesso
                  </button>
                  <input
                    type="datetime-local"
                    aria-label="Parti il giorno e all'ora di Berlino"
                    value={quando ?? adesso}
                    onChange={(e) => setQuando(e.target.value || null)}
                    className={`h-11 rounded px-2 [color-scheme:dark] ${quando ? "bg-black/25 outline-2 outline-[#ffd52e]" : "border border-white/50"}`}
                  />
                </div>
              </div>
            </header>

            <section aria-label="Viaggi proposti">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-targa text-2xl font-bold">
                  {mostraReali ? "Orari reali" : "Stima di base"}
                </h2>
                <div className="flex gap-4 text-base">
                  {reali && (
                    <button
                      type="button"
                      className="underline"
                      onClick={() => {
                        setVoglioStima(!voglioStima);
                        setScelta(null);
                      }}
                    >
                      {voglioStima ? "Vedi orari reali" : "Vedi la stima"}
                    </button>
                  )}
                  {attuale && (
                    <button
                      type="button"
                      className="underline"
                      onClick={() => setGiro(giro + 1)}
                    >
                      Aggiorna
                    </button>
                  )}
                </div>
              </div>
              <p className="text-tenue mb-3 text-base" role="status">
                {!attuale ? (
                  <span className="attesa">
                    Cerco gli orari reali, può volerci qualche secondo…
                  </span>
                ) : !reali ? (
                  "Il servizio degli orari non risponde: qui sotto i tempi medi di giorno, senza orari esatti."
                ) : mostraReali ? (
                  `Dati BVG con ritardi e soppressioni.${attuale.scartati ? ` Esclusi ${attuale.scartati} viaggi non percorribili.` : ""}`
                ) : (
                  "Tempi medi di un giorno feriale, attesa compresa."
                )}
                {!mostraReali && (ora < 5 || ora === 23) && (
                  <strong className="text-inchiostro block">
                    Di notte molte linee non circolano: la stima non è
                    affidabile.
                  </strong>
                )}
              </p>
              <ol className="space-y-2.5">
                {elenco.map((v) => (
                  <Viaggio
                    key={v.id}
                    viaggio={v}
                    scelto={v === aperto}
                    onScegli={() => setScelta(v === aperto ? "nessuno" : v.id)}
                  />
                ))}
              </ol>
              <p className="text-tenue mt-3 text-base">
                Serve un biglietto per le zone {biglietto}
                {biglietto === "ABC" && ", perché l'aeroporto è in zona C"}.
              </p>
            </section>
          </div>

          <div className="space-y-5">
            <Mappa
              viaggio={sullaMappa}
              da={da}
              a={a}
              onScegliMeta={(id) => cambia(da, id)}
            />
            <Tabellone luogo={trovaLuogo(da)} />
            <p className="text-tenue text-base">
              Orari dall'API pubblica{" "}
              <a className="underline" href="https://v6.bvg.transport.rest/">
                bvg.transport.rest
              </a>
              . Rete di base rilevata il {formatoGiorno(rete.giorno)}{" "}
              {rete.giorno.slice(0, 4)}. Muro, settori e Sprea:{" "}
              <a
                className="underline"
                href="https://gdi.berlin.de/services/wfs/berlinermauer?service=WFS&request=GetCapabilities"
              >
                Geoportal Berlin
              </a>
              . App indipendente creata da Beni, non collegata a BVG o VBB.
            </p>
          </div>
        </div>
      </main>
      <footer className="projects-footer">
        <a href="https://links-page-bennibeni.vercel.app/">
          <span aria-hidden="true">← </span>All Links
        </a>
      </footer>
    </>
  );
}
