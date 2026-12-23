import { supabase } from "@/integrations/supabase/client";
import { parametrosCaderno, type FiltrosCaderno } from "@/lib/cadernoFiltro";
import { lerExportacaoCaderno } from "@/lib/cadernoExportacao";

/** Leitura sob demanda, apenas quando o usuário exporta o XLSX. */
export function carregarExportacaoCaderno(filtros: FiltrosCaderno) {
  return lerExportacaoCaderno(async (page, pageSize) => {
    const { data, error } = await supabase.rpc(
      "get_caderno_filtrado_filtros" as never,
      parametrosCaderno(filtros, page, pageSize) as never,
    );
    if (error) throw new Error(error.message);
    return data;
  });
}