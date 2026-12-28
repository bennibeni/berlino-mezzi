import Linea from "@/components/Linea";
import { coloreLinea, nomeTipo } from "@/lib/linee";
import { formatoDurata, formatoOra } from "@/lib/tempo";

function Ritardo({ tratta }) {
  if (tratta.soppressa)
    return <strong className="text-rosso">corsa soppressa</strong>;
  if (!tratta.reale) return null;
  return tratta.ritardo > 0 ? (
    <span className="text-rosso">+{tratta.ritardo} min</span>
  ) : (
    <span className="text-verde">puntuale</span>
  );
}

function Tratta({ tratta: t }) {
  const mezzo = t.modo === "mezzo";
  return (
    <li className="grid grid-cols-[3.25rem_14px_1fr] gap-x-3">
      <span className="cifre text-tenue pt-px text-right whitespace-nowrap">
        {t.partenza ? formatoOra(t.partenza) : `${t.minuti} min`}
      </span>
      <span
        aria-hidden="true"
        className="mt-1.5 -mb-1.5 justify-self-center"
        style={
          mezzo
            ? { width: 7, background: coloreLinea(t.linea, t.tipo) }
            : {
                width: 4,
                backgroundImage:
                  "radial-gradient(circle, var(--tenue) 2px, transparent 2.5px)",
                backgroundSize: "4px 9px",
              }
        }
      />
      <div className="min-w-0 pb-4">
        <p className="font-semibold">{t.da}</p>
        {mezzo ? (
          <>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
              <Linea linea={t.linea} tipo={t.tipo} />
              <span>
                {nomeTipo(t.tipo)} per {t.verso}
              </span>
            </p>
            <p className="text-tenue flex flex-wrap gap-x-3 text-base">
              <span>
                {t.fermate
                  ? `${t.fermate} ${t.fermate === 1 ? "fermata" : "fermate"}, `
                  : ""}
                {formatoDurata(t.minuti)}
              </span>
              {t.ogni && <span>ogni {t.ogni} min circa</span>}
              {t.binario && <span>binario {t.binario}</span>}
              <Ritardo tratta={t} />
            </p>
            {t.avvisi?.length > 0 && (
              <details className="mt-1 text-base">
                <summary className="underline">
                  {t.avvisi.length === 1
                    ? "1 avviso sulla linea"
                    : `${t.avvisi.length} avvisi sulla linea`}
                </summary>
                <ul lang="de" className="text-tenue mt-1 space-y-2">
                  {t.avvisi.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </details>
            )}
          </>
        ) : (
          <p className="text-tenue text-base">
            A piedi {formatoDurata(t.minuti)}, {t.metri} m
          </p>
        )}
      </div>
    </li>
  );
}

export default function Viaggio({ viaggio: v, scelto, onScegli }) {
  const reale = v.fonte === "reale";
  const mezzi = v.tratte.filter((t) => t.modo === "mezzo");
  const ultima = v.tratte.at(-1);
  return (
    <li
      className={`bg-carta rounded-md border ${scelto ? "border-inchiostro" : "border-riga"}`}
    >
      <button
        type="button"
        aria-expanded={scelto}
        onClick={onScegli}
        className="block w-full rounded-md px-4 py-3 text-left"
      >
        <span className="flex items-baseline justify-between gap-3">
          <span className="cifre font-targa text-2xl font-bold">
            {reale
              ? `${formatoOra(v.partenza)} – ${formatoOra(v.arrivo)}`
              : `circa ${formatoDurata(v.minuti)}`}
          </span>
          {reale && (
            <span className="cifre font-semibold">
              {formatoDurata(v.minuti)}
            </span>
          )}
        </span>
        <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {mezzi.length ? (
            mezzi.map((t, i) => <Linea key={i} linea={t.linea} tipo={t.tipo} />)
          ) : (
            <span className="font-semibold">Tutto a piedi</span>
          )}
          {mezzi.length > 0 && (
            <span className="text-tenue ml-1 text-base">
              {v.cambi === 0
                ? "diretto"
                : `${v.cambi} ${v.cambi === 1 ? "cambio" : "cambi"}`}
              {v.camminata > 0 && `, ${v.camminata} min a piedi`}
            </span>
          )}
        </span>
        {v.impossibile && (
          <span className="text-rosso mt-1 block font-semibold">
            Non percorribile: una corsa è soppressa o la coincidenza salta
          </span>
        )}
      </button>
      {scelto && (
        <ol className="border-riga border-t px-4 pt-4 pb-3">
          {v.tratte.map((t, i) => (
            <Tratta key={i} tratta={t} />
          ))}
          <li className="grid grid-cols-[3.25rem_14px_1fr] gap-x-3">
            <span className="cifre text-tenue text-right">
              {reale && formatoOra(v.arrivo)}
            </span>
            <span
              aria-hidden="true"
              className="border-inchiostro bg-carta mt-1.5 size-3.5 rounded-full border-[3px]"
            />
            <span className="font-semibold">{ultima.a}</span>
          </li>
        </ol>
      )}
    </li>
  );
}
