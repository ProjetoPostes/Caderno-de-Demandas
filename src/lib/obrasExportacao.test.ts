import { describe, expect, test } from "bun:test";
import { obraParaPlanilha, type ObraExportavel } from "./obrasExportacao";

const base: ObraExportavel = {
  id_obra: 102100423,
  num_obra: "102100423",
  status: "ANDAMENTO",
  sigco: 55,
  created_at: "2026-11-26T10:00:00Z",
  updated_at: "2026-11-26T11:00:00Z",
  deleted_at: null,
  deleted_by: null,
};

describe("exportação das obras", () => {
  test("inclui o id_obra como primeira coluna", () => {
    const linha = obraParaPlanilha(base);
    expect(Object.keys(linha)[0]).toBe("ID da obra");
    expect(linha["ID da obra"]).toBe(102100423);
  });

  test("exporta as colunas da tabela e os valores financeiros", () => {
    const linha = obraParaPlanilha({
      ...base,
      status_unificado: "EM ANDAMENTO",
      tranche: "9ª Tranche",
      analise_obra: "APROVADA",
      cadastro_enbpar: "SIM",
      etapa: "EXECUCAO",
      regulada: "SIM",
      ods: "ODS 07",
      status_ods: "VINCULADA",
      responsavel: "Ana Souza",
      tipo_atendimento: "NOVO",
      nome_lcd: "Campina Grande",
      check_txt: "OK",
      obs: "Observação da equipe",
      data_analise: "2026-11-20",
      valor_orcado: 1500.5,
      valor_realizado: 0,
      qtd_os: 3,
    });

    expect(linha).toMatchObject({
      "Num Obra": "102100423",
      "Status": "ANDAMENTO",
      "Status unificado": "EM ANDAMENTO",
      "SIGCO": 55,
      "Tranche": "9ª Tranche",
      "Análise": "APROVADA",
      "EnbPar": "SIM",
      "Etapa": "EXECUCAO",
      "Regulada": "SIM",
      "ODS": "ODS 07",
      "Status ODS": "VINCULADA",
      "Responsável": "Ana Souza",
      "Tipo de atendimento": "NOVO",
      "Município": "Campina Grande",
      "Check": "OK",
      "Observação": "Observação da equipe",
      "Data da análise": "2026-11-20",
      "Valor orçado (R$)": 1500.5,
      "Valor realizado (R$)": 0,
      "OSs": 3,
    });
  });

  test("deixa em branco os campos que a obra não tem", () => {
    const linha = obraParaPlanilha({ ...base, tranche: null, ods: null, valor_orcado: null });
    expect(linha["Tranche"]).toBe("");
    expect(linha["ODS"]).toBe("");
    expect(linha["Valor orçado (R$)"]).toBe("");
  });

  test("grava Sim/Não quando a coluna regulada é booleana", () => {
    expect(obraParaPlanilha({ ...base, regulada: true })["Regulada"]).toBe("Sim");
    expect(obraParaPlanilha({ ...base, regulada: false })["Regulada"]).toBe("Não");
    expect(obraParaPlanilha({ ...base, regulada: null })["Regulada"]).toBe("");
  });
});
