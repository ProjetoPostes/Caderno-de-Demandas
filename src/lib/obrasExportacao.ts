import type { Obra } from "@/types/database";

/**
 * Colunas que a RPC `get_obras_filtradas` devolve além das declaradas em `Obra`.
 * O tipo do banco é externo e não lista todas, então a exportação descreve aqui
 * o que a consulta realmente entrega.
 */
export interface ObraExportavel extends Obra {
  status_unificado?: string | null;
  tranche?: string | null;
  ods?: string | null;
  status_ods?: string | null;
  responsavel?: string | null;
  tipo_atendimento?: string | null;
  nome_lcd?: string | null;
  check_txt?: string | null;
  regulada?: unknown;
  obs?: string | null;
  data_analise?: string | null;
  valor_orcado?: number | string | null;
  valor_realizado?: number | string | null;
  qtd_os?: number | string | null;
}

function valorPlanilha(valor: unknown): string | number {
  if (valor === null || valor === undefined) return "";
  if (typeof valor === "boolean") return valor ? "Sim" : "Não";
  if (typeof valor === "number") return valor;
  return String(valor);
}

/** Converte a obra filtrada em colunas legíveis, com o id_obra na 1ª coluna. */
export function obraParaPlanilha(obra: ObraExportavel): Record<string, unknown> {
  const o = obra as ObraExportavel & Record<string, unknown>;

  return {
    "ID da obra": valorPlanilha(o.id_obra),
    "Num Obra": valorPlanilha(o.num_obra),
    "Status": valorPlanilha(o.status),
    "Status unificado": valorPlanilha(o.status_unificado),
    "SIGCO": valorPlanilha(o.sigco),
    "Tranche": valorPlanilha(o.tranche),
    "Análise": valorPlanilha(o.analise_obra),
    "EnbPar": valorPlanilha(o.cadastro_enbpar),
    "Etapa": valorPlanilha(o.etapa),
    "Regulada": valorPlanilha(o.regulada),
    "ODS": valorPlanilha(o.ods),
    "Status ODS": valorPlanilha(o.status_ods),
    "Responsável": valorPlanilha(o.responsavel),
    "Tipo de atendimento": valorPlanilha(o.tipo_atendimento),
    "Município": valorPlanilha(o.nome_lcd),
    "Check": valorPlanilha(o.check_txt),
    "Observação": valorPlanilha(o.obs),
    "Data da análise": valorPlanilha(o.data_analise),
    "Valor orçado (R$)": valorPlanilha(o.valor_orcado),
    "Valor realizado (R$)": valorPlanilha(o.valor_realizado),
    "OSs": valorPlanilha(o.qtd_os),
    "Criado em": valorPlanilha(o.created_at),
    "Atualizado em": valorPlanilha(o.updated_at),
  };
}
