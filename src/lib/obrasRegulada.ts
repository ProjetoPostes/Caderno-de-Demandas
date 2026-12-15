/**
 * Regra de exibição do campo `regulada` da obra.
 *
 * A RPC `get_obras_filtradas` pode não selecionar a coluna nova, então a tela e
 * a exportação completam o valor lendo a tabela `obra` — sem sobrescrever o que
 * a RPC já devolveu.
 */
export interface LinhaComRegulada {
  id_obra: number;
  regulada?: unknown;
}

/** Booleanos viram Sim/Não; texto passa direto; vazio vira traço. */
export function rotuloRegulada(valor: unknown): string {
  if (valor === true) return "Sim";
  if (valor === false) return "Não";
  if (valor === null || valor === undefined || valor === "") return "-";
  return String(valor);
}

/** true quando alguma linha ainda não traz o campo. */
export function faltaRegulada(rows: readonly LinhaComRegulada[]): boolean {
  return rows.some((row) => row.regulada === undefined);
}

/** Preenche só as linhas sem o campo, preservando o que a RPC já devolveu. */
export function mesclarRegulada<T extends LinhaComRegulada>(
  rows: readonly T[],
  valores: ReadonlyMap<number, unknown>,
): T[] {
  return rows.map((row) =>
    row.regulada === undefined && valores.has(row.id_obra)
      ? ({ ...row, regulada: valores.get(row.id_obra) } as T)
      : row,
  );
}
