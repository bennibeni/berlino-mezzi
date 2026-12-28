const FUSO = "Europe/Berlin";

const campi = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const ore = new Intl.DateTimeFormat("it-IT", {
  timeZone: FUSO,
  hour: "2-digit",
  minute: "2-digit",
});

const giorni = new Intl.DateTimeFormat("it-IT", {
  timeZone: "UTC",
  day: "numeric",
  month: "long",
});

/** Data e ora di Berlino come "2027-01-12T10:00". */
export function localeBerlino(data = new Date()) {
  const p = Object.fromEntries(
    campi.formatToParts(data).map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** "2027-01-12T10:00" inteso come ora di Berlino → Date. */
export function daBerlino(locale) {
  const comeUtc = Date.parse(`${locale}:00Z`);
  let istante = comeUtc;
  // Due passaggi bastano anche a cavallo del cambio d'ora.
  for (let i = 0; i < 2; i++) {
    const visto = Date.parse(`${localeBerlino(new Date(istante))}:00Z`);
    istante += comeUtc - visto;
  }
  return new Date(istante);
}

export const LOCALE_VALIDO = /^20\d\d-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d$/;

export const formatoOra = (iso) => (iso ? ore.format(new Date(iso)) : "–");

export const formatoGiorno = (giorno) =>
  giorni.format(new Date(`${giorno}T00:00:00Z`));

export function formatoDurata(minuti) {
  if (minuti < 60) return `${minuti} min`;
  const resto = minuti % 60;
  return `${Math.floor(minuti / 60)} h${resto ? ` ${resto} min` : ""}`;
}
