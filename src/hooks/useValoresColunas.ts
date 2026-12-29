import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { valoresUnicosColuna, FILTRO_NULO, type OpcaoColuna } from "@/lib/valoresColuna";

export interface FonteFiltros {
  tabela: "obra" | "prioritario" | "localidade" | "historico_os";
  chave: string;
  incluirVazios?: boolean;
}

/** As opções vêm somente destas funções (SELECT DISTINCT no banco): sem elas, o erro aparece na tela. */
const RPC_FILTROS: Record<FonteFiltros["tabela"], string> = {
  obra: "get_filtros_obras",
  prioritario: "get_filtros_prioritarios",
  localidade: "get_filtros_localidades",
  historico_os: "get_filtros_historico_os",
};

export async function buscarFiltrosRpc(nome: string): Promise<Record<string, string[]>> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase.rpc as any)(nome);
  if (error) throw error;
  return (data ?? {}) as Record<string, string[]>;
}

export async function buscarValoresColunas(fonte: FonteFiltros, colunas: string[]): Promise<Record<string, OpcaoColuna[]>> {
  const incluirVazios = fonte.incluirVazios ?? true;
  const resultado: Record<string, OpcaoColuna[]> = {};
  const rpc = RPC_FILTROS[fonte.tabela];
  const dados = await buscarFiltrosRpc(rpc);
  for (const campo of colunas) {
    if (!Array.isArray(dados[campo])) continue;
    const opcoes = valoresUnicosColuna(dados[campo], false);
    resultado[campo] = incluirVazios ? [{ value: FILTRO_NULO, label: "Não informado" }, ...opcoes] : opcoes;
  }
  const restantes = colunas.filter(c => !resultado[c]);
  if (!restantes.length) return resultado;
  throw new Error(`A função ${rpc} não devolveu as opções de: ${restantes.join(", ")}.`);
}

export function useValoresColunas(fonte: FonteFiltros | undefined, campos: string[]) {
  const colunas = [...new Set(campos)].sort();
  return useQuery({
    queryKey: ["valores-colunas", fonte, colunas],
    enabled: !!fonte && colunas.length > 0,
    staleTime: 10 * 60 * 1000,
    queryFn: async (): Promise<Record<string, OpcaoColuna[]>> =>
      !fonte || colunas.length === 0 ? {} : buscarValoresColunas(fonte, colunas),
  });
}
