import type { Caderno } from "@/types/database";

export interface AnaliseCadernoExportavel {
  numero_uc: string | null;
  nome_unidade_consumidora: string | null;
  coordenada_x_solicitacao: number | null;
  coordenada_y_solicitacao: number | null;
}

export type LinhaCadernoExportavel = Caderno & AnaliseCadernoExportavel;
const camposAnalise = ["numero_uc", "nome_unidade_consumidora", "coordenada_x_solicitacao", "coordenada_y_solicitacao"];

/** Cada página já inclui a análise. Falhas nunca geram planilhas parciais. */
export async function lerExportacaoCaderno(
  lerPagina: (page: number, pageSize: number) => Promise<unknown>,
): Promise<LinhaCadernoExportavel[]> {
  const linhas: LinhaCadernoExportavel[] = [];
  const tamanho = 500;
  let total: number | undefined;
  for (let page = 1; ; page++) {
    const resposta = await lerPagina(page, tamanho) as { rows?: LinhaCadernoExportavel[]; total?: number } | null;
    if (!resposta || !Array.isArray(resposta.rows) || !Number.isSafeInteger(resposta.total) || resposta.total! < 0) {
      throw new Error("Resposta inválida da função de exportação do Caderno.");
    }
    if (total !== undefined && total !== resposta.total) throw new Error("Os dados mudaram durante a exportação. Tente novamente.");
    total = resposta.total!;
    for (const linha of resposta.rows) {
      if (!linha || !camposAnalise.every((campo) => Object.prototype.hasOwnProperty.call(linha, campo))) {
        throw new Error("Execute o SQL atualizado get_caderno_filtrado_filtros para exportar os dados da análise.");
      }
    }
    if (resposta.rows.length > tamanho || linhas.length + resposta.rows.length > total) throw new Error("Paginação inválida na exportação do Caderno.");
    linhas.push(...resposta.rows);
    if (linhas.length === total) return linhas;
    if (resposta.rows.length !== tamanho) throw new Error("A função retornou uma exportação incompleta. Tente novamente.");
  }
}

export function colunasAnaliseCaderno(analise?: AnaliseCadernoExportavel) {
  return {
    NUMERO_UC: analise?.numero_uc ?? "",
    NOME_UNIDADE_CONSUMIDORA: analise?.nome_unidade_consumidora ?? "",
    COORDENADA_X_SOLICITACAO: analise?.coordenada_x_solicitacao ?? "",
    COORDENADA_Y_SOLICITACAO: analise?.coordenada_y_solicitacao ?? "",
  };
}