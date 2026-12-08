import { describe, expect, it } from "bun:test";
import { distanciaPrioritarioEnbpar } from "./coordenadasPrioritario";

describe("distanciaPrioritarioEnbpar", () => {
  it("calcula a distância em metros entre o Prioritário e a ENBPAR", () => {
    const distancia = distanciaPrioritarioEnbpar(-10.1, -48.2, -10.1, -48.199);
    expect(distancia).not.toBeNull();
    expect(Math.round(distancia!)).toBe(109);
  });

  it("aceita coordenadas com vírgula decimal", () => {
    expect(distanciaPrioritarioEnbpar("-10,1", "-48,2", "-10,1", "-48,2")).toBe(0);
  });

  it("não calcula quando falta uma coordenada ou o valor é inválido", () => {
    expect(distanciaPrioritarioEnbpar(null, -48.2, -10.1, -48.2)).toBeNull();
    expect(distanciaPrioritarioEnbpar(-91, -48.2, -10.1, -48.2)).toBeNull();
    expect(distanciaPrioritarioEnbpar(-10.1, -48.2, -10.1, 181)).toBeNull();
  });
});
