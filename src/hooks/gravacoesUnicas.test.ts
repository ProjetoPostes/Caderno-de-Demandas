import { beforeEach, describe, expect, mock, test } from "bun:test";

let resposta: { data: unknown; error: { code?: string; message?: string } | null } = { data: null, error: null };
const rpc = mock(async (..._args: unknown[]) => resposta);

mock.module("@/integrations/supabase/client", () => ({ supabase: { rpc, from: () => { throw new Error("não deve gravar em etapas"); } } }));

const { salvarTxtUcsObra, vincularOdsObra } = await import("./useValidacaoObra");

beforeEach(() => rpc.mockClear());

describe("gravações em uma única transação", () => {
  test("TXT: uma chamada grava obra e OSs e devolve quantas foram marcadas", async () => {
    resposta = { data: { txt_ucs: "00123\r\n77", os_marcadas: 2 }, error: null };
    expect(await salvarTxtUcsObra(5, "00123\r\n77")).toEqual({ txt: "00123\r\n77", marcadas: 2 });
    expect(rpc.mock.calls).toEqual([["salvar_txt_ucs_obra", { p_id_obra: 5, p_txt: "00123\r\n77" }]]);
  });

  test("ODS: uma chamada grava o vínculo e os campos da obra", async () => {
    resposta = { data: { num_ods: "ODS-1", status_ods: "Aberta" }, error: null };
    expect(await vincularOdsObra(5, "ODS-1")).toEqual({ num_ods: "ODS-1", status_ods: "Aberta" });
    expect(rpc.mock.calls).toEqual([["vincular_ods_obra", { p_id_obra: 5, p_num_ods: "ODS-1" }]]);
  });

  test("função ainda não instalada devolve null para o caminho em etapas", async () => {
    resposta = { data: null, error: { code: "PGRST202" } };
    expect(await salvarTxtUcsObra(5, "1")).toBeNull();
    expect(await vincularOdsObra(5, "ODS-1")).toBeNull();
  });

  test("recusa do banco não cai no caminho em etapas", async () => {
    resposta = { data: null, error: { code: "42501", message: "Sem permissão" } };
    await expect(salvarTxtUcsObra(5, "1")).rejects.toMatchObject({ code: "42501" });
    await expect(vincularOdsObra(5, "ODS-1")).rejects.toMatchObject({ code: "42501" });
  });
});
