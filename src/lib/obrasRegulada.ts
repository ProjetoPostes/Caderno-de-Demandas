/** Booleanos viram Sim/Não; texto passa direto; vazio vira traço. */
export function rotuloRegulada(valor: unknown): string {
  if (valor === true) return "Sim";
  if (valor === false) return "Não";
  if (valor === null || valor === undefined || valor === "") return "-";
  return String(valor);
}
