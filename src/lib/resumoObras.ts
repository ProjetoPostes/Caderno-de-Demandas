import { normalizarNumeroObra } from "@/lib/normalizacaoBusca";
import {
  CAMPO_TRANCHE,
  valoresDoFiltro,
  type DirecaoOrdenacao,
  type FiltrosTabela,
} from "@/lib/filtrosMulti";

export interface FiltrosResumoObras {
  search?: string;
  filters?: FiltrosTabela;
}

/** Filtros digitados: o banco procura o trecho, então recebem sempre um único texto. */
const CAMPOS_TEXTO = new Set(["num_obra", "ods"]);

export const ERRO_BANCO_SEM_VARIAS_OPCOES =
  "O banco ainda não aceita filtros com mais de uma opção nas obras. Execute o arquivo get_obras_filtradas.sql e tente de novo.";

function opcoes(valor: FiltrosTabela[string]): string[] {
  return valoresDoFiltro(valor).filter((v) => v.trim() !== "");
}

/** Algum filtro de seleção (ou a tranche) tem mais de uma opção marcada. */
export function temVariasOpcoes(filters: FiltrosTabela = {}): boolean {
  return Object.entries(filters).some(([campo, valor]) => !CAMPOS_TEXTO.has(campo) && opcoes(valor).length > 1);
}

/**
 * Parâmetros de `get_obras_filtradas`/`get_resumo_obras`. Uma opção vai como texto
 * (uma tranche, no parâmetro próprio); várias opções vão como lista em p_filters.
 */
export function parametrosObras(
  { search = "", filters = {} }: FiltrosResumoObras,
  page = 1,
  pageSize = 20,
  sortField = "num_obra",
  sortDir: DirecaoOrdenacao = "asc",
) {
  const p_filters: Record<string, string | string[]> = {};
  let p_tranche: string | null = null;
  for (const [campo, valor] of Object.entries(filters)) {
    const escolhidas = opcoes(valor);
    if (escolhidas.length === 0) continue;
    if (CAMPOS_TEXTO.has(campo)) {
      p_filters[campo] = campo === "num_obra" ? normalizarNumeroObra(escolhidas[0]) : escolhidas[0];
    } else if (campo === CAMPO_TRANCHE && escolhidas.length === 1) {
      p_tranche = escolhidas[0].trim();
    } else {
      p_filters[campo] = escolhidas.length === 1 ? escolhidas[0] : escolhidas;
    }
  }
  return {
    p_tranche,
    p_search: normalizarNumeroObra(search) || null,
    p_filters,
    p_page: page,
    p_page_size: pageSize,
    p_sort_field: sortField,
    p_sort_dir: sortDir,
  };
}

/**
 * Com várias opções, só a versão nova das funções filtra certo; a antiga devolveria
 * um resultado vazio ou ignoraria a tranche, então a resposta sem a marca é recusada.
 */
export function conferirVariasOpcoes(resposta: unknown, filters?: FiltrosTabela): void {
  if (!temVariasOpcoes(filters)) return;
  if ((resposta as { multi?: unknown } | null)?.multi !== true) throw new Error(ERRO_BANCO_SEM_VARIAS_OPCOES);
}

export interface ResumoObras {
  numeroObras: number;
  totalOs: number;
  valorOrcado: number;
  valorRealizado: number;
}

/** Lê os totais devolvidos por `get_resumo_obras`. */
export function lerResumoObras(resposta: unknown): ResumoObras {
  const r = (Array.isArray(resposta) ? resposta[0] : resposta) as Record<string, unknown> | null | undefined;
  if (!r || typeof r !== "object") throw new Error("Não foi possível ler os totais das obras.");
  const numero = (valor: unknown) => {
    if (valor == null || valor === "") return 0;
    const n = Number(valor);
    if (!Number.isFinite(n)) throw new Error("Os totais das obras vieram com valor inválido.");
    return n;
  };
  return {
    numeroObras: numero(r.numero_obras),
    totalOs: numero(r.total_os),
    valorOrcado: numero(r.valor_orcado),
    valorRealizado: numero(r.valor_realizado),
  };
}
