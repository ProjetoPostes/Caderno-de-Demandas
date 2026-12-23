/** Números de obra listados em "**Obras para tratativa:**". */
export const extractNumObras = (descricao: string): string[] => {
  const match = descricao.match(/\*{0,2}Obras? para tratativa:\*{0,2}\s*([^\n]+)/i);
  if (!match) return [];
  return match[1].split(",").map((n) => n.trim()).filter(Boolean);
};

/** Números de OS listados em "**OSs para tratativa:**"; descrições antigas caem nos números soltos do texto. */
export const extractNumos = (descricao: string): number[] => {
  const match = descricao.match(/\*{0,2}OSs? para tratativa:\*{0,2}\s*([\d,\s]+)/i);
  if (match) {
    return match[1]
      .split(",")
      .map((n) => parseInt(n.trim()))
      .filter((n) => !isNaN(n));
  }
  const allNumbers = descricao.match(/\b\d{1,9}\b/g);
  if (allNumbers) return allNumbers.map((n) => parseInt(n)).filter((n) => !isNaN(n));
  return [];
};

export interface DemandaConclusao {
  tipo_demanda: string;
  tipo_carta: string | null;
  descricao: string | null;
  num_obra?: string | number | null;
}

/** O que a conclusão grava: OSs que recebem a carta (só em "Envio de carta" com tipo de carta) e obras que mudam de responsável. */
export function alvosConclusao(demanda: DemandaConclusao): { numos: number[]; numObras: string[] } {
  const descricao = demanda.descricao ?? "";
  const comCarta = demanda.tipo_demanda === "Envio de carta" && !!demanda.tipo_carta && !!descricao;
  const numObras = [...extractNumObras(descricao), ...(demanda.num_obra ? [String(demanda.num_obra)] : [])];
  return { numos: comCarta ? extractNumos(descricao) : [], numObras: Array.from(new Set(numObras)) };
}
