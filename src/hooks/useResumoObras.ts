import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { buscarTodos } from "@/lib/buscarTodos";
import { combinacoesOuErro, listarTodasObrasFiltradas } from "@/lib/obrasFiltradas";
import {
  obrasFiltradasParaResumo, parametrosDaCombinacao, somarResumoObras,
  type FiltrosResumoObras, type ObraResumoFonte,
} from "@/lib/resumoObras";

export function useResumoObras(params: FiltrosResumoObras) {
  return useQuery({
    queryKey: ["obras", "resumo", params],
    staleTime: 60_000,
    queryFn: async () => {
      const combinacoes = combinacoesOuErro(params.filters);
      let obras: ObraResumoFonte[];

      if (combinacoes.length === 1) {
        // Caminho rápido: agregação direta no banco.
        const { p_tranche, p_search, p_filters } = parametrosDaCombinacao(combinacoes[0], params.search ?? "");
        const rapido = await supabase.rpc("get_resumo_obras", {
          p_tranche,
          p_search,
          p_filters,
        });
        if (!rapido.error && rapido.data) {
          const r = (Array.isArray(rapido.data) ? rapido.data[0] : rapido.data) as Record<string, unknown> | undefined;
          if (r && (r.total_os !== undefined || r.qtd_os !== undefined || r.numero_os !== undefined)) {
            const n = (v: unknown) => Number(v) || 0;
            return {
              numeroObras: n(r.numero_obras ?? r.total_obras ?? r.total ?? r.count),
              totalOs: n(r.total_os ?? r.qtd_os ?? r.numero_os),
              valorOrcado: n(r.valor_orcado ?? r.total_orcado),
              valorRealizado: n(r.valor_realizado ?? r.total_realizado),
            };
          }
        }
        obras = await obrasFiltradasParaResumo(async (page, pageSize) => {
          const { data, error } = await supabase.rpc("get_obras_filtradas",
            parametrosDaCombinacao(combinacoes[0], params.search ?? "", page, pageSize, "id_obra"));
          if (error) throw error;
          const resultado = data as { rows: ObraResumoFonte[]; total: number } | null;
          return { rows: resultado?.rows ?? [], total: resultado?.total ?? 0 };
        });
      } else {
        // Várias opções marcadas: a soma usa a união de todas as combinações.
        obras = await listarTodasObrasFiltradas<ObraResumoFonte>({
          search: params.search, filters: params.filters,
        });
      }

      // Algumas versões da RPC retornam apenas as colunas da listagem.
      // Completa os valores com leituras da obra, sem mudar a seleção feita pela RPC.
      const incompletas = obras.filter(obra => obra.valor_orcado === undefined || obra.valor_realizado === undefined);
      const valores = new Map<number, ObraResumoFonte>();
      for (let offset = 0; offset < incompletas.length; offset += 200) {
        const ids = incompletas.slice(offset, offset + 200).map(obra => obra.id_obra);
        const linhas = await buscarTodos<ObraResumoFonte>((head) => supabase.from("obra")
          .select("id_obra,valor_orcado,valor_realizado", { count: "exact", head })
          .in("id_obra", ids).order("id_obra"));
        for (const linha of linhas) valores.set(linha.id_obra, linha);
      }
      const semQtdOs = obras.filter(obra => obra.qtd_os === undefined || obra.qtd_os === null);
      let totalOsExtras = 0;
      for (let offset = 0; offset < semQtdOs.length; offset += 200) {
        const ids = semQtdOs.slice(offset, offset + 200).map(obra => obra.id_obra);
        const { count, error } = await supabase
          .from("caderno")
          .select("id_os", { count: "exact", head: true })
          .is("deleted_at", null)
          .in("id_obra", ids);
        if (error) throw error;
        totalOsExtras += count ?? 0;
      }
      const resumo = somarResumoObras(obras.map(obra => {
        if (obra.valor_orcado !== undefined && obra.valor_realizado !== undefined) return obra;
        const valor = valores.get(obra.id_obra);
        if (!valor) throw new Error("Não foi possível consultar os valores de todas as obras filtradas.");
        return { ...valor, qtd_os: obra.qtd_os };
      }));
      return { ...resumo, totalOs: resumo.totalOs + totalOsExtras };
    },
  });
}
