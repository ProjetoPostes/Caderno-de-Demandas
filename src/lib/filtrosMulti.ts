/**
 * Filtros de tabela com mais de uma opção selecionada.
 * A seleção inteira é enviada ao banco, que filtra antes de paginar e somar.
 */

export type ValorFiltro = string | string[];
export type FiltrosTabela = Record<string, ValorFiltro | undefined>;

export type DirecaoOrdenacao = "asc" | "desc";

/** Na tela de Obras a tranche é filtrada pelas OSs da obra, não por uma coluna da obra. */
export const CAMPO_TRANCHE = "tranche";

export interface Pagina<T> {
  rows: T[];
  total: number;
}

/** Vê qualquer filtro como lista: ausente → [], texto → [texto], lista sem repetições. */
export function valoresDoFiltro(valor?: ValorFiltro): string[] {
  if (valor == null) return [];
  const lista = Array.isArray(valor) ? valor : [valor];
  const vistos = new Set<string>();
  for (const item of lista) if (typeof item === "string" && item !== "") vistos.add(item);
  return [...vistos];
}

export function filtroEstaVazio(valor?: ValorFiltro): boolean {
  return valoresDoFiltro(valor).length === 0;
}

/** Marca/desmarca um valor na seleção múltipla, preservando a ordem de clique. */
export function alternarValorDoFiltro(atual: ValorFiltro | undefined, valor: string): string[] {
  const atuais = valoresDoFiltro(atual);
  const indice = atuais.indexOf(valor);
  if (indice >= 0) atuais.splice(indice, 1);
  else atuais.push(valor);
  return atuais;
}
