import { describe, expect, it } from "bun:test";
import { erroLocal, mensagemErroSegura } from "./mensagemErro";

const ERRO_SCHEMA_CACHE = {
  code: "PGRST202",
  message:
    "Could not find the function public.get_logs_auditoria without parameters in the schema cache",
};

describe("mensagemErroSegura", () => {
  it("nunca mostra o nome da função nem o schema cache", () => {
    const mensagem = mensagemErroSegura(ERRO_SCHEMA_CACHE);

    expect(mensagem).not.toContain("get_logs_auditoria");
    expect(mensagem).not.toContain("schema cache");
    expect(mensagem).not.toContain("public.");
    expect(mensagem).toBe("Esta opção ainda não está disponível no sistema. Avise o administrador.");
  });

  it("traduz erro de função ausente vindo só do texto", () => {
    const mensagem = mensagemErroSegura(
      new Error(
        "Could not find the function public.get_historico_os in the schema cache",
      ),
    );

    expect(mensagem).toBe("Esta opção ainda não está disponível no sistema. Avise o administrador.");
  });

  it("traduz bloqueio de permissão sem expor a política", () => {
    const mensagem = mensagemErroSegura({
      code: "42501",
      message: "new row violates row-level security policy for table \"caderno\"",
    });

    expect(mensagem).toBe("Você não tem permissão para realizar esta operação.");
    expect(mensagem).not.toContain("caderno");
  });

  it("mantém mensagens que escrevemos nós mesmos", () => {
    expect(mensagemErroSegura(erroLocal("Selecione um arquivo .txt."))).toBe(
      "Selecione um arquivo .txt.",
    );
  });

  it("usa o fallback para erro que não sabemos classificar", () => {
    expect(mensagemErroSegura(new Error("boom"), "Não foi possível exportar as obras.")).toBe(
      "Não foi possível exportar as obras.",
    );
  });

  it("não deixa vazar o texto de um erro comum do banco", () => {
    const mensagem = mensagemErroSegura(
      new Error('column "numcpf" does not exist'),
      "Não foi possível listar as obras.",
    );

    expect(mensagem).toBe("Não foi possível listar as obras.");
    expect(mensagem).not.toContain("numcpf");
  });
});
