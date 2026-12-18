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

import { analisesComUcNoTxt } from "./validacaoEnbparTxt";
test("só as OSs com UC no TXT recebem TXT gerado", () => {
  expect(analisesComUcNoTxt("111\n222\n", [
    { id_analise: 1, numero_uc: "111" }, { id_analise: 2, numero_uc: "333" }, { id_analise: 3, numero_uc: " 222 " }, { id_analise: 4, numero_uc: null },
  ])).toEqual([1, 3]);
});


import { gerarConteudoTxt, conferirSelecaoTxt, nomeArquivoTxtUcs } from "./validacaoEnbparTxt";
test("nome do TXT é o número da obra com um 0 no começo", () => {
  expect(nomeArquivoTxtUcs("123")).toBe("0123.txt");
  expect(nomeArquivoTxtUcs(" 123 ")).toBe("0123.txt");
  expect(nomeArquivoTxtUcs("12/34")).toBe("012_34.txt");
});
test("gerar TXT inclui somente UCs escolhidas, uma por linha, sem duplicar e preservando zeros", () => {
  expect(gerarConteudoTxt(["00123", "456", " 00123 "])).toBe("00123\r\n456");
});
test("gerar TXT exige seleção e não aceita UC vazia ou inválida", () => {
  for (const ucs of [[], [null], [""], ["abc"], ["123", "456;789"]]) {
    expect(() => gerarConteudoTxt(ucs)).toThrow();
  }
});
test("confirmação impede gerar se análise saiu da obra ou UC mudou", () => {
  const selecionadas = [{ id_analise: 1, numero_uc: "00123" }];
  expect(() => conferirSelecaoTxt(selecionadas, [])).toThrow();
  expect(() => conferirSelecaoTxt(selecionadas, [{ id_analise: 1, numero_uc: "999" }])).toThrow();
  expect(conferirSelecaoTxt(selecionadas, [...selecionadas, { id_analise: 2, numero_uc: "456" }])).toBe("00123");
});
