import {
  aplicarFiltroColuna, aplicarFiltroPreenchimento,
  FILTRO_EM_BRANCO, FILTRO_NULO, FILTRO_PREENCHIDO, FILTRO_VAZIO,
} from "./valoresColuna";
import { normalizarNumeroObra, pareceCpf, trechoCpf } from "./normalizacaoBusca";
import type { FiltrosTabela } from "./filtrosMulti";

/** Colunas filtradas por "Preenchido"/"Vazio" em vez de valores individuais. */
export const CAMPOS_PREENCHIMENTO = ["nome_correto", "cpf_correto", "nome_cliente_ligado"];

export type ClienteDaObra = { id_cliente: number | null; cliente: { cpf: string | null } | null };

/** Inclui o vínculo por CPF somente quando o prioritário não tem id_cliente. */
export function expressaoClientesDaObra(registros: ClienteDaObra[]): string | null {
  const ids = [...new Set(registros.flatMap(r => r.id_cliente == null ? [] : [r.id_cliente]))];
  const cpfs = new Set<string>();
  for (const r of registros) {
    const cpf = r.cliente?.cpf?.trim();
    if (!cpf) continue;
    cpfs.add(cpf);
    const digitos = cpf.replace(/\D/g, "");
    if (digitos.length === 11) {
      cpfs.add(digitos);
      cpfs.add(`${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-${digitos.slice(9)}`);
    }
  }
  const partes: string[] = [];
  if (ids.length) partes.push(`id_cliente.in.(${ids.join(",")})`);
  if (cpfs.size) {
    const valores = [...cpfs].map(cpf => `"${cpf.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`).join(",");
    partes.push(`and(id_cliente.is.null,cpf_corrigido.in.(${valores}))`);
  }
  return partes.length ? partes.join(",") : null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function aplicarFiltrosPrioritarios(q: any, filtros: FiltrosTabela) {
  for (const [campo, valor] of Object.entries(filtros)) {
    if (CAMPOS_PREENCHIMENTO.includes(campo)) {
      q = aplicarFiltroPreenchimento(q, campo, typeof valor === "string" ? valor : undefined);
    } else {
      q = aplicarFiltroColuna(q, campo, valor);
    }
  }
  return q;
}

export interface KpisPrioritarios { total: number; comTranche: number; checkPo: number; impedimento: number }
export interface PaginaPrioritarios<T> { rows: T[]; total: number; kpis?: KpisPrioritarios }

export interface ConsultaPrioritarios {
  search?: string;
  filters?: FiltrosTabela;
  sortField?: string;
  sortDir?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}

/**
 * Parâmetros de `get_prioritarios_filtrados`, com as mesmas regras da consulta de reserva:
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
export function lerRespostaPrioritarios<T>(dados: unknown): Required<PaginaPrioritarios<T>> | null {
  const r = (Array.isArray(dados) ? dados[0] : dados) as Record<string, unknown> | null | undefined;
  if (!r || !Array.isArray(r.rows)) return null;
  const n = (v: unknown) => Number(v) || 0;
  return {
    rows: r.rows as T[],
    total: n(r.total),
    kpis: { total: n(r.total), comTranche: n(r.com_tranche), checkPo: n(r.check_po), impedimento: n(r.impedimento) },
  };
}
