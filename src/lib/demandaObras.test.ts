import { describe, expect, test } from "bun:test";
import { alvosConclusao, exigeSelecaoOs, extractNumObras, extractNumos, ossSelecionaveisDemanda } from "./demandaObras";

describe("extractNumObras", () => {
  test("lê as obras da descrição da demanda", () => {
    expect(extractNumObras("**Obras para tratativa:**\nLPT-001, 2045\n\n**Observação:**\nx")).toEqual(["LPT-001", "2045"]);
  });
  test("descrição só de OSs não tem obras", () => {
    expect(extractNumObras("**OSs para tratativa:**\n123, 456")).toEqual([]);
  });
});

describe("ossSelecionaveisDemanda e exigeSelecaoOs", () => {
  test("exige seleção de OSs em Envio de carta enviado Por OS", () => {
    const d = { tipo_demanda: "Envio de carta", tipo_carta: "Sem casa", descricao: "**OSs para tratativa:**\n101, 202, 101" };
    expect(ossSelecionaveisDemanda(d)).toEqual([101, 202]);
    expect(exigeSelecaoOs(d)).toBe(true);
  });
  test("não exige seleção de OSs quando enviado Por Obra", () => {
    const d = { tipo_demanda: "Envio de carta", tipo_carta: "Sem casa", descricao: "**Obras para tratativa:**\n602500277" };
    expect(ossSelecionaveisDemanda(d)).toEqual([]);
    expect(exigeSelecaoOs(d)).toBe(false);
    expect(extractNumos(d.descricao)).toEqual([]);
  });
  test("não exige seleção de OSs em outros tipos de demanda (Análise, OS espelho, Orçamento)", () => {
    for (const tipo_demanda of ["Análise", "Geração de OS espelho", "Atualização de orçamento"]) {
      const d = { tipo_demanda, tipo_carta: null, descricao: "**OSs para tratativa:**\n101, 202" };
      expect(exigeSelecaoOs(d)).toBe(false);
    }
  });
});

describe("alvosConclusao", () => {
  const base = { tipo_demanda: "Envio de carta", tipo_carta: "Sem casa", descricao: "**OSs para tratativa:**\n123, 456\n\n**Obras para tratativa:**\n2045, 2045", num_obra: 77 };
  test("envio de carta leva as OSs e as obras sem repetição", () => {
    expect(alvosConclusao(base)).toEqual({ numos: [123, 456], numObras: ["2045", "77"] });
  });
  test("respeita subconjunto de OSs marcadas no modal e mantém todas quando omitido (arraste)", () => {
    expect(alvosConclusao(base, [123]).numos).toEqual([123]);
    expect(alvosConclusao(base, []).numos).toEqual([]);
    expect(alvosConclusao(base).numos).toEqual([123, 456]);
  });
  test("sem tipo de carta ou em outro tipo de demanda nenhuma OS recebe carta", () => {
    expect(alvosConclusao({ ...base, tipo_carta: null }).numos).toEqual([]);
    expect(alvosConclusao({ ...base, tipo_demanda: "Análise" }).numos).toEqual([]);
    expect(alvosConclusao({ ...base, tipo_demanda: "Análise" }).numObras).toEqual(["2045", "77"]);
  });
});
