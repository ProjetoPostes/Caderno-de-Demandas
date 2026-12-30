import { describe, expect, test } from "bun:test";
import {
  alvosConclusao,
  exigeSelecaoOs,
  extractNumObras,
  extractNumos,
  extrairEdicaoDemanda,
  lerSelecaoRetornoDemanda,
  limparSelecaoRetornoDemanda,
  montarDescricaoDemanda,
  montarTituloDemanda,
  obrasVinculadasDemanda,
  ossSelecionaveisDemanda,
  ossVinculadasDemanda,
  parsearListaDemanda,
  salvarSelecaoRetornoDemanda,
} from "./demandaObras";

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
      expect(ossVinculadasDemanda(d)).toEqual([101, 202]);
    }
  });

  test("lista obras vinculadas em qualquer tipo de demanda sem duplicidade e sem zeros à esquerda", () => {
    const d = {
      tipo_demanda: "Análise",
      tipo_carta: null,
      descricao: "**Obras para tratativa:**\n00652600263, 652600452",
      num_obra: "652600263",
    };
    expect(obrasVinculadasDemanda(d)).toEqual(["652600263", "652600452"]);
    expect(ossVinculadasDemanda(d)).toEqual([]);
    expect(exigeSelecaoOs(d)).toBe(false);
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

describe("parsearListaDemanda e montagem da demanda", () => {
  test("lê OSs coladas uma por linha, remove duplicadas e aponta inválidas", () => {
    const res = parsearListaDemanda("101\n00202\n101\nabc\n0\n-5\n303, 404", "os");
    expect(res).toEqual({ validos: ["101", "202", "303", "404"], invalidos: ["abc", "0", "-5"] });
  });

  test("normaliza zeros à esquerda nas obras coladas", () => {
    const res = parsearListaDemanda("00652600263\n652600263\n652600452", "obra");
    expect(res).toEqual({ validos: ["652600263", "652600452"], invalidos: [] });
  });

  test("descrição montada para OS ativa seleção de Envio de carta e reabre para edição", () => {
    const descricao = montarDescricaoDemanda("os", ["101", "202"], "Prioridade rural");
    expect(descricao).toBe("**OSs para tratativa:**\n101, 202\n\n**Observação:**\nPrioridade rural");
    const d = { tipo_demanda: "Envio de carta", tipo_carta: "Sem casa", descricao };
    expect(ossSelecionaveisDemanda(d)).toEqual([101, 202]);
    expect(exigeSelecaoOs(d)).toBe(true);
    expect(extrairEdicaoDemanda(descricao)).toEqual({
      modo: "os",
      listaTexto: "101\n202",
      observacao: "Prioridade rural",
    });
  });

  test("descrição montada para Obra atualiza responsável na conclusão e gera título padrão", () => {
    const itens = ["652600263", "652600452", "652600480", "652600439", "652600500", "652600501"];
    expect(montarTituloDemanda("obra", itens)).toBe(
      "Tratativa de Obra: 652600263, 652600452, 652600480, 652600439, 652600500 e mais 1",
    );
    const descricao = montarDescricaoDemanda("obra", ["652600263", "652600452"]);
    expect(alvosConclusao({ tipo_demanda: "Análise", tipo_carta: null, descricao })).toEqual({
      numos: [],
      numObras: ["652600263", "652600452"],
    });
  });
});

describe("seleção de OSs preservada ao voltar da análise", () => {
  const criarStorage = (): Storage => {
    const dados = new Map<string, string>();
    return {
      get length() { return dados.size; },
      clear: () => dados.clear(),
      getItem: (k: string) => dados.get(k) ?? null,
      key: (i: number) => Array.from(dados.keys())[i] ?? null,
      removeItem: (k: string) => { dados.delete(k); },
      setItem: (k: string, v: string) => { dados.set(k, v); },
    };
  };

  test("restaura OSs desmarcadas (inclusive lista vazia) ao voltar e limpa ao fechar", () => {
    const storage = criarStorage();
    expect(lerSelecaoRetornoDemanda("d1", [101, 202, 303], storage)).toBeNull();

    salvarSelecaoRetornoDemanda("d1", [202], storage);
    expect(lerSelecaoRetornoDemanda("d1", [101, 202, 303], storage)).toEqual([202]);

    salvarSelecaoRetornoDemanda("d1", [], storage);
    expect(lerSelecaoRetornoDemanda("d1", [101, 202, 303], storage)).toEqual([]);

    limparSelecaoRetornoDemanda("d1", storage);
    expect(lerSelecaoRetornoDemanda("d1", [101, 202, 303], storage)).toBeNull();
  });
});
