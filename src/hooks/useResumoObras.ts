import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  conferirVariasOpcoes, lerResumoObras, parametrosObras, type FiltrosResumoObras, type ResumoObras,
} from "@/lib/resumoObras";

/** Totais dos cards: a mesma seleção da lista, somada no banco por `get_resumo_obras`. */
export function useResumoObras(params: FiltrosResumoObras) {
  return useQuery({
    queryKey: ["obras", "resumo", params],
    staleTime: 60_000,
    queryFn: async (): Promise<ResumoObras> => {
      const { p_tranche, p_search, p_filters } = parametrosObras(params);
      const { data, error } = await supabase.rpc("get_resumo_obras", { p_tranche, p_search, p_filters });
      if (error) throw error;
      conferirVariasOpcoes(data, params.filters);
      return lerResumoObras(data);
    },
  });
}
