import Pianificatore from "@/components/Pianificatore";
import { trovaLuogo } from "@/data/luoghi";
import { LOCALE_VALIDO, localeBerlino } from "@/lib/tempo";

export default async function Pagina({ searchParams }) {
  const q = await searchParams;
  const da = trovaLuogo(q.da)?.id ?? "casa";
  let a = trovaLuogo(q.a)?.id ?? "alexanderplatz";
  if (a === da) a = da === "alexanderplatz" ? "casa" : "alexanderplatz";
  const quando =
    typeof q.quando === "string" && LOCALE_VALIDO.test(q.quando)
      ? q.quando
      : null;

  return (
    <Pianificatore iniziale={{ da, a, quando }} adesso={localeBerlino()} />
  );
}
