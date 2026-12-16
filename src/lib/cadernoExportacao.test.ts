import { describe, expect, test } from "bun:test";
import { colunasAnaliseCaderno, lerAnalisesCaderno, type AnaliseCadernoExportavel } from "./cadernoExportacao";

const analise: AnaliseCadernoExportavel = {
  id_os: "os-1", numero_uc: "001234", nome_unidade_consumidora: "Ana",
  coordenada_x_solicitacao: -10.123456, coordenada_y_solicitacao: -48.654321,
};

describe("análises no XLSX do Caderno", () => {
  test("preserva UC com zeros e coordenadas numéricas sem conversão", () => {
    expect(colunasAnaliseCaderno(analise)).toEqual({
      NUMERO_UC: "001234", NOME_UNIDADE_CONSUMIDORA: "Ana",
      COORDENADA_X_SOLICITACAO: -10.123456, COORDENADA_Y_SOLICITACAO: -48.654321,
    });
  });
  test("deixa campos ausentes em branco e preserva zero", () => {
    expect(Object.values(colunasAnaliseCaderno())).toEqual(["", "", "", ""]);
    expect(colunasAnaliseCaderno({ ...analise, numero_uc: null, coordenada_x_solicitacao: 0 }))
      .toMatchObject({ NUMERO_UC: "", COORDENADA_X_SOLICITACAO: 0 });
  });
  test("consulta IDs únicos em lotes e associa pela OS, não pela ordem", async () => {
    const lotes: string[][] = [];
    const ids = Array.from({ length: 201 }, (_, i) => `os-${i}`);
    const mapa = await lerAnalisesCaderno([...ids, ids[0]], async (lote) => {
      lotes.push(lote);
      return lote.slice().reverse().map((id_os) => ({ ...analise, id_os, numero_uc: id_os }));
    });
    expect(lotes.map((lote) => lote.length)).toEqual([200, 1]);
    expect(mapa.size).toBe(201);
    expect(mapa.get("os-200")?.numero_uc).toBe("os-200");
  });
  test("não consulta sem OSs e propaga erro para impedir exportação incompleta", async () => {
    let chamadas = 0;
    await lerAnalisesCaderno([], async () => { chamadas++; return []; });
    expect(chamadas).toBe(0);
    await expect(lerAnalisesCaderno(["os-1"], async () => { throw new Error("Falha na leitura"); }))
      .rejects.toThrow("Falha na leitura");
  });
});