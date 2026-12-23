import { describe, expect, test } from "bun:test";
import { alvosConclusao, extractNumObras } from "./demandaObras";

describe("extractNumObras", () => {
  test("lê as obras da descrição da demanda", () => {
    expect(extractNumObras("**Obras para tratativa:**\nLPT-001, 2045\n\n**Observação:**\nx")).toEqual(["LPT-001", "2045"]);
  });
  test("descrição só de OSs não tem obras", () => {
    expect(extractNumObras("**OSs para tratativa:**\n123, 456")).toEqual([]);
  });
});

describe("alvosConclusao", () => {
  const base = { tipo_demanda: "Envio de carta", tipo_carta: "Sem casa", descricao: "**OSs para tratativa:**\n123, 456\n\n**Obras para tratativa:**\n2045, 2045", num_obra: 77 };
  test("envio de carta leva as OSs e as obras sem repetição", () => {
    expect(alvosConclusao(base)).toEqual({ numos: [123, 456], numObras: ["2045", "77"] });
  });
  test("sem tipo de carta ou em outro tipo de demanda nenhuma OS recebe carta", () => {
    expect(alvosConclusao({ ...base, tipo_carta: null }).numos).toEqual([]);
    expect(alvosConclusao({ ...base, tipo_demanda: "Análise" }).numos).toEqual([]);
    expect(alvosConclusao({ ...base, tipo_demanda: "Análise" }).numObras).toEqual(["2045", "77"]);
  });
});
