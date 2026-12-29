import { supabase } from "@/integrations/supabase/client";
import type { DirecaoOrdenacao, FiltrosTabela, Pagina } from "@/lib/filtrosMulti";
import { conferirVariasOpcoes, parametrosObras } from "@/lib/resumoObras";

/**
 * Obras filtradas pelo banco (`get_obras_filtradas`): busca, filtros com uma ou
 * várias opções, ordenação e paginação acontecem em uma única consulta.
 */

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

/** A lista não completa colunas por fora: a função precisa devolver estas em cada obra. */
const COLUNAS_DA_FUNCAO = ["qtd_os", "regulada"];

function conferirColunas(rows: readonly object[]): void {
  const faltando = COLUNAS_DA_FUNCAO.filter((coluna) => rows.some((obra) => (obra as Record<string, unknown>)[coluna] === undefined));
  if (faltando.length) throw new Error(`A função get_obras_filtradas não devolveu: ${faltando.join(", ")}. Execute o arquivo get_obras_filtradas.sql e tente de novo.`);
}

/** Uma página do resultado filtrado. */
export async function listarObrasFiltradas<T extends LinhaObra>(
  params: ParametrosObrasFiltradas,
  page = 1,
  pageSize = 20,
): Promise<Pagina<T>> {
  const { search = "", filters, sortField = "num_obra", sortDir = "asc" } = params;
  const { data, error } = await supabase.rpc(
    "get_obras_filtradas",
    parametrosObras({ search, filters }, page, pageSize, sortField, sortDir),
  );
  if (error) throw error;
  conferirVariasOpcoes(data, filters);
  const resultado = data as Pagina<T> | null;
  if (!resultado || !Array.isArray(resultado.rows)) throw new Error("Resposta inesperada de get_obras_filtradas.");
  conferirColunas(resultado.rows);
  return { rows: resultado.rows, total: Number(resultado.total) || 0 };
}

/** Todas as obras do filtro (exportação), não só a página visível. */
export async function listarTodasObrasFiltradas<T extends LinhaObra>(
  params: ParametrosObrasFiltradas,
): Promise<T[]> {
  const obras = new Map<number, T>();
  for (let pagina = 1; ; pagina++) {
    const { rows, total } = await listarObrasFiltradas<T>(params, pagina, BLOCO);
    const antes = obras.size;
    for (const obra of rows) obras.set(obra.id_obra, obra);
    if (obras.size >= total) break;
    if (obras.size === antes) throw new Error("Não foi possível carregar todas as obras do filtro.");
  }
  return [...obras.values()];
}
