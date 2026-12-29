"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { LUOGHI } from "@/data/luoghi";
import muro from "@/data/muro.json";
import rete from "@/data/rete.json";
import settori from "@/data/settori.json";
import sprea from "@/data/sprea.json";
import { coloreLinea } from "@/lib/linee";
import { percorsoLinea } from "@/lib/pianifica";

// Coordinate in chilometri rispetto ad Alexanderplatz, y verso il basso.
// KM_LON è 111.2 * cos(52.52°) scritto per esteso: Math.cos può dare un'ultima
// cifra diversa in Node e nel browser, e l'idratazione di React fallirebbe.
const KM_LON = 67.66347;
const proietta = ([lat, lon]) => [
  (lon - 13.41127) * KM_LON,
  (52.52151 - lat) * 111.2,
];
const traccia = (punti) =>
  "M" +
  punti
    .map((p) =>
      proietta(p)
        .map((n) => n.toFixed(3))
        .join(" "),
    )
    .join("L");

const SPESSORI = { suburban: 3.5, subway: 2.5, tram: 1.2, regional: 1.6 };
const SFONDO = Object.values(
  Object.fromEntries(
    rete.linee
      .filter(
        (l) => SPESSORI[l.tipo] && (l.tipo !== "regional" || l.linea === "FEX"),
      )
      .map((l) => [
        l.linea,
        {
          linea: l.linea,
          spessore: SPESSORI[l.tipo],
          d: traccia(percorsoLinea(rete, l, 0, l.fermate.length - 1)),
        },
      ]),
  ),
);
const MURO = muro.map(traccia).join("");
const SPREA = sprea.map(traccia).join("Z") + "Z";
const SETTORI = [
  ["francese", "Francese"],
  ["britannico", "Britannico"],
  ["americano", "Americano"],
  ["sovietico", "Sovietico"],
].map(([id, nome]) => ({
  id,
  nome,
  d: settori[id].map(traccia).join("Z") + "Z",
}));
const POSTI = LUOGHI.map((l) => {
  const [x, y] = proietta([l.lat, l.lon]);
  return { ...l, x, y };
});

const limita = (w) => Math.min(60, Math.max(0.8, w));

/** Vista { x, y, w } (centro e larghezza in km) che contiene i punti. */
function inquadra(punti, misura) {
  const xs = punti.map((p) => p[0]);
  const ys = punti.map((p) => p[1]);
  const [x1, x2] = [Math.min(...xs), Math.max(...xs)];
  const [y1, y2] = [Math.min(...ys), Math.max(...ys)];
  const libero = { w: misura.w - 150, h: misura.h - 90 };
  const scala = Math.max(
    (x2 - x1) / libero.w,
    (y2 - y1) / libero.h,
    1.4 / misura.w,
  );
  return { x: (x1 + x2) / 2, y: (y1 + y2) / 2, w: scala * misura.w };
}

function etichette(vista, misura, estremi) {
  const k = misura.w / vista.w;
  const occupati = POSTI.map((p) => {
    const cx = (p.x - vista.x) * k;
    const cy = (p.y - vista.y) * k;
    return [cx - 7, cy - 7, cx + 7, cy + 7];
  });
  const ordine = [...POSTI].sort(
    (a, b) => estremi.includes(b.id) - estremi.includes(a.id),
  );
  const scelte = new Map();
  for (const p of ordine) {
    const forte = estremi.includes(p.id);
    const largo = p.nome.length * (forte ? 7.6 : 6.3) + 10;
    const alto = forte ? 22 : 18;
    const cx = (p.x - vista.x) * k;
    const cy = (p.y - vista.y) * k;
    const mio = POSTI.indexOf(POSTI.find((q) => q.id === p.id));
    const prove = [
      [cx + 12, cy - alto / 2],
      [cx - 12 - largo, cy - alto / 2],
      [cx - largo / 2, cy - 12 - alto],
      [cx - largo / 2, cy + 12],
    ];
    for (const [x, y] of prove) {
      const r = [x, y, x + largo, y + alto];
      const urta = occupati.some(
        (o, i) =>
          i !== mio && r[0] < o[2] && r[2] > o[0] && r[1] < o[3] && r[3] > o[1],
      );
      const fuori =
        r[0] < -misura.w / 2 + 4 ||
        r[2] > misura.w / 2 - 4 ||
        r[1] < -misura.h / 2 + 4 ||
        r[3] > misura.h / 2 - 4;
      if (!urta && !fuori) {
        occupati.push(r);
        scelte.set(p.id, { x, y, largo, alto, forte });
        break;
      }
    }
  }
  return scelte;
}

function Interruttore({ attivo, onCambia, children }) {
  return (
    <label className="flex min-h-9 cursor-pointer items-center gap-2">
      <input
        type="checkbox"
        checked={attivo}
        onChange={(e) => onCambia(e.target.checked)}
        className="accent-tile size-4"
      />
      {children}
    </label>
  );
}

export default function Mappa({ viaggio, da, a, onScegliMeta }) {
  const contenitore = useRef(null);
  const [misura, setMisura] = useState({ w: 800, h: 520 });
  const [spostata, setSpostata] = useState(null);
  const [conMuro, setConMuro] = useState(true);
  const [conSettori, setConSettori] = useState(true);
  const [animata, setAnimata] = useState(null);
  const presa = useRef(null);
  const ultima = useRef(null);

  useEffect(() => {
    const osserva = new ResizeObserver(([e]) =>
      setMisura({ w: e.contentRect.width, h: e.contentRect.height }),
    );
    osserva.observe(contenitore.current);
    return () => osserva.disconnect();
  }, []);

  const meta = useMemo(() => {
    const punti = (viaggio?.tratte ?? [])
      .flatMap((t) => t.percorso)
      .map(proietta);
    for (const id of [da, a]) {
      const p = POSTI.find((q) => q.id === id);
      punti.push([p.x, p.y]);
    }
    return inquadra(punti, misura);
  }, [viaggio, da, a, misura]);

  // Scivola dalla vista precedente a quella del nuovo viaggio.
  useEffect(() => {
    const inizio = ultima.current;
    ultima.current = meta;
    if (
      !inizio ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const t0 = performance.now();
    let id = requestAnimationFrame(function passo(t) {
      const p = Math.min(1, (t - t0) / 450);
      const e = 1 - (1 - p) ** 3;
      const misto = (c) => inizio[c] + (meta[c] - inizio[c]) * e;
      setAnimata(
        p < 1 ? { meta, x: misto("x"), y: misto("y"), w: misto("w") } : null,
      );
      if (p < 1) id = requestAnimationFrame(passo);
    });
    return () => cancelAnimationFrame(id);
  }, [meta]);

  const vista =
    spostata?.meta === meta
      ? spostata
      : animata?.meta === meta
        ? animata
        : meta;
  const u = vista.w / misura.w; // km per pixel
  const h = misura.h * u;
  const nomi = etichette(vista, misura, [da, a]);

  // Partenza e arrivo si disegnano per ultimi, sopra i luoghi vicini.
  const ordinati = POSTI.toSorted(
    (p, q) => [da, a].includes(p.id) - [da, a].includes(q.id),
  );

  const muovi = (x, y, w) => setSpostata({ meta, x, y, w });
  const zoom = (f) => muovi(vista.x, vista.y, limita(vista.w * f));

  // Rotellina: ingrandisce attorno al puntatore. React registra gli eventi
  // `wheel` come passivi, quindi per fermare lo scorrimento della pagina
  // l'ascoltatore va aggiunto a mano.
  const { x: vx, y: vy, w: vw } = vista;
  useEffect(() => {
    const elemento = contenitore.current;
    const rotella = (e) => {
      e.preventDefault();
      const riquadro = elemento.getBoundingClientRect();
      const dx = e.clientX - riquadro.left - riquadro.width / 2;
      const dy = e.clientY - riquadro.top - riquadro.height / 2;
      const passo = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
      const fattore = Math.exp(Math.max(-240, Math.min(240, passo)) * 0.0016);
      setSpostata((prima) => {
        const v = prima?.meta === meta ? prima : { x: vx, y: vy, w: vw };
        const w = limita(v.w * fattore);
        const scarto = (v.w - w) / misura.w;
        return { meta, x: v.x + dx * scarto, y: v.y + dy * scarto, w };
      });
    };
    elemento.addEventListener("wheel", rotella, { passive: false });
    return () => elemento.removeEventListener("wheel", rotella);
  }, [meta, misura.w, vx, vy, vw]);

  const giu = (e) => {
    if (e.target.closest("[data-luogo]")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    presa.current = { x: e.clientX, y: e.clientY, vista };
  };
  const sposta = (e) => {
    const p = presa.current;
    if (!p) return;
    muovi(
      p.vista.x - (e.clientX - p.x) * u,
      p.vista.y - (e.clientY - p.y) * u,
      p.vista.w,
    );
  };
  const su = () => {
    presa.current = null;
  };

  return (
    <div>
      <div
        ref={contenitore}
        className="border-riga bg-mappa relative h-[56vh] min-h-[340px] overflow-hidden rounded-md border lg:h-[60vh]"
      >
        <svg
          className="absolute inset-0 size-full cursor-grab touch-pan-y select-none active:cursor-grabbing"
          viewBox={`${vista.x - vista.w / 2} ${vista.y - h / 2} ${vista.w} ${h}`}
          onPointerDown={giu}
          onPointerMove={sposta}
          onPointerUp={su}
          onPointerCancel={su}
          role="group"
          aria-label="Mappa della rete con i luoghi e il viaggio scelto"
        >
          {conSettori &&
            SETTORI.map((s) => (
              <path
                key={s.id}
                d={s.d}
                fill={`var(--${s.id})`}
                fillRule="evenodd"
                stroke={`var(--${s.id})`}
                strokeWidth={u}
                aria-hidden="true"
              />
            ))}
          {/* Il bordo tiene visibile il fiume anche quando la mappa è lontana. */}
          <path
            d={SPREA}
            fill="var(--acqua)"
            fillRule="evenodd"
            stroke="var(--acqua)"
            strokeWidth={1.5 * u}
            strokeLinejoin="round"
            aria-hidden="true"
          />
          <g
            fill="none"
            stroke="var(--mappa-rete)"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {SFONDO.map((l) => (
              <path
                key={l.linea}
                d={l.d}
                strokeWidth={l.spessore * u}
                opacity="0.75"
              />
            ))}
          </g>
          {conMuro && (
            <path
              d={MURO}
              fill="none"
              stroke="var(--muro)"
              strokeWidth={3 * u}
              strokeDasharray={`${9 * u} ${5 * u}`}
              strokeLinejoin="round"
              aria-hidden="true"
            />
          )}
          <g
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {viaggio?.tratte.map((t, i) => {
              const d = traccia(t.percorso);
              return t.modo === "mezzo" ? (
                <g key={i}>
                  <path d={d} stroke="var(--carta)" strokeWidth={11 * u} />
                  <path
                    d={d}
                    stroke={coloreLinea(t.linea, t.tipo)}
                    strokeWidth={6.5 * u}
                  />
                </g>
              ) : (
                <path
                  key={i}
                  d={d}
                  stroke="var(--inchiostro)"
                  strokeWidth={3.5 * u}
                  strokeDasharray={`0 ${7 * u}`}
                />
              );
            })}
            {viaggio?.tratte
              .filter((t) => t.modo === "mezzo")
              .flatMap((t) => [t.percorso[0], t.percorso.at(-1)])
              .map((p, i) => {
                const [x, y] = proietta(p);
                return (
                  <circle
                    key={i}
                    cx={x}
                    cy={y}
                    r={5 * u}
                    fill="var(--carta)"
                    stroke="var(--inchiostro)"
                    strokeWidth={2 * u}
                  />
                );
              })}
          </g>
          {ordinati.map((p) => {
            const estremo = p.id === da || p.id === a;
            const n = nomi.get(p.id);
            const scegli = () => !estremo && onScegliMeta(p.id);
            return (
              <g
                key={p.id}
                data-luogo={p.id}
                // Il clic non prende il focus, che resta alla tastiera.
                onMouseDown={(e) => e.preventDefault()}
                role="button"
                tabIndex={estremo ? -1 : 0}
                aria-disabled={estremo}
                aria-label={
                  estremo ? p.nome : `${p.nome}: imposta come destinazione`
                }
                className={estremo ? "" : "cursor-pointer"}
                onClick={scegli}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    scegli();
                  }
                }}
              >
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={14 * u}
                  fill="transparent"
                  className="anello"
                  strokeWidth={3 * u}
                />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={(estremo ? 8 : 5) * u}
                  fill={estremo ? "var(--giallo)" : "var(--tile)"}
                  stroke={estremo ? "#14211f" : "var(--carta)"}
                  strokeWidth={(estremo ? 3 : 1.5) * u}
                />
                {n && (
                  <g
                    transform={`translate(${vista.x + n.x * u} ${vista.y + n.y * u}) scale(${u})`}
                  >
                    <rect
                      width={n.largo}
                      height={n.alto}
                      rx="3"
                      fill={n.forte ? "#fdfefe" : "var(--carta)"}
                      fillOpacity={n.forte ? 1 : 0.7}
                      stroke={n.forte ? "#14211f" : "none"}
                      strokeWidth="1.5"
                    />
                    <text
                      x={n.largo / 2}
                      y={n.alto / 2}
                      dy="0.36em"
                      textAnchor="middle"
                      fontSize={n.forte ? 17 : 15}
                      fontWeight={n.forte ? 700 : 550}
                      fill={n.forte ? "#14211f" : "var(--inchiostro)"}
                      className="font-targa"
                    >
                      {p.nome}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
        <div className="absolute right-3 bottom-3 flex gap-1.5">
          {spostata?.meta === meta && (
            <button
              type="button"
              className="border-riga bg-carta rounded border px-3 py-1.5"
              onClick={() => setSpostata(null)}
            >
              Torna al viaggio
            </button>
          )}
          <button
            type="button"
            aria-label="Allontana"
            className="border-riga bg-carta size-10 rounded border text-xl leading-none"
            onClick={() => zoom(1.5)}
          >
            −
          </button>
          <button
            type="button"
            aria-label="Avvicina"
            className="border-riga bg-carta size-10 rounded border text-xl leading-none"
            onClick={() => zoom(1 / 1.5)}
          >
            +
          </button>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-base">
        <Interruttore attivo={conMuro} onCambia={setConMuro}>
          <svg width="33" height="4" aria-hidden="true">
            <path
              d="M0 2H33"
              stroke="var(--muro)"
              strokeWidth="3"
              strokeDasharray="9 3"
            />
          </svg>
          Il Muro nel 1989
        </Interruttore>
        <Interruttore attivo={conSettori} onCambia={setConSettori}>
          I quattro settori
        </Interruttore>
        {conSettori && (
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {SETTORI.map((s) => (
              <li key={s.id} className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="border-tenue size-4 rounded-[3px] border"
                  style={{ background: `var(--${s.id})` }}
                />
                {s.nome}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
