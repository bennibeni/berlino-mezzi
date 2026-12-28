"use client";

import { useEffect, useState } from "react";
import Linea from "@/components/Linea";

const OGNI = 45_000;

export default function Tabellone({ luogo }) {
  const [esito, setEsito] = useState(null);

  useEffect(() => {
    const controllo = new AbortController();
    const leggi = async () => {
      if (document.hidden) return;
      try {
        const risposta = await fetch(`/api/partenze?luogo=${luogo.id}`, {
          signal: controllo.signal,
        });
        if (!risposta.ok) throw new Error();
        const { fermate } = await risposta.json();
        setEsito({ luogo: luogo.id, fermate, letto: Date.now() });
      } catch {
        if (!controllo.signal.aborted)
          setEsito((prima) =>
            prima?.luogo === luogo.id && prima.fermate
              ? prima
              : { luogo: luogo.id, errore: true },
          );
      }
    };
    leggi();
    const orologio = setInterval(leggi, OGNI);
    return () => {
      controllo.abort();
      clearInterval(orologio);
    };
  }, [luogo.id]);

  const attuale = esito?.luogo === luogo.id ? esito : null;
  return (
    <section className="rounded-md bg-[#111817] px-4 py-4 text-[#f3f6f5] sm:px-5">
      <h2 className="font-targa text-2xl font-bold">
        Prossime partenze da {luogo.nome}
      </h2>
      {!attuale && (
        <p className="attesa mt-2 text-[#ffd52e]" role="status">
          Leggo il tabellone…
        </p>
      )}
      {attuale?.errore && (
        <p className="mt-2 text-[#ffd52e]" role="status">
          Il servizio degli orari non risponde. Riprovo tra poco.
        </p>
      )}
      {attuale?.fermate && (
        <div className="mt-3 grid gap-x-8 gap-y-5 md:grid-cols-[repeat(auto-fit,minmax(270px,1fr))]">
          {attuale.fermate.map((f) => (
            <div key={f.id} className="min-w-0">
              <h3 className="border-b border-white/25 pb-1 font-semibold">
                {f.nome}
              </h3>
              {f.partenze.length === 0 && (
                <p className="mt-2 text-white/70">
                  Nessuna partenza nei prossimi 40 minuti.
                </p>
              )}
              <ul className="mt-2 space-y-1.5">
                {f.partenze.map((p, i) => {
                  const tra = Math.max(
                    0,
                    Math.round((Date.parse(p.quando) - attuale.letto) / 60000),
                  );
                  return (
                    <li
                      key={`${p.id}-${i}`}
                      className="grid grid-cols-[3rem_1fr_auto] items-baseline gap-2"
                    >
                      <Linea linea={p.linea} tipo={p.tipo} />
                      <span
                        className={`truncate ${p.soppressa ? "text-white/60 line-through" : ""}`}
                      >
                        {p.verso}
                      </span>
                      <span className="cifre font-semibold text-[#ffd52e]">
                        {p.soppressa
                          ? "soppressa"
                          : tra === 0
                            ? "ora"
                            : `${tra} min`}
                        {!p.soppressa && p.ritardo > 0 && (
                          <span className="ml-1.5 text-sm font-normal text-[#ffab9f]">
                            (+{p.ritardo})
                          </span>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
