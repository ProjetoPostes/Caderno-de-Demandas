import { describe, expect, test } from "bun:test";
import { faltaRegulada, mesclarRegulada, rotuloRegulada, type LinhaComRegulada } from "./obrasRegulada";

describe("campo regulada da obra", () => {
  test("rotula booleanos como Sim e Não", () => {
    expect(rotuloRegulada(true)).toBe("Sim");
    expect(rotuloRegulada(false)).toBe("Não");
  });

  test("preserva o texto gravado e mostra traço quando vazio", () => {
    expect(rotuloRegulada("SIM")).toBe("SIM");
    expect(rotuloRegulada(null)).toBe("-");
    expect(rotuloRegulada(undefined)).toBe("-");
    expect(rotuloRegulada("")).toBe("-");
  });

  test("detecta quando a RPC não devolve o campo", () => {
    expect(faltaRegulada([{ id_obra: 1 }, { id_obra: 2, regulada: "SIM" }])).toBe(true);
    expect(faltaRegulada([{ id_obra: 1, regulada: null }, { id_obra: 2, regulada: "SIM" }])).toBe(false);
  });

  test("preenche só quem não tem o campo e não sobrescreve o da RPC", () => {
    const valores = new Map<number, unknown>([[1, "SIM"], [2, "NAO"]]);
    const [a, b] = mesclarRegulada([{ id_obra: 1 }, { id_obra: 2, regulada: "SIM" }], valores);
    expect(a.regulada).toBe("SIM");
    expect(b.regulada).toBe("SIM");
  });

  test("mantém a linha sem o campo quando a tabela também não tem o valor", () => {
    const [linha] = mesclarRegulada<LinhaComRegulada>([{ id_obra: 7 }], new Map());
    expect(linha.regulada).toBeUndefined();
  });
});
