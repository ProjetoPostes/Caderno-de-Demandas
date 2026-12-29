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
  // Demandas enviadas "Por Obra" não devem ter números de obra tratados como OS
  if (/\*{0,2}Obras? para tratativa:\*{0,2}/i.test(descricao)) return [];
  const allNumbers = descricao.match(/\b\d{1,9}\b/g);
  if (allNumbers) return allNumbers.map((n) => parseInt(n)).filter((n) => !isNaN(n));
  return [];
};

/** Números de OS explícitos da demanda (somente envio "Por OS" ou campo num_os). */
export const extractNumosExplicitos = (descricao: string): number[] => {
  const match = descricao.match(/\*{0,2}OSs? para tratativa:\*{0,2}\s*([\d,\s]+)/i);
  if (!match) return [];
  return Array.from(
    new Set(
      match[1]
        .split(",")
        .map((n) => parseInt(n.trim(), 10))
        .filter((n) => !isNaN(n)),
    ),
  );
};

export interface DemandaConclusao {
  tipo_demanda: string;
  tipo_carta: string | null;
  descricao: string | null;
  num_obra?: string | number | null;
  num_os?: number | null;
}

/** OSs elegíveis para a aba de seleção no modal (somente "Envio de carta" enviado "Por OS"). */
export function ossSelecionaveisDemanda(demanda: DemandaConclusao): number[] {
  if (demanda.tipo_demanda !== "Envio de carta") return [];
  const descricao = demanda.descricao ?? "";
  const daDescricao = extractNumosExplicitos(descricao);
  if (daDescricao.length > 0) return daDescricao;
  if (/\*{0,2}Obras? para tratativa:\*{0,2}/i.test(descricao)) return [];
  return demanda.num_os ? [demanda.num_os] : [];
}

/** Indica se a demanda deve exibir a aba de OSs e exigir ao menos 1 OS marcada ao concluir pelo modal. */
export function exigeSelecaoOs(demanda: DemandaConclusao): boolean {
  return ossSelecionaveisDemanda(demanda).length > 0;
}

/** O que a conclusão grava: OSs que recebem a carta (só em "Envio de carta" com tipo de carta) e obras que mudam de responsável. */
export function alvosConclusao(
  demanda: DemandaConclusao,
  numosSelecionados?: number[],
): { numos: number[]; numObras: string[] } {
  const descricao = demanda.descricao ?? "";
  const comCarta = demanda.tipo_demanda === "Envio de carta" && !!demanda.tipo_carta;
  const numObras = [...extractNumObras(descricao), ...(demanda.num_obra ? [String(demanda.num_obra)] : [])];
  if (!comCarta) {
    return { numos: [], numObras: Array.from(new Set(numObras)) };
  }
  if (numosSelecionados !== undefined) {
    const unicas = Array.from(new Set(numosSelecionados.filter((n) => Number.isFinite(n))));
    return { numos: unicas, numObras: Array.from(new Set(numObras)) };
  }
  const daDescricao = descricao ? extractNumos(descricao) : [];
  const todasOs = daDescricao.length > 0 ? daDescricao : demanda.num_os ? [demanda.num_os] : [];
  return { numos: Array.from(new Set(todasOs)), numObras: Array.from(new Set(numObras)) };
}
