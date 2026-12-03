/**
 * Filtros de tabela com mais de uma opção selecionada.
 *
 * A RPC externa `get_obras_filtradas` aceita um único valor por campo, então a
 * seleção múltipla é resolvida combinando as opções e unindo os resultados.
 */

export type ValorFiltro = string | string[];
export type FiltrosTabela = Record<string, ValorFiltro | undefined>;

export type DirecaoOrdenacao = "asc" | "desc";

/**
 * Cada combinação vira uma chamada à RPC. O limite evita dezenas de consultas
 * simultâneas quando o usuário marca muitas opções em vários campos.
 */
export const LIMITE_COMBINACOES = 12;

/** A RPC recebe a tranche em um parâmetro próprio; dentro de p_filters ela é ignorada. */
export const CAMPO_TRANCHE = "tranche";

export interface CombinacaoFiltros {
  tranche: string | null;
  filtros: Record<string, string>;
}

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

/**
 * Uma combinação por valor de cada campo com mais de uma opção.
 * Retorna null quando o total de combinações passa do limite.
 */
export function combinacoesDeFiltros(
  filtros: FiltrosTabela = {},
  campoDedicado: string = CAMPO_TRANCHE,
): CombinacaoFiltros[] | null {
  const fixos: Record<string, string> = {};
  const eixos: Array<{ campo: string; valores: string[] }> = [];
  let tranche: string | null = null;

  for (const [campo, valor] of Object.entries(filtros)) {
    const valores = valoresDoFiltro(valor);
    if (valores.length === 0) continue;
    if (campo === campoDedicado) {
      if (valores.length === 1) tranche = valores[0];
      else eixos.push({ campo, valores });
      continue;
    }
    if (valores.length === 1) fixos[campo] = valores[0];
    else eixos.push({ campo, valores });
  }

  let combinacoes: CombinacaoFiltros[] = [{ tranche, filtros: { ...fixos } }];
  for (const eixo of eixos) {
    const proximas: CombinacaoFiltros[] = [];
    for (const combinacao of combinacoes) {
      for (const valor of eixo.valores) {
        proximas.push(eixo.campo === campoDedicado
          ? { tranche: valor, filtros: { ...combinacao.filtros } }
          : { tranche: combinacao.tranche, filtros: { ...combinacao.filtros, [eixo.campo]: valor } });
      }
    }
    combinacoes = proximas;
    if (combinacoes.length > LIMITE_COMBINACOES) return null;
  }
  return combinacoes;
}

/** Compara dois valores de coluna: vazios por último, números como número. */
export function compararValores(a: unknown, b: unknown): number {
  const vazioA = a == null || a === "";
  const vazioB = b == null || b === "";
  if (vazioA && vazioB) return 0;
  if (vazioA) return 1;
  if (vazioB) return -1;
  const numA = Number(a);
  const numB = Number(b);
  if (Number.isFinite(numA) && Number.isFinite(numB) && numA !== numB) return numA < numB ? -1 : 1;
  return String(a).localeCompare(String(b), "pt-BR", { numeric: true });
}

/** Ordena o resultado unido com o mesmo critério enviado à RPC, com desempate estável. */
export function ordenarRegistros<T>(registros: T[], campo: string, dir: DirecaoOrdenacao): T[] {
  const sinal = dir === "desc" ? -1 : 1;
  return registros.slice().sort((a, b) => {
    const registroA = a as Record<string, unknown>;
    const registroB = b as Record<string, unknown>;
    const resultado = compararValores(registroA[campo], registroB[campo]);
    if (resultado !== 0) return resultado * sinal;
    return compararValores(registroA.id_obra, registroB.id_obra);
  });
}

/** Junta os resultados das combinações sem repetir a mesma obra. */
export function mesclarPorChave<T>(listas: T[][], chave: (item: T) => string | number): T[] {
  const mapa = new Map<string | number, T>();
  for (const lista of listas) {
    for (const item of lista) {
      const k = chave(item);
      if (!mapa.has(k)) mapa.set(k, item);
    }
  }
  return [...mapa.values()];
}

/** Ordena a união das combinações e devolve apenas a página pedida. */
export function paginarRegistrosMesclados<T>(
  listas: T[][],
  campo: string,
  dir: DirecaoOrdenacao,
  page: number,
  pageSize: number,
  chave: (item: T) => string | number,
): Pagina<T> {
  const unidas = mesclarPorChave(listas, chave);
  const ordenadas = ordenarRegistros(unidas, campo, dir);
  const inicio = (Math.max(1, page) - 1) * pageSize;
  return { rows: ordenadas.slice(inicio, inicio + pageSize), total: ordenadas.length };
}
