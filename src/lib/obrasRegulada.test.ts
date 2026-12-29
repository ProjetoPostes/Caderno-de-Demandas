import { describe, expect, test } from "bun:test";
import { rotuloRegulada } from "./obrasRegulada";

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
});
