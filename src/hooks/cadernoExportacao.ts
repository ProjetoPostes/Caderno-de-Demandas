import { supabase } from "@/integrations/supabase/client";
import { buscarTodos } from "@/lib/buscarTodos";
import { lerAnalisesCaderno, type AnaliseCadernoExportavel } from "@/lib/cadernoExportacao";

/** Leitura sob demanda, apenas quando o usuário exporta o XLSX. */
export function carregarAnalisesCaderno(ids: readonly string[]) {
  return lerAnalisesCaderno(ids, (lote) =>
    buscarTodos<AnaliseCadernoExportavel>((head) =>
      supabase.from("analise_os")
        .select("id_os, numero_uc, nome_unidade_consumidora, coordenada_x_solicitacao, coordenada_y_solicitacao", { count: "exact", head })
        .in("id_os", lote)
        .eq("analise_atual", true)
        .is("deleted_at", null)
        .order("id_os")
        .order("id_analise"),
    ),
  );
}