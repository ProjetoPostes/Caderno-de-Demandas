import { describe, expect, test } from "bun:test";
import {
  conferirVariasOpcoes, ERRO_BANCO_SEM_VARIAS_OPCOES, lerResumoObras, parametrosObras, temVariasOpcoes,
} from "./resumoObras";

describe("parâmetros das obras filtradas", () => {
  test("uma opção por filtro mantém o formato de texto, com a tranche no parâmetro próprio", () => {
    expect(parametrosObras({ search: " 123 ", filters: { tranche: "7ª tranche", status_unificado: "EXECUTADA", ods: "45" } }, 2, 500, "id_obra")).toEqual({
      p_tranche: "7ª tranche", p_search: "123", p_filters: { status_unificado: "EXECUTADA", ods: "45" },
      p_page: 2, p_page_size: 500, p_sort_field: "id_obra", p_sort_dir: "asc",
    });
  });
  test("várias opções vão como lista em uma única consulta, inclusive as tranches", () => {
    expect(parametrosObras({ filters: {
      tranche: ["9ª Tranche", "10ª Tranche"], status: ["ATIVA", "PARADA"], etapa: ["E1"],
    } })).toMatchObject({
      p_tranche: null,
      p_filters: { tranche: ["9ª Tranche", "10ª Tranche"], status: ["ATIVA", "PARADA"], etapa: "E1" },
    });
  });
  test("não há limite de opções marcadas ao mesmo tempo", () => {
    const tranches = ["7ª", "8ª", "9ª", "10ª"];
    const status = ["A", "B", "C", "D", "E"];
    expect(parametrosObras({ filters: { tranche: tranches, status } }).p_filters).toEqual({ tranche: tranches, status });
  });
  test("filtros vazios não são enviados e o número da obra ignora zeros à esquerda", () => {
    expect(parametrosObras({ search: "  ", filters: { tranche: "  ", status: [], ods: undefined, num_obra: "00123" } })).toMatchObject({
      p_tranche: null, p_search: null, p_filters: { num_obra: "123" },
    });
  });
  test("só seleções com mais de uma opção exigem a versão nova do banco", () => {
    expect(temVariasOpcoes({ status: "ATIVA", tranche: ["9ª"], num_obra: "12" })).toBe(false);
    expect(temVariasOpcoes({ status: ["ATIVA", "PARADA"] })).toBe(true);
    expect(() => conferirVariasOpcoes({ rows: [], total: 0 }, { status: "ATIVA" })).not.toThrow();
    expect(() => conferirVariasOpcoes({ rows: [], total: 0, multi: true }, { tranche: ["9ª", "10ª"] })).not.toThrow();
    expect(() => conferirVariasOpcoes({ rows: [], total: 0 }, { tranche: ["9ª", "10ª"] })).toThrow(ERRO_BANCO_SEM_VARIAS_OPCOES);
  });
});

describe("totais das obras filtradas", () => {
  test("lê os quatro totais devolvidos pelo banco", () => {
    expect(lerResumoObras({ multi: true, numero_obras: 12, total_os: 87, valor_orcado: "1500.75", valor_realizado: 1000.75 }))
      .toEqual({ numeroObras: 12, totalOs: 87, valorOrcado: 1500.75, valorRealizado: 1000.75 });
  });
  test("resultado vazio tem quatro totais zero", () => {
    expect(lerResumoObras({ numero_obras: 0, total_os: 0, valor_orcado: null, valor_realizado: null }))
      .toEqual({ numeroObras: 0, totalOs: 0, valorOrcado: 0, valorRealizado: 0 });
  });
  test("resposta ausente ou com valor inválido não vira total zero", () => {
    expect(() => lerResumoObras(null)).toThrow("totais das obras");
    expect(() => lerResumoObras({ numero_obras: 1, valor_orcado: "abc" })).toThrow("valor inválido");
  });
});
