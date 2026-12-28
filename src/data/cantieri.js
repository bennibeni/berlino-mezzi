// Interruzioni note, ricavate dagli orari BVG il 28 dicembre 2026.
// L'avviso in cima alla pagina le mostra fino al giorno `al` compreso. Sul
// calcolo agiscono solo per la stima: i viaggi reali ne tengono già conto.
//   `periodo`  date come vanno lette, quando la fine non è certa
//   `avviso`   linee da mostrare come targhette: [linea, tipo]
//   `linee`  linee escluse del tutto
//   `salta`  { linea, fermate } fermate non servite, solo nel senso in cui
//            compaiono nell'ordine indicato
export const CANTIERI = [
  {
    id: "u8-sud",
    dal: "2027-01-04",
    al: "2027-02-28",
    periodo: "4 gennaio – fine febbraio",
    avviso: [["U8", "subway"]],
    titolo: "Verso il centro la U8 salta tre fermate",
    testo:
      "In direzione Hermannstraße i treni non fermano a Osloer Str., Pankstr. e Gesundbrunnen. Nell'altro senso la linea è regolare.",
    alternativa:
      "da Gesundbrunnen S15 fino a Hauptbahnhof, oppure bus M27 e poi U6.",
    salta: {
      linea: "U8",
      fermate: ["900009202", "900009203", "900007102"],
    },
  },
  {
    id: "tunnel-nord-sud",
    dal: "2027-01-11",
    al: "2027-01-18",
    periodo: "11 – 18 gennaio",
    avviso: [
      ["S1", "suburban"],
      ["S2", "suburban"],
      ["S25", "suburban"],
      ["S26", "suburban"],
    ],
    titolo: "Nessuna S-Bahn nel tunnel del centro",
    testo:
      "Fino al 17 non passano treni tra Gesundbrunnen e Potsdamer Platz. Il 18 il servizio riprende, ma dimezzato.",
    alternativa: "da Gesundbrunnen S15, RE3 o RE5 fino a Hauptbahnhof, poi U5.",
    linee: ["S1", "S2", "S25", "S26"],
  },
];
