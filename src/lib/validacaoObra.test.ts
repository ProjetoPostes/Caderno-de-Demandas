import { expect, test } from "bun:test";
import { dadosValidacaoObra, quantidadeValidaObra } from "./validacaoObra";

test("KIT pode ser salvo na obra sem quantidade informada na OS", () => {
  expect(quantidadeValidaObra("kit", "8")).toBe(8);
});

test("Padrão pode ser salvo na obra independentemente do total das OSs", () => {
  expect(quantidadeValidaObra("padrao", "12")).toBe(12);
});

test("quantitativos mantêm a exigência de item e quantidade positiva válida", () => {
  expect(quantidadeValidaObra("outro", "1,5")).toBe(1.5);
  for (const valor of ["", " ", "0", "-1", "abc", "Infinity"]) {
    expect(quantidadeValidaObra("kit", valor)).toBeNull();
  }
  expect(quantidadeValidaObra("", "8")).toBeNull();
});

test("Edição de ODS e Status ODS apenas na interface não altera a validação enviada", () => {
  const dados = dadosValidacaoObra({
    tipo_atendimento: "Melhoria",
    analise_obra: "Análise",
    cadastro_enbpar: "Pendente",
    check_txt: "Sim",
    ...{ ods: "12345", status_ods: "Concluída" },
  });
  expect(dados).not.toHaveProperty("ods");
  expect(dados).not.toHaveProperty("status_ods");
  expect(dados.analise_obra).toBe("Análise");
});

test("a validação envia o usuário escolhido como responsável", () => {
  const dados = dadosValidacaoObra({
    tipo_atendimento: null,
    analise_obra: "Análise",
    cadastro_enbpar: null,
    check_txt: null,
    responsavel: "Ana Silva",
  });
  expect(dados.responsavel).toBe("Ana Silva");
});
test("a validação envia a observação digitada para o campo obs", () => {
  const dados = dadosValidacaoObra({ tipo_atendimento: null, analise_obra: null, cadastro_enbpar: null, check_txt: null, obs: "Poste a conferir" });
  expect(dados.obs).toBe("Poste a conferir");
});

test("TXT validado é enviado para txt_ucs e permite substituir o conteúdo anterior", () => {
  const base = { tipo_atendimento: null, analise_obra: null, cadastro_enbpar: null, check_txt: "Sim" };
  expect(dadosValidacaoObra({ ...base, txt_ucs: "00123\r\n456" }).txt_ucs).toBe("00123\r\n456");
  expect(dadosValidacaoObra({ ...base, txt_ucs: "789" }).txt_ucs).toBe("789");
  expect(dadosValidacaoObra(base)).not.toHaveProperty("txt_ucs");
});
