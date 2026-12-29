import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface RemetenteDemanda {
  user_id: string;
  nome: string;
  avatar_url: string | null;
}

export function useRemetentesDemandas(userIds: Array<string | null | undefined>) {
  const idsUnicos = useMemo(() => {
    const set = new Set<string>();
    for (const id of userIds) {
      const limpo = id?.trim();
      if (limpo) set.add(limpo);
    }
    return Array.from(set).sort();
  }, [userIds]);

  const { data } = useQuery({
    queryKey: ["remetentes-demandas", idsUnicos],
    queryFn: async () => {
      if (!idsUnicos.length) return {} as Record<string, RemetenteDemanda>;
      const { data: rows, error } = await (supabase.rpc as any)("get_remetentes_demandas", {
        p_user_ids: idsUnicos,
      });
      if (error || !Array.isArray(rows)) return {} as Record<string, RemetenteDemanda>;
      const mapa: Record<string, RemetenteDemanda> = {};
      for (const row of rows as RemetenteDemanda[]) {
        if (row?.user_id) mapa[row.user_id] = row;
      }
      return mapa;
    },
    enabled: idsUnicos.length > 0,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  return data ?? {};
}