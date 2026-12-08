import { describe, expect, it } from "bun:test";
import { validarCorrecao } from "./prioritarioValidation";

describe("distancia_enbpar_m no salvamento", () => {
  it("grava a distância calculada em metros", () => {
    expect(validarCorrecao({ coordenada_validada: true, distancia_enbpar_m: 109.5 }).payload.distancia_enbpar_m).toBe(109.5);
  });
  it("não envia a coluna quando não foi informada", () => {
    expect("distancia_enbpar_m" in validarCorrecao({ coordenada_validada: true }).payload).toBe(false);
  });
});
