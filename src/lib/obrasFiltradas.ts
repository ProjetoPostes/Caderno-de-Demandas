import { supabase } from "@/integrations/supabase/client";
import {
  CAMPO_TRANCHE,
  combinacoesDeFiltros,
  mesclarPorChave,
  paginarRegistrosMesclados,
  type CombinacaoFiltros,
  type DirecaoOrdenacao,
  type FiltrosTabela,
  type Pagina,
} from "@/lib/filtrosMulti";
import { parametrosDaCombinacao } from "@/lib/resumoObras";

/**
 * Busca de obras com seleção múltipla nos filtros.
 *
 * A RPC externa aceita um valor por campo, então cada combinação de opções é
 * enviada separadamente e os resultados são unidos sem repetir obras.
 */

export const ERRO_EXCESSO_COMBINACOES = "Selecione menos opções ao mesmo tempo para ver as obras.";
const BLOCO = 1000;

export interface ParametrosObrasFiltradas {
  search?: string;
  filters?: FiltrosTabela;
  sortField?: string;
  sortDir?: DirecaoOrdenacao;
}

interface LinhaObra {
  id_obra: number;
}

export function combinacoesOuErro(filters?: FiltrosTabela): CombinacaoFiltros[] {
  const combinacoes = combinacoesDeFiltros(filters ?? {}, CAMPO_TRANCHE);
  if (!combinacoes) throw new Error(ERRO_EXCESSO_COMBINACOES);
  return combinacoes;
}

/** Percorre todas as páginas de uma combinação, respeitando o limite de linhas por resposta. */
async function buscarCombinacao<T>(
  combinacao: CombinacaoFiltros,
  search: string,
  sortField: string,
  sortDir: DirecaoOrdenacao,
): Promise<T[]> {
  const todas: T[] = [];
  for (let pagina = 1; ; pagina++) {
    const { data, error } = await supabase.rpc(
      "get_obras_filtradas",
      parametrosDaCombinacao(combinacao, search, pagina, BLOCO, sortField, sortDir),
    );
    if (error) throw error;
    const resultado = data as Pagina<T> | null;
    const linhas = resultado?.rows ?? [];
    todas.push(...linhas);
    if (linhas.length === 0 || todas.length >= (resultado?.total ?? todas.length)) break;
  }
  return todas;
}

/** Uma página do resultado filtrado, com a união das combinações já ordenada. */
export async function listarObrasFiltradas<T extends LinhaObra>(
  params: ParametrosObrasFiltradas,
  page = 1,
  pageSize = 20,
): Promise<Pagina<T>> {
  const { search = "", filters, sortField = "num_obra", sortDir = "asc" } = params;
  const combinacoes = combinacoesOuErro(filters);

  if (combinacoes.length === 1) {
    const { data, error } = await supabase.rpc(
      "get_obras_filtradas",
      parametrosDaCombinacao(combinacoes[0], search, page, pageSize, sortField, sortDir),
    );
    if (error) throw error;
    const resultado = data as Pagina<T> | null;
    return { rows: resultado?.rows ?? [], total: resultado?.total ?? 0 };
  }

  const listas = await Promise.all(
    combinacoes.map((combinacao) => buscarCombinacao<T>(combinacao, search, sortField, sortDir)),
  );
  return paginarRegistrosMesclados(
    listas, sortField, sortDir, page, pageSize, (obra) => obra.id_obra,
  );
}

/** Todas as obras do filtro, para os totais — não só a página visível. */
export async function listarTodasObrasFiltradas<T extends LinhaObra>(
  params: ParametrosObrasFiltradas,
): Promise<T[]> {
  const { search = "", filters, sortField = "id_obra", sortDir = "asc" } = params;
  const combinacoes = combinacoesOuErro(filters);
  const listas = await Promise.all(
    combinacoes.map((combinacao) => buscarCombinacao<T>(combinacao, search, sortField, sortDir)),
  );
  return mesclarPorChave(listas, (obra) => obra.id_obra);
}
