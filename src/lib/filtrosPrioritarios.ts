import { FILTRO_EM_BRANCO, FILTRO_NULO, FILTRO_PREENCHIDO, FILTRO_VAZIO } from "./valoresColuna";
import { normalizarNumeroObra, pareceCpf, trechoCpf } from "./normalizacaoBusca";
import type { FiltrosTabela } from "./filtrosMulti";

/** Colunas filtradas por "Preenchido"/"Vazio" em vez de valores individuais. */
export const CAMPOS_PREENCHIMENTO = ["nome_correto", "cpf_correto", "nome_cliente_ligado"];

export interface KpisPrioritarios { total: number; comTranche: number; checkPo: number; impedimento: number }
export interface PaginaPrioritarios<T> { rows: T[]; total: number; kpis: KpisPrioritarios }

export interface ConsultaPrioritarios {
  search?: string;
  filters?: FiltrosTabela;
  sortField?: string;
  sortDir?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}

/**
 * Parâmetros de `get_prioritarios_filtrados`:
 * busca e CPF normalizados, obra sem zeros à esquerda, presença e valores por coluna.
 */
export function parametrosPrioritarios(consulta: ConsultaPrioritarios = {}) {
  const { search = "", filters, sortField = "nome", sortDir = "asc", page = 1, pageSize = 20 } = consulta;
  const { obra, cpf_corrigido: cpf, ...demais } = filters ?? {};
  const busca = search.trim();
  const p_filtros: Record<string, { valores: string[]; nulo: boolean }> = {};
  const p_preenchimento: Record<string, "vazio" | "preenchido"> = {};
  for (const [campo, valor] of Object.entries(demais)) {
    if (CAMPOS_PREENCHIMENTO.includes(campo)) {
      if (valor === FILTRO_EM_BRANCO) p_preenchimento[campo] = "vazio";
      else if (valor === FILTRO_PREENCHIDO) p_preenchimento[campo] = "preenchido";
      continue;
    }
    const escolhidos = Array.isArray(valor) ? valor.filter(Boolean) : valor ? [valor] : [];
    if (escolhidos.length === 0) continue;
    p_filtros[campo] = {
      valores: escolhidos.filter((v) => v !== FILTRO_NULO).map((v) => (v === FILTRO_VAZIO ? "" : v)),
      nulo: escolhidos.includes(FILTRO_NULO),
    };
  }
  return {
    p_busca: busca || null,
    p_busca_cpf: busca && pareceCpf(busca) ? trechoCpf(busca) : null,
    p_cpf: typeof cpf === "string" && cpf.trim() ? cpf.trim() : null,
    p_num_obra: typeof obra === "string" && obra.trim() ? normalizarNumeroObra(obra) : null,
    p_filtros,
    p_preenchimento,
    p_ordem: sortField,
    p_direcao: sortDir,
    p_pagina: Math.max(1, page),
    p_tamanho: pageSize,
  };
}

/** Lê a resposta da função; null quando o formato não é o esperado. */
export function lerRespostaPrioritarios<T>(dados: unknown): PaginaPrioritarios<T> | null {
  const r = (Array.isArray(dados) ? dados[0] : dados) as Record<string, unknown> | null | undefined;
  if (!r || !Array.isArray(r.rows)) return null;
  const n = (v: unknown) => Number(v) || 0;
  return {
    rows: r.rows as T[],
    total: n(r.total),
    kpis: { total: n(r.total), comTranche: n(r.com_tranche), checkPo: n(r.check_po), impedimento: n(r.impedimento) },
  };
}
