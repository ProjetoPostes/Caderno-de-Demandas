import { describe, expect, it } from "bun:test";
import { registrosComCoordenadas } from "./coordenadasPrioritario";

describe("registrosComCoordenadas", () => {
  it("aceita coordenada validada true, false ou nula, desde que preenchida", () => {
    const r = registrosComCoordenadas([
      { id: 1, latitude: "-10.1", longitude: "-48.2", coordenada_validada: true },
      { id: 2, latitude: "-10.3", longitude: "-48.4", coordenada_validada: false },
      { id: 3, latitude: "-10.5", longitude: "-48.6", coordenada_validada: null },
    ]);
    expect(r.map((x) => x.id)).toEqual(["1", "2", "3"]);
  });
  it("ignora registros sem latitude ou longitude, mesmo com as colunas ENBPAR", () => {
    const r = registrosComCoordenadas([
      { id: 1, latitude: null, longitude: "-48", latitude_enbpar: "-10", longitude_enbpar: "-48" },
      { id: 2, latitude: " ", longitude: "-48" },
    ]);
    expect(r).toHaveLength(0);
  });
});
