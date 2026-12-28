import { trovaLuogo } from "@/data/luoghi";
import { chiediOrari, normalizzaViaggio, parametriLuogo } from "@/lib/bvg";
import { daBerlino, LOCALE_VALIDO } from "@/lib/tempo";

export const maxDuration = 30;

export async function GET(richiesta) {
  const q = new URL(richiesta.url).searchParams;
  const da = trovaLuogo(q.get("da"));
  const a = trovaLuogo(q.get("a"));
  const quando = q.get("quando");
  if (!da || !a || da.id === a.id || (quando && !LOCALE_VALIDO.test(quando)))
    return Response.json({ errore: "Richiesta non valida" }, { status: 400 });

  try {
    const dati = await chiediOrari("/journeys", {
      ...parametriLuogo("from", da),
      ...parametriLuogo("to", a),
      ...(quando && { departure: daBerlino(quando).toISOString() }),
      results: 5,
      express: false, // IC e ICE non sono coperti dai biglietti urbani
      stopovers: true,
      polylines: true,
      language: "de",
      pretty: false,
    });
    const viaggi = (dati.journeys ?? []).map((v) =>
      normalizzaViaggio(v, da, a),
    );
    const possibili = viaggi.filter((v) => !v.impossibile);
    return Response.json({
      viaggi: possibili.length ? possibili : viaggi,
      scartati: possibili.length ? viaggi.length - possibili.length : 0,
    });
  } catch (errore) {
    console.error("viaggi:", errore?.message);
    return Response.json(
      { errore: "Servizio orari non raggiungibile" },
      { status: 502 },
    );
  }
}
