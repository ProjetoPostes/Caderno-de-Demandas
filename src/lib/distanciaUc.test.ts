import { describe, it, expect } from "bun:test";
import { distanciaUcUtm } from "./analiseCoordenadas";
describe("distanciaUcUtm", () => {
  it("calcula distância euclidiana em metros", () => {
    expect(distanciaUcUtm(816948, 9356800, 816951, 9356804)).toBe(5);
  });
  it("corrige X/Y invertidos", () => {
    expect(distanciaUcUtm(9356800, 816948, 816951, 9356804)).toBe(5);
  });
});
