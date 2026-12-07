import { expect, test } from "bun:test";
import { conferirTxtUcs, erroResultadoEnbpar, ucsDoTxt } from "./validacaoEnbparTxt";
test("Cadastrar EnbPar impede salvar sem tranche", () => {
  for (const tranche of [null, undefined, "", "  "]) expect(erroResultadoEnbpar("Cadastrar EnbPar", tranche)).not.toBeNull();
});
test("Cadastrar EnbPar permite salvar com tranche; outros resultados não exigem tranche", () => {
  expect(erroResultadoEnbpar("Cadastrar EnbPar", "9ª Tranche")).toBeNull();
  expect(erroResultadoEnbpar("aprovado", null)).toBeNull();
});
test("TXT lê uma UC por linha preservando zeros, BOM e quebras Windows", () => {
  expect(ucsDoTxt("\uFEFF00123\r\n456\r\n\r\n")).toEqual(["00123", "456"]);
  expect(conferirTxtUcs("00123\n456", ["00123", "456"]).ok).toBe(true);
});
test("TXT bloqueia qualquer UC ausente mesmo se as demais existirem", () => {
  const r = conferirTxtUcs("123\n456", ["123", null]);
  expect(r.ok).toBe(false);
  expect(r.mensagem).toContain("456");
});
test("TXT vazio ou contendo múltiplas colunas não pode substituir o salvo", () => {
  expect(conferirTxtUcs("\n \n", []).ok).toBe(false);
  expect(conferirTxtUcs("123;456", ["123", "456"]).ok).toBe(false);
});
