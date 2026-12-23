import { expect, test } from "bun:test";
import { aplicarFiltrosPrioritarios, expressaoClientesDaObra, lerRespostaPrioritarios, parametrosPrioritarios } from "./filtrosPrioritarios";
import { FILTRO_EM_BRANCO, FILTRO_PREENCHIDO } from "./valoresColuna";

for (const campo of ["nome_correto", "cpf_correto"]) {
  test(`${campo}: vazio inclui NULL e string vazia`, () => {
    const calls: unknown[] = [];
    const q = { or: (v: string) => { calls.push(v); return q; } };
    aplicarFiltrosPrioritarios(q, { [campo]: FILTRO_EM_BRANCO });
    expect(calls).toEqual([`${campo}.is.null,${campo}.eq.`]);
  });
  test(`${campo}: preenchido exclui NULL e string vazia`, () => {
    const calls: unknown[] = [];
    const q = {
      not: (...args: unknown[]) => { calls.push(args); return q; },
      neq: (...args: unknown[]) => { calls.push(args); return q; },
    };
    aplicarFiltrosPrioritarios(q, { [campo]: FILTRO_PREENCHIDO });
    expect(calls).toEqual([[campo, "is", null], [campo, ""]]);
  });
}

test("obra considera clientes das OS vinculadas, deduplica e permite CPF sem id", () => {
  expect(expressaoClientesDaObra([
    { id_cliente: 42, cliente: { cpf: "12345678901" } },
    { id_cliente: 42, cliente: { cpf: "12345678901" } },
    { id_cliente: 87, cliente: null },
  ])).toBe('id_cliente.in.(42,87),and(id_cliente.is.null,cpf_corrigido.in.("12345678901","123.456.789-01"))');
});

test("obra sem clientes não produz filtro amplo", () => {
  expect(expressaoClientesDaObra([])).toBeNull();
});

test("preserva outros filtros junto com preenchimento", () => {
  const calls: unknown[] = [];
  const q = { eq: (...args: unknown[]) => { calls.push(args); return q; } };
  aplicarFiltrosPrioritarios(q, { tranche: "7ª tranche", decisao: "MANTIDO" });
  expect(calls).toEqual([["tranche", "7ª tranche"], ["decisao", "MANTIDO"]]);
});

test("parâmetros da função: presença, valores vazios e não informados", () => {
  const p = parametrosPrioritarios({ filters: {
    nome_correto: FILTRO_EM_BRANCO, cpf_correto: FILTRO_PREENCHIDO,
    tranche: ["7ª Tranche", "__COLUMN_NULL__", "__COLUMN_EMPTY__"], alocacao: [], cpf_corrigido: " 055.444.333-22 ",
  } });
  expect(p.p_preenchimento).toEqual({ nome_correto: "vazio", cpf_correto: "preenchido" });
  expect(p.p_filtros).toEqual({ tranche: { valores: ["7ª Tranche", ""], nulo: true } });
  expect(p.p_cpf).toBe("055.444.333-22");
  expect(p).toMatchObject({ p_busca: null, p_busca_cpf: null, p_num_obra: null, p_ordem: "nome", p_direcao: "asc", p_pagina: 1, p_tamanho: 20 });
});

test("busca por nome não é tratada como CPF", () => {
  expect(parametrosPrioritarios({ search: " maria " })).toMatchObject({ p_busca: "maria", p_busca_cpf: null });
  expect(parametrosPrioritarios({ search: "000.111" })).toMatchObject({ p_busca: "000.111", p_busca_cpf: "111" });
});

test("resposta sem linhas válidas é recusada em vez de virar lista vazia", () => {
  expect(lerRespostaPrioritarios({ total: 3 })).toBeNull();
  expect(lerRespostaPrioritarios([{ rows: [], total: "0" }])).toEqual({
    rows: [], total: 0, kpis: { total: 0, comTranche: 0, checkPo: 0, impedimento: 0 },
  });
});
