import { describe, it, expect } from "bun:test";
import proj4 from "proj4";
import { distanciaUcUtm } from "./analiseCoordenadas";
const Z22 = "+proj=utm +zone=22 +south +datum=WGS84 +units=m +no_defs";
const Z23 = "+proj=utm +zone=23 +south +datum=WGS84 +units=m +no_defs";
describe("distanciaUcUtm (UC sempre em 22S)", () => {
  it("UC 22S e OS próxima dão distância em metros", () => {
    const [lon, lat] = proj4(Z22, "EPSG:4326", [816951, 9356804]);
    expect(distanciaUcUtm(816948, 9356800, lat, lon)).toBeCloseTo(5, 0);
  });
  it("corrige X/Y invertidos", () => {
    const [lon, lat] = proj4(Z22, "EPSG:4326", [816951, 9356804]);
    expect(distanciaUcUtm(9356800, 816948, lat, lon)).toBeCloseTo(5, 0);
  });
  it("OS em outro fuso (23S) não distorce a distância", () => {
    const [lonUc, latUc] = proj4(Z22, "EPSG:4326", [816948, 9356800]);
    const [x23, y23] = proj4("EPSG:4326", Z23, [lonUc, latUc]);
    const [lon, lat] = proj4(Z23, "EPSG:4326", [x23 + 30, y23 + 40]);
    expect(distanciaUcUtm(816948, 9356800, lat, lon)).toBeCloseTo(50, 0);
  });
});
