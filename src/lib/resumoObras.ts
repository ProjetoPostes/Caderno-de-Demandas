import { normalizarNumeroObra } from "@/lib/normalizacaoBusca";
import {
  CAMPO_TRANCHE,
  combinacoesDeFiltros,
  type CombinacaoFiltros,
  type DirecaoOrdenacao,
  type FiltrosTabela,
} from "@/lib/filtrosMulti";

export interface FiltrosResumoObras {
  search?: string;
  filters?: FiltrosTabela;
}

/**
 * Parâmetros da RPC para uma combinação de filtros. A tranche vai no parâmetro
 * próprio, porque dentro de p_filters a RPC a ignora.
 */
export function parametrosDaCombinacao(
  { tranche, filtros }: CombinacaoFiltros,
  search = "",
  page = 1,
  pageSize = 20,
  sortField = "num_obra",
  sortDir: DirecaoOrdenacao = "asc",
) {
  const numObra = (filtros as Record<string, unknown>)?.num_obra;
  const filtrosNorm = typeof numObra === "string"
    ? { ...filtros, num_obra: normalizarNumeroObra(numObra) }
    : filtros;
  return {
    p_tranche: tranche?.trim() || null,
    p_search: normalizarNumeroObra(search) || null,
    p_filters: filtrosNorm,
    p_page: page,
    p_page_size: pageSize,
    p_sort_field: sortField,
    p_sort_dir: sortDir,
  };
}

/**
 * Parâmetros para um filtro com no máximo uma opção por campo.
 * Seleções múltiplas exigem `combinacoesOuErro` + `parametrosDaCombinacao`.
 */
export function parametrosObras(
  { search = "", filters }: FiltrosResumoObras,
  page = 1,
  pageSize = 20,
  sortField = "num_obra",
  sortDir: DirecaoOrdenacao = "asc",
) {
  const combinacoes = combinacoesDeFiltros(filters ?? {}, CAMPO_TRANCHE);
  if (!combinacoes) throw new Error("Selecione menos opções ao mesmo tempo para ver as obras.");
  if (combinacoes.length > 1) {
    throw new Error("Filtros com mais de uma opção exigem a consulta combinada das obras.");
  }
  return parametrosDaCombinacao(combinacoes[0], search, page, pageSize, sortField, sortDir);
}

export interface ObraResumoFonte {
  id_obra: number;
  valor_orcado?: number | string | null;
  valor_realizado?: number | string | null;
  qtd_os?: number | string | null;
}

export interface ResumoObras {
  numeroObras: number;
  totalOs: number;
  valorOrcado: number;
  valorRealizado: number;
}

/** Percorre o resultado completo da mesma RPC usada na tabela, não só a página visível. */
export async function obrasFiltradasParaResumo(
  consultar: (page: number, pageSize: number) => Promise<{ rows: ObraResumoFonte[]; total: number }>,
): Promise<ObraResumoFonte[]> {
  const pageSize = 500;
  const primeira = await consultar(1, pageSize);
  const obras = new Map(primeira.rows.map(row => [row.id_obra, row]));
  for (let page = 2; obras.size < primeira.total; page++) {
    const resultado = await consultar(page, pageSize);
    const tamanhoAnterior = obras.size;
    for (const row of resultado.rows) obras.set(row.id_obra, row);
    if (obras.size === tamanhoAnterior) throw new Error("Não foi possível carregar todas as obras para os totais.");
  }
  return [...obras.values()];
}

export function somarResumoObras(obras: ObraResumoFonte[]): ResumoObras {
  const numero = (valor: number | string | null | undefined) => {
    if (valor == null || valor === "") return 0;
    const resultado = Number(valor);
    if (!Number.isFinite(resultado)) throw new Error("Uma obra possui valor financeiro inválido.");
    return resultado;
  };
  return {
    numeroObras: obras.length,
    totalOs: obras.reduce((total, obra) => total + numero(obra.qtd_os), 0),
    valorOrcado: obras.reduce((total, obra) => total + numero(obra.valor_orcado), 0),
    valorRealizado: obras.reduce((total, obra) => total + numero(obra.valor_realizado), 0),
  };
}
