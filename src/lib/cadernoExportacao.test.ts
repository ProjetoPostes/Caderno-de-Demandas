import { describe, expect, test } from "bun:test";
import { colunasAnaliseCaderno, lerExportacaoCaderno, type AnaliseCadernoExportavel, type LinhaCadernoExportavel } from "./cadernoExportacao";

const analise: AnaliseCadernoExportavel = {
  numero_uc: "001234", nome_unidade_consumidora: "Ana",
  coordenada_x_solicitacao: -10.123456, coordenada_y_solicitacao: -48.654321,
};
const linha = (id: string) => ({ id, ...analise }) as LinhaCadernoExportavel;

describe("análises no XLSX do Caderno pela função", () => {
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
  test("exporta todas as páginas, com análise na mesma resposta", async () => {
    const chamadas: number[][] = [];
    const rows = Array.from({ length: 1001 }, (_, i) => linha(`os-${i}`));
    const resultado = await lerExportacaoCaderno(async (page, size) => {
      chamadas.push([page, size]);
      return { total: rows.length, rows: rows.slice((page - 1) * size, page * size) };
    });
    expect(chamadas).toEqual([[1, 500], [2, 500], [3, 500]]);
    expect(resultado).toEqual(rows);
  });
  test("aceita análise inexistente como campos nulos", async () => {
    const row = { id: "os-1", numero_uc: null, nome_unidade_consumidora: null, coordenada_x_solicitacao: null, coordenada_y_solicitacao: null };
    expect(await lerExportacaoCaderno(async () => ({ total: 1, rows: [row] }))).toEqual([row] as unknown as LinhaCadernoExportavel[]);
    expect(await lerExportacaoCaderno(async () => ({ total: 0, rows: [] }))).toEqual([]);
  });
  test("função antiga e resposta inválida impedem exportação", async () => {
    await expect(lerExportacaoCaderno(async () => ({ total: 1, rows: [{ id: "os-1" }] }))).rejects.toThrow("SQL atualizado");
    await expect(lerExportacaoCaderno(async () => null)).rejects.toThrow("Resposta inválida");
  });
  test("falha na função não busca tabela nem entrega planilha parcial", async () => {
    await expect(lerExportacaoCaderno(async (page) => {
      if (page === 2) throw new Error("permission denied");
      return { total: 501, rows: Array.from({ length: 500 }, (_, i) => linha(String(i))) };
    })).rejects.toThrow("permission denied");
  });
  test("página truncada e total alterado impedem exportação incompleta", async () => {
    await expect(lerExportacaoCaderno(async () => ({ total: 501, rows: [linha("1")] }))).rejects.toThrow("incompleta");
    await expect(lerExportacaoCaderno(async (page) => ({ total: page === 1 ? 501 : 502, rows: Array.from({ length: page === 1 ? 500 : 2 }, (_, i) => linha(String(i))) }))).rejects.toThrow("dados mudaram");
  });
});
