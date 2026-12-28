import { pulisciNome } from "./linee.js";
import { metri, riassumi } from "./pianifica.js";

// Due istanze pubbliche con lo stesso formato: BVG è di solito più pronta, VBB
// fa da riserva. Nessuna delle due garantisce la disponibilità.
const SERVIZI = [
  ["https://v6.bvg.transport.rest", 16000],
  ["https://v6.vbb.transport.rest", 9000],
];

export async function chiediOrari(percorso, parametri) {
  let errore;
  for (const [base, attesa] of SERVIZI) {
    try {
      const risposta = await fetch(
        `${base}${percorso}?${new URLSearchParams(parametri)}`,
        { signal: AbortSignal.timeout(attesa), next: { revalidate: 30 } },
      );
      if (risposta.ok) return await risposta.json();
      errore = new Error(`${base}: ${risposta.status}`);
    } catch (e) {
      errore = e;
    }
  }
  throw errore;
}

export const parametriLuogo = (lato, luogo) =>
  luogo.fermata
    ? { [lato]: luogo.fermata }
    : {
        [`${lato}.latitude`]: luogo.lat,
        [`${lato}.longitude`]: luogo.lon,
        [`${lato}.address`]: luogo.nome,
      };

// Alcune S-Bahn arrivano come "3" invece di "S3".
const nomeLinea = ({ name, product }) =>
  product === "suburban" && /^\d/.test(name) ? `S${name}` : name;

const minutiTra = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 60000);
const punto = (p) => [
  p.location?.latitude ?? p.latitude,
  p.location?.longitude ?? p.longitude,
];
const avvisi = (remarks = []) => [
  ...new Set(
    remarks
      .filter((r) => r.type === "warning" || r.type === "status")
      .map((r) => (r.text ?? r.summary ?? "").replace(/<[^>]+>/g, " ").trim())
      .filter(Boolean),
  ),
];

/** Converte un viaggio dell'API nella stessa forma prodotta da pianifica(). */
export function normalizzaViaggio(viaggio, da, a) {
  const legs = viaggio.legs;
  const inizio = legs[0];
  const fine = legs.at(-1);
  const partenza = inizio.departure ?? inizio.plannedDeparture;
  const arrivo = fine.arrival ?? fine.plannedArrival;
  const nome = (estremo, i, ultimo) =>
    i === 0 && !ultimo
      ? da.nome
      : ultimo && i === legs.length - 1
        ? a.nome
        : pulisciNome(estremo.name ?? estremo.address ?? "");

  const tratte = legs.map((l, i) => {
    const p = l.departure ?? l.plannedDeparture;
    const r = l.arrival ?? l.plannedArrival;
    const comune = {
      minuti: minutiTra(p, r),
      partenza: p,
      arrivo: r,
    };
    if (l.walking || !l.line)
      return {
        ...comune,
        modo: "piedi",
        da: nome(l.origin, i, false),
        a: nome(l.destination, i, true),
        metri:
          l.distance ??
          Math.round(metri(punto(l.origin), punto(l.destination)) * 1.25),
        percorso: [punto(l.origin), punto(l.destination)],
      };
    const linea = l.polyline?.features?.map(({ geometry: g }) => [
      g.coordinates[1],
      g.coordinates[0],
    ]);
    return {
      ...comune,
      modo: "mezzo",
      linea: nomeLinea(l.line),
      tipo: l.line.product,
      verso: pulisciNome(l.direction ?? ""),
      da: pulisciNome(l.origin.name),
      a: pulisciNome(l.destination.name),
      ritardo: Math.round((l.departureDelay ?? 0) / 60),
      reale: l.departureDelay !== null && l.departureDelay !== undefined,
      binario: l.departurePlatform ?? l.plannedDeparturePlatform ?? null,
      soppressa: Boolean(l.cancelled),
      fermate: l.stopovers ? l.stopovers.length - 1 : null,
      avvisi: avvisi(l.remarks),
      percorso: linea?.length ? linea : [punto(l.origin), punto(l.destination)],
    };
  });

  // I cambi sul posto compaiono come camminate di zero metri.
  const utili = tratte.filter((t) => t.modo === "mezzo" || t.metri > 0);
  const riassunto = riassumi(utili, minutiTra(partenza, arrivo), "reale");
  return {
    ...riassunto,
    id: `${riassunto.id}-${partenza}`,
    partenza,
    arrivo,
    impossibile: legs.some((l) => l.cancelled || l.reachable === false),
  };
}

export function normalizzaPartenza(p) {
  return {
    id: p.tripId,
    linea: nomeLinea(p.line),
    tipo: p.line.product,
    verso: pulisciNome(p.direction ?? ""),
    quando: p.when ?? p.plannedWhen,
    ritardo: Math.round((p.delay ?? 0) / 60),
    reale: p.delay !== null && p.delay !== undefined,
    binario: p.platform ?? p.plannedPlatform ?? null,
    soppressa: Boolean(p.cancelled),
  };
}
