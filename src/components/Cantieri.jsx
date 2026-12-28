import Linea from "@/components/Linea";
import { CANTIERI } from "@/data/cantieri";

const giorniTra = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

function stato(cantiere, giorno, dataScelta) {
  if (cantiere.dal <= giorno)
    return {
      attivo: true,
      testo: dataScelta ? "Attivo nella data scelta" : "In corso",
    };
  const n = giorniTra(giorno, cantiere.dal);
  const quando = n === 1 ? "1 giorno" : `${n} giorni`;
  return {
    attivo: false,
    testo: dataScelta
      ? `Inizia ${quando} dopo la data scelta`
      : n === 1
        ? "Inizia domani"
        : `Inizia tra ${quando}`,
  };
}

export default function Cantieri({ giorno, dataScelta }) {
  const visibili = CANTIERI.filter((c) => c.al >= giorno);
  if (!visibili.length) return null;
  return (
    <section
      aria-labelledby="titolo-cantieri"
      className="bg-giallo overflow-hidden rounded-md text-[#14211f]"
    >
      <div className="transenna" aria-hidden="true" />
      <div className="px-4 pt-3 pb-4 sm:px-5">
        <h2
          id="titolo-cantieri"
          className="font-targa text-2xl leading-tight font-bold sm:text-3xl"
        >
          Attenzione ai cantieri
        </h2>
        <ul className="mt-3 grid gap-3 lg:grid-cols-2">
          {visibili.map((c) => {
            const s = stato(c, giorno, dataScelta);
            return (
              <li key={c.id} className="rounded bg-white px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-targa text-2xl leading-tight font-bold">
                    {c.periodo}
                  </p>
                  <span
                    className={`rounded px-2 py-0.5 text-base font-semibold ${s.attivo ? "bg-[#b3261e] text-white" : "bg-[#14211f] text-white"}`}
                  >
                    {s.testo}
                  </span>
                </div>
                <h3 className="mt-2 flex flex-wrap items-center gap-1.5 text-lg leading-snug font-bold">
                  {c.avviso.map(([linea, tipo]) => (
                    <Linea key={linea} linea={linea} tipo={tipo} />
                  ))}
                  <span className="ml-0.5">{c.titolo}</span>
                </h3>
                <p className="mt-1">{c.testo}</p>
                <p className="mt-1.5">
                  <strong>In alternativa:</strong> {c.alternativa}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
