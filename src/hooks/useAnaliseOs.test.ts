import { describe, expect, mock, test } from "bun:test";

const rpc = mock(async () => ({ data: "analise-123", error: null }));
const atualizacoes: { valores: Record<string, unknown>; idAnalise?: string }[] = [];
let erroAtualizacao: Error | null = null;

mock.module("@/integrations/supabase/client", () => ({ supabase: {
  rpc,
  from: (tabela: string) => {
    expect(tabela).toBe("analise_os");
    return {
      update: (valores: Record<string, unknown>) => {
        const atualizacao: (typeof atualizacoes)[number] = { valores };
        atualizacoes.push(atualizacao);
        return {
          eq: async (campo: string, valor: string) => {
            expect(campo).toBe("id_analise");
            atualizacao.idAnalise = valor;
            return { error: erroAtualizacao };
          },
        };
      },
    };
  },
} }));
mock.module("@tanstack/react-query", () => ({
  useQuery: (options: unknown) => options,
  useMutation: (options: unknown) => options,
  useQueryClient: () => ({ invalidateQueries: mock() }),
}));

const { useSalvarAnalise } = await import("./useAnaliseOs");
const mutation = () => useSalvarAnalise() as unknown as {
  mutationFn: (args: { idOs: string; dados: Record<string, string | boolean | null>; criterios: number[]; concluir: boolean }) => Promise<string>;
};

describe("gravação da validação do beneficiário", () => {
  test("grava CPF validado, validação do nome e nome validado na análise atual", async () => {
    atualizacoes.length = 0;
    erroAtualizacao = null;
    const dados = {
      cpf_validado: "123.456.789-00",
      validacao_nome: false,
      nome_validado: "Maria da Silva",
    };

    await expect(mutation().mutationFn({ idOs: "os-1", dados, criterios: [], concluir: false })).resolves.toBe("analise-123");
    expect(rpc).toHaveBeenCalledWith("salvar_analise_os", {
      p_id_os: "os-1",
      p_dados: {},
      p_criterios: [],
      p_concluir: false,
    });
    expect(atualizacoes).toEqual([{ valores: dados, idAnalise: "analise-123" }]);
  });

  test("não confunde falha da gravação dos campos com salvamento concluído", async () => {
    erroAtualizacao = new Error("Falha ao gravar validação");
    try {
      await expect(mutation().mutationFn({
        idOs: "os-1",
        dados: { cpf_validado: null, validacao_nome: null, nome_validado: null },
        criterios: [],
        concluir: false,
      })).rejects.toThrow("Falha ao gravar validação");
    } finally {
      erroAtualizacao = null;
    }
  });
});
