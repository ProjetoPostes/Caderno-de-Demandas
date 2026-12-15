import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { buscarTodos } from "@/lib/buscarTodos";

const LOTE = 200;

/**
 * Lê `regulada` direto da tabela `obra`, em lotes, para as obras informadas.
 * Usado quando a RPC da listagem ainda não seleciona a coluna.
 */
export async function carregarRegulada(ids: readonly number[]): Promise<Map<number, unknown>> {
  const valores = new Map<number, unknown>();
  for (let offset = 0; offset < ids.length; offset += LOTE) {
    const lote = ids.slice(offset, offset + LOTE);
    const linhas = await buscarTodos<{ id_obra: number; regulada: unknown }>((head) =>
      supabase
        .from("obra")
        .select("id_obra, regulada", { count: "exact", head })
        .in("id_obra", lote)
        .order("id_obra"),
    );
    for (const linha of linhas) valores.set(linha.id_obra, linha.regulada);
  }
  return valores;
}

/** Complementa a lista da RPC quando ela ainda não devolve o campo `regulada`. */
export function useObrasRegulada(ids: number[]) {
  return useQuery({
    queryKey: ["obras", "regulada", ids],
    enabled: ids.length > 0,
    staleTime: 60_000,
    queryFn: () => carregarRegulada(ids),
  });
}
