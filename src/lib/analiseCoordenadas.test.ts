/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { localizarCoordenadas, validarTipoCoordenada } from "./analiseCoordenadas";

const base = { tipo_coordenada: "graus_decimais", fuso_utm: "", hemisferio_utm: "", coordenada_x_solicitacao: "-5,123456", coordenada_y_solicitacao: "-48,987654" };
describe("coordenadas da análise", () => {
  test("sem tipo de coordenada não há exigência", () => expect(validarTipoCoordenada({ ...base, tipo_coordenada: "" })).toBeNull());
  test("UTM com fuso em branco é permitido", () => expect(validarTipoCoordenada({ ...base, tipo_coordenada: "utm" })).toBeNull());
  test("UTM com hemisfério em branco é permitido", () => expect(validarTipoCoordenada({ ...base, tipo_coordenada: "utm", fuso_utm: "22" })).toBeNull());
  test("UTM preenchido exige fuso e hemisfério válidos", () => {
    expect(validarTipoCoordenada({ ...base, tipo_coordenada: "utm", fuso_utm: "22", hemisferio_utm: "X" })).toBe("Selecione o hemisfério UTM.");
    expect(validarTipoCoordenada({ ...base, tipo_coordenada: "utm", fuso_utm: "22", hemisferio_utm: "S" })).toBeNull();
  });
  test("fuso entre 1 e 60", () => {
    for (const fuso_utm of ["0", "61", "22.5"]) expect(validarTipoCoordenada({ ...base, tipo_coordenada: "utm", fuso_utm, hemisferio_utm: "S" })).not.toBeNull();
  });
  test("graus decimais dispensam fuso e hemisfério e usam ponto nos links", () => {
    expect(validarTipoCoordenada(base)).toBeNull();
    const ponto = localizarCoordenadas(base);
    expect(ponto.latitude).toBe(-5.123456);
    expect(ponto.mapsUrl).toContain("-5.123456%2C-48.987654");
    expect(ponto.earthUrl).toContain("@-5.123456,-48.987654,");
  });
  test("converte UTM sul X leste Y norte", () => {
    const ponto = localizarCoordenadas({ ...base, tipo_coordenada: "utm", fuso_utm: "22", hemisferio_utm: "S", coordenada_x_solicitacao: "500000", coordenada_y_solicitacao: "9000000" });
    expect(ponto.longitude).toBeCloseTo(-51, 6);
    expect(ponto.latitude).toBeCloseTo(-9.046562, 5);
  });
  test("converte UTM norte", () => {
    const ponto = localizarCoordenadas({ ...base, tipo_coordenada: "utm", fuso_utm: "22", hemisferio_utm: "N", coordenada_x_solicitacao: "500000", coordenada_y_solicitacao: "1000000" });
    expect(ponto.latitude).toBeCloseTo(9.046562, 5);
  });
  test("rejeita coordenadas vazias e fora da faixa", () => {
    expect(() => localizarCoordenadas({ ...base, coordenada_x_solicitacao: "" })).toThrow();
    expect(() => localizarCoordenadas({ ...base, coordenada_x_solicitacao: "91" })).toThrow();
  });
});
import { converterCoordenadas } from "./analiseCoordenadas";
const campos = { ...base, coordenada_x_utm: "", coordenada_y_utm: "" };
describe("conversor de coordenadas", () => {
  test("graus decimais calcula UTM, fuso e hemisfério", () => {
    const r = converterCoordenadas({ ...campos, coordenada_x_solicitacao: "-9,046562", coordenada_y_solicitacao: "-51" })!;
    expect(r.fuso_utm).toBe("22");
    expect(r.hemisferio_utm).toBe("S");
    expect(Number(r.coordenada_x_utm!.replace(",", "."))).toBeCloseTo(500000, 0);
    expect(Number(r.coordenada_y_utm!.replace(",", "."))).toBeCloseTo(9000000, -1);
  });
  test("UTM calcula graus decimais", () => {
    const r = converterCoordenadas({ ...campos, tipo_coordenada: "utm", fuso_utm: "22", hemisferio_utm: "S", coordenada_x_utm: "500000", coordenada_y_utm: "9000000" })!;
    expect(Number(r.coordenada_x_solicitacao!.replace(",", "."))).toBeCloseTo(-9.046562, 5);
    expect(Number(r.coordenada_y_solicitacao!.replace(",", "."))).toBeCloseTo(-51, 5);
  });
  test("UTM sem fuso não calcula", () => {
    expect(converterCoordenadas({ ...campos, tipo_coordenada: "utm", coordenada_x_utm: "500000", coordenada_y_utm: "9000000" })).toBeNull();
  });
});
