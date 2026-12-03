import { describe, expect, it } from "bun:test";
import { cpfContem, normalizarNumeroObra, pareceCpf, variantesCpf } from "./normalizacaoBusca";

describe("normalizacaoBusca", () => {
  it("obra com zero à esquerda encontra a obra sem zero", () => {
    expect(normalizarNumeroObra(" 0102100423 ")).toBe("102100423");
    expect(normalizarNumeroObra("0")).toBe("0");
    expect(normalizarNumeroObra("INDEFERIDA")).toBe("INDEFERIDA");
  });
  it("CPF com pontuação ou sem zero gera as mesmas variantes", () => {
    const a = variantesCpf("012.345.678-90");
    expect(a).toContain("01234567890");
    expect(a).toContain("1234567890");
    expect(variantesCpf("1234567890")).toContain("01234567890");
  });
  it("busca de CPF ignora pontuação e zero inicial", () => {
    expect(cpfContem("01234567890", "012.345.678-90")).toBe(true);
    expect(cpfContem("1234567890", "012.345")).toBe(true);
    expect(cpfContem("98765432100", "012.345")).toBe(false);
    expect(pareceCpf("maria")).toBe(false);
  });
});
