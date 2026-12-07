import { expect, test } from "bun:test";
import { dadosValidacaoObra } from "./validacaoObra";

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
