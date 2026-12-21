import { keepPreviousData, useQuery, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { buscarTodos } from "@/lib/buscarTodos";
import type { Caderno } from "@/types/database";
import {
  filtrarCadernoLocal, opcoesCadernoLocal, parametrosCaderno,
  type AnalisePendencia, type FiltrosCaderno, type OpcoesCaderno,
} from "@/lib/cadernoFiltro";

export interface PaginaCaderno { rows: Caderno[]; total: number; opcoes: OpcoesCaderno; localidadeDisponivel?: boolean; controleOsDisponivel?: boolean }

const funcaoAusente = (e: { code?: string; message?: string }) =>
  e.code === "PGRST202" || e.code === "42883" || /get_caderno_filtrado/.test(e.message ?? "");

/** Caminho antigo (base inteira no navegador), usado só se a RPC ainda não foi criada. */
async function paginaLocal(qc: QueryClient, f: FiltrosCaderno, page: number, pageSize: number): Promise<PaginaCaderno> {
  const rows = await qc.fetchQuery({
    queryKey: ["caderno", "all"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_caderno_full", { p_show_deleted: false });
      if (error) throw error;
      return (data as unknown as Caderno[]) ?? [];
    },
  });
  let analises = new Map<string, AnalisePendencia>();
  if (f.pendencias.length) {
    const lista = await qc.fetchQuery({
      queryKey: ["analises-atuais-pendencias"],
      queryFn: () => {
        const sel = "id_os, validacao_municipio, validacao_cpf, enquadramento_beneficiario, coordenadas_conferidas, comunidade_validada, nome_consumidor_validado, casa";
        return buscarTodos<AnalisePendencia>((head) =>
          head
            ? supabase.from("analise_os").select("id_os", { count: "exact", head: true }).eq("analise_atual", true).is("deleted_at", null)
            : supabase.from("analise_os").select(sel).eq("analise_atual", true).is("deleted_at", null).order("id_os", { ascending: true }));
      },
    });
    analises = new Map(lista.map((a) => [a.id_os, a]));
  }
  const filtradas = filtrarCadernoLocal(rows, analises, f);
  const inicio = (page - 1) * pageSize;
  return { rows: filtradas.slice(inicio, inicio + pageSize), total: filtradas.length, opcoes: opcoesCadernoLocal(rows) };
}

export async function buscarPaginaCaderno(qc: QueryClient, f: FiltrosCaderno, page: number, pageSize: number): Promise<PaginaCaderno> {
  let { data, error } = await supabase.rpc("get_caderno_filtrado_filtros" as never, parametrosCaderno(f, page, pageSize) as never);
  let controleOsDisponivel = true;
  const { p_controle_os, ...parametrosLocalidade } = parametrosCaderno(f, page, pageSize);
  if (error && (error.code === "PGRST202" || error.code === "42883")) {
    if (f.controleOs.length) throw new Error("O filtro Controle OS precisa da atualização SQL get_caderno_filtrado_filtros. Os resultados não foram filtrados.");
    controleOsDisponivel = false;
    const anterior = await supabase.rpc("get_caderno_filtrado_localidade" as never, parametrosLocalidade as never);
    data = anterior.data;
    error = anterior.error;
  }
  let localidadeDisponivel = true;
  if (error && (error.code === "PGRST202" || error.code === "42883")) {
    if (f.localidade.length) throw new Error("O filtro de localidade precisa da atualização SQL get_caderno_filtrado_localidade. Os resultados não foram filtrados.");
    localidadeDisponivel = false;
    const { p_localidade, ...parametrosAntigos } = parametrosLocalidade;
    const anterior = await supabase.rpc("get_caderno_filtrado" as never, parametrosAntigos as never);
    data = anterior.data;
    error = anterior.error;
  }
  if (error) {
    if (funcaoAusente(error)) return paginaLocal(qc, f, page, pageSize);
    throw error;
  }
  const r = (data ?? {}) as Partial<PaginaCaderno>;
  return { rows: r.rows ?? [], total: Number(r.total ?? 0), opcoes: { ...opcoesCadernoLocal([]), ...(r.opcoes ?? {}) }, localidadeDisponivel, controleOsDisponivel };
}

export function useCadernoFiltrado(qc: QueryClient, f: FiltrosCaderno, page: number, pageSize: number) {
  return useQuery({
    queryKey: ["caderno", "filtrado", f, page, pageSize],
    queryFn: () => buscarPaginaCaderno(qc, f, page, pageSize),
    placeholderData: keepPreviousData,
  });
}
