export interface AnaliseCadernoExportavel {
  id_os: string;
  numero_uc: string | null;
  nome_unidade_consumidora: string | null;
  coordenada_x_solicitacao: number | null;
  coordenada_y_solicitacao: number | null;
}

/** Consulta somente as OSs exportadas, sem varrer a tabela de análises. */
export async function lerAnalisesCaderno(
  ids: readonly string[],
  lerLote: (ids: string[]) => Promise<AnaliseCadernoExportavel[]>,
): Promise<Map<string, AnaliseCadernoExportavel>> {
  const unicos = [...new Set(ids.filter(Boolean))];
  const analises = new Map<string, AnaliseCadernoExportavel>();
  for (let inicio = 0; inicio < unicos.length; inicio += 200) {
    const linhas = await lerLote(unicos.slice(inicio, inicio + 200));
    for (const linha of linhas) analises.set(linha.id_os, linha);
  }
  return analises;
}

export function colunasAnaliseCaderno(analise?: AnaliseCadernoExportavel) {
  return {
    NUMERO_UC: analise?.numero_uc ?? "",
    NOME_UNIDADE_CONSUMIDORA: analise?.nome_unidade_consumidora ?? "",
    COORDENADA_X_SOLICITACAO: analise?.coordenada_x_solicitacao ?? "",
    COORDENADA_Y_SOLICITACAO: analise?.coordenada_y_solicitacao ?? "",
  };
}