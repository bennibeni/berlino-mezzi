import { coloreLinea, nomeTipo, testoLinea } from "@/lib/linee";

export default function Linea({ linea, tipo }) {
  const forma = tipo === "suburban" ? "rounded-full" : "rounded-[3px]";
  return (
    <span
      className={`font-targa inline-block min-w-9 px-1.5 text-center text-base leading-6 font-bold whitespace-nowrap ${forma}`}
      style={{ background: coloreLinea(linea, tipo), color: testoLinea(linea) }}
      title={nomeTipo(tipo)}
    >
      {linea}
    </span>
  );
}
