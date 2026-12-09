import { describe, expect, it } from "bun:test";
import {
  classeStatusValidacao,
  rotuloStatusValidacao,
  varianteStatusValidacao,
} from "@/lib/statusValidacao";

describe("rotuloStatusValidacao", () => {
  it("traduz cada resultado da análise", () => {
    expect(rotuloStatusValidacao("aprovado")).toBe("Aprovado");
    expect(rotuloStatusValidacao("reprovado")).toBe("Não aprovado");
    expect(rotuloStatusValidacao("Cadastrar EnbPar")).toBe("Cadastrar EnbPar");
    expect(rotuloStatusValidacao(null)).toBe("Pendente");
    expect(rotuloStatusValidacao(undefined)).toBe("Pendente");
  });
});

describe("varianteStatusValidacao", () => {
  it("usa destructive apenas para reprovado", () => {
    expect(varianteStatusValidacao("aprovado")).toBe("default");
    expect(varianteStatusValidacao("reprovado")).toBe("destructive");
    expect(varianteStatusValidacao("pendente_complementacao")).toBe("secondary");
    expect(varianteStatusValidacao(null)).toBe("secondary");
  });
});

describe("classeStatusValidacao", () => {
  it("destaca somente o resultado Cadastrar EnbPar", () => {
    expect(classeStatusValidacao("Cadastrar EnbPar")).toBe("bg-emerald-700 text-white");
    expect(classeStatusValidacao("aprovado")).toBeUndefined();
    expect(classeStatusValidacao(null)).toBeUndefined();
  });
});
