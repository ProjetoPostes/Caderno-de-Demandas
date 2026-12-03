import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { buscarTodos } from "@/lib/buscarTodos";
import { aplicarFiltroColuna } from "@/lib/valoresColuna";
import { resumirOds, type LinhaResumoOds } from "@/lib/resumoOds";
import type { ValorFiltro } from "@/lib/filtrosMulti";

export type Ods = {
  id_ods: number; id_obra: number | null; num_ods: string; status_ods: string | null;
  data_alteracao: string; observacao: string | null; ods_vigente: boolean;
  qtd_previsto: number | null; qtd_realizado: number | null;
  valor_previsto: number | null; valor_realizado: number | null;
  direcionamento: string | null; padroes_tranche: number | null;
  obra?: { num_obra: string | number | null } | null;
};

export type FiltrosOds = { search: string; filters: Record<string, ValorFiltro> };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const tabelaOds = () => (supabase.from as any)("ods");

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function aplicar(q: any, { search, filters }: FiltrosOds) {
  const s = search.trim().replace(/[,()]/g, " ");
  if (s) q = q.or(`num_ods.ilike.%${s}%,direcionamento.ilike.%${s}%,observacao.ilike.%${s}%`);
  for (const [campo, valor] of Object.entries(filters ?? {})) {
    if (campo === "num_ods") { const t = String(valor ?? "").trim(); if (t) q = q.ilike("num_ods", `%${t}%`); continue; }
    if (campo === "vinculo") {
      const v = Array.isArray(valor) ? valor : valor ? [valor] : [];
      if (v.length === 1) q = v[0] === "Vinculadas" ? q.not("id_obra", "is", null) : q.is("id_obra", null);
      continue;
    }
    q = aplicarFiltroColuna(q, campo, valor as string | string[]);
  }
  return q;
}

export function useOdsLista(p: FiltrosOds & { page: number; pageSize: number; sortField: string; sortDir: "asc" | "desc" }) {
  return useQuery({
    queryKey: ["ods", "lista", p],
    queryFn: async () => {
      let q = aplicar(tabelaOds().select("*, obra:id_obra(num_obra)", { count: "exact" }), p);
      q = q.order(p.sortField, { ascending: p.sortDir === "asc" }).order("id_ods").range((p.page - 1) * p.pageSize, p.page * p.pageSize - 1);
      const { data, error, count } = await q;
      if (error) throw error;
      return { rows: (data ?? []) as Ods[], total: count ?? 0 };
    },
  });
}

export function useResumoOds(f: FiltrosOds) {
  return useQuery({
    queryKey: ["ods", "resumo", f],
    queryFn: async () => resumirOds(await buscarTodos<LinhaResumoOds>((head) =>
      aplicar(tabelaOds().select("id_ods, qtd_previsto, qtd_realizado, padroes_tranche", head ? { count: "exact", head: true } : undefined), f).order("id_ods"))),
  });
}

/** Valores distintos para os filtros de Status ODS e Direcionamento. */
export function useOpcoesOds() {
  return useQuery({
    queryKey: ["ods", "opcoes"],
    queryFn: async () => {
      const linhas = await buscarTodos<{ status_ods: string | null; direcionamento: string | null }>((head) =>
        tabelaOds().select("id_ods, status_ods, direcionamento", head ? { count: "exact", head: true } : undefined).order("id_ods"));
      const distintos = (k: "status_ods" | "direcionamento") =>
        Array.from(new Set(linhas.map((l) => l[k]?.trim()).filter(Boolean) as string[])).sort((a, b) => a.localeCompare(b, "pt-BR"));
      return { status: distintos("status_ods"), direcionamento: distintos("direcionamento") };
    },
    staleTime: 5 * 60_000,
  });
}

export function useOdsDetalhe(idOds: number | null) {
  return useQuery({
    queryKey: ["ods", "detalhe", idOds],
    enabled: idOds != null,
    queryFn: async () => {
      const { data, error } = await tabelaOds().select("*, obra:id_obra(num_obra)").eq("id_ods", idOds).maybeSingle();
      if (error) throw error;
      return data as Ods | null;
    },
  });
}
