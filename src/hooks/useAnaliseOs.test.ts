import { beforeEach, describe, expect, mock, test } from "bun:test";

const rpc = mock(async (..._args: unknown[]) => ({ data: "analise-123", error: null }));
const leituras: { campos: string; idAnalise?: string }[] = [];
const atualizacoes: { valores: Record<string, unknown>; idAnalise?: string }[] = [];
let gravado: Record<string, unknown> = {};
let erroAtualizacao: Error | null = null;

mock.module("@/integrations/supabase/client", () => ({ supabase: {
  rpc,
  from: (tabela: string) => {
    expect(tabela).toBe("analise_os");
    return {
      select: (campos: string) => {
        const leitura: (typeof leituras)[number] = { campos };
        leituras.push(leitura);
        return { eq: (campo: string, valor: string) => {
          expect(campo).toBe("id_analise");
          leitura.idAnalise = valor;
          return { maybeSingle: async () => ({ data: gravado, error: null }) };
        } };
      },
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
type Dados = Record<string, string | number | boolean | null>;
const salvar = (dados: Dados, concluir = false) => (useSalvarAnalise() as unknown as {
  mutationFn: (args: { idOs: string; dados: Dados; criterios: number[]; concluir: boolean }) => Promise<string>;
}).mutationFn({ idOs: "os-1", dados, criterios: [3], concluir });

const beneficiario = { cpf_validado: "123.456.789-00", validacao_nome: false, nome_validado: "Maria da Silva" };

beforeEach(() => {
  rpc.mockClear(); leituras.length = 0; atualizacoes.length = 0; gravado = {}; erroAtualizacao = null;
});

describe("salvamento da análise da OS em uma única gravação", () => {
  test("envia a validação do beneficiário e as coordenadas da UC dentro da função", async () => {
    const dados = { ...beneficiario, latitude_uc: 816948, longitude_uc: 9356800, casa: "Sim" };
    gravado = { ...beneficiario, latitude_uc: "816948", longitude_uc: 9356800 };

    await expect(salvar(dados, true)).resolves.toBe("analise-123");

    expect(rpc).toHaveBeenCalledWith("salvar_analise_os", { p_id_os: "os-1", p_dados: dados, p_criterios: [3], p_concluir: true });
    expect(leituras).toEqual([{ campos: "cpf_validado, validacao_nome, nome_validado, latitude_uc, longitude_uc", idAnalise: "analise-123" }]);
    expect(atualizacoes).toEqual([]);
  });

  test("com a função antiga, complementa só os campos que ficaram diferentes", async () => {
    gravado = { cpf_validado: "123.456.789-00", validacao_nome: null, nome_validado: null };

    await salvar(beneficiario);

    expect(atualizacoes).toEqual([{ valores: { validacao_nome: false, nome_validado: "Maria da Silva" }, idAnalise: "analise-123" }]);
  });

  test("limpar um campo grava nulo, e falso não é tratado como vazio", async () => {
    gravado = { cpf_validado: "111", validacao_nome: true, nome_validado: "" };

    await salvar({ cpf_validado: null, validacao_nome: false, nome_validado: "" });

    expect(atualizacoes).toEqual([{ valores: { cpf_validado: null, validacao_nome: false }, idAnalise: "analise-123" }]);
  });

  test("campo não enviado não é lido nem apagado", async () => {
    await salvar({ casa: "Nao" });

    expect(leituras).toEqual([]);
    expect(atualizacoes).toEqual([]);
  });

  test("não confunde falha do complemento com salvamento concluído", async () => {
    gravado = { cpf_validado: null, validacao_nome: null, nome_validado: null };
    erroAtualizacao = new Error("Falha ao gravar validação");

    await expect(salvar(beneficiario)).rejects.toThrow("Falha ao gravar validação");
  });
});
