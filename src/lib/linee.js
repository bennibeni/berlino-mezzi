const COLORI = {
  U2: "#da421e",
  U5: "#7e5330",
  U6: "#8c6dab",
  U8: "#224f86",
  U9: "#f3791d",
  S1: "#de4da4",
  S2: "#005f27",
  S25: "#005f27",
  S26: "#005f27",
  S3: "#0066ad",
  S5: "#eb7405",
  S7: "#816da6",
  S8: "#55a822",
  S85: "#55a822",
  S9: "#992746",
};

const COLORI_TIPO = {
  subway: "#224f86",
  suburban: "#2f7d3b",
  tram: "#be1414",
  bus: "#95276e",
  regional: "#6b7684",
  express: "#5b6470",
  ferry: "#0080ba",
};

const NOMI_TIPO = {
  subway: "U-Bahn",
  suburban: "S-Bahn",
  tram: "Tram",
  bus: "Bus",
  regional: "Treno regionale",
  express: "Treno",
  ferry: "Battello",
};

export const coloreLinea = (linea, tipo) =>
  COLORI[linea] ?? COLORI_TIPO[tipo] ?? "#5b6470";

// Su arancio e verde chiaro il testo bianco non si legge.
export const testoLinea = (linea) =>
  ["U9", "S5", "S8", "S85"].includes(linea) ? "#14211f" : "#ffffff";

export const nomeTipo = (tipo) => NOMI_TIPO[tipo] ?? "Mezzo";

export const pulisciNome = (nome = "") =>
  nome
    .replace(/ \(Berlin\)/g, "")
    .replace(/ Bhf(?=$|[ /])/g, "")
    .replace(/ \[[^\]]*\]/g, "")
    .replace(/^Airport BER$/, "Flughafen BER");
