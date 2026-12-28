import { trovaLuogo } from "@/data/luoghi";
import rete from "@/data/rete.json";
import { chiediOrari, normalizzaPartenza } from "@/lib/bvg";

export const maxDuration = 30;

export async function GET(richiesta) {
  const luogo = trovaLuogo(new URL(richiesta.url).searchParams.get("luogo"));
  if (!luogo)
    return Response.json({ errore: "Richiesta non valida" }, { status: 400 });

  const esiti = await Promise.allSettled(
    luogo.fermate.map(async (id) => {
      const dati = await chiediOrari(`/stops/${id}/departures`, {
        duration: 40,
        results: 8,
        express: false,
        remarks: false,
        language: "de",
        pretty: false,
      });
      return {
        id,
        nome: rete.fermate[id]?.[0] ?? id,
        partenze: (dati.departures ?? []).map(normalizzaPartenza),
      };
    }),
  );
  const fermate = esiti
    .filter((e) => e.status === "fulfilled")
    .map((e) => e.value);
  if (!fermate.length)
    return Response.json(
      { errore: "Servizio orari non raggiungibile" },
      { status: 502 },
    );
  return Response.json({ fermate });
}
