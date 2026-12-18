/**
 * Ordenação da lista de OSs da validação da obra.
 *
 * A lista é apresentada por nome do cliente, em ordem alfabética, sem diferenciar
 * maiúsculas/minúsculas e sem diferenciar acentos ("Jose" e "José" ficam juntos).
 * OSs sem nome de cliente vão para o final, preservando a ordem relativa entre si.
 */

const COMPARADOR = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true });

interface ComCliente {
  cliente?: { nome?: string | null } | null;
}

function nomeDoCliente(item: unknown): string {
  const cliente = (item as ComCliente | null | undefined)?.cliente;
  return cliente?.nome?.trim() ?? "";
}

/**
 * Devolve uma nova lista ordenada alfabeticamente pelo nome do cliente.
 * Não altera a lista recebida e mantém a ordem original em empates.
 */
export function ordenarPorNomeCliente<T>(lista: readonly T[]): T[] {
  return lista
    .map((item, indice) => ({ item, indice }))
    .sort((a, b) => {
      const nomeA = nomeDoCliente(a.item);
      const nomeB = nomeDoCliente(b.item);

      if (!nomeA && !nomeB) return a.indice - b.indice;
      if (!nomeA) return 1;
      if (!nomeB) return -1;

      const ordem = COMPARADOR.compare(nomeA, nomeB);
      return ordem !== 0 ? ordem : a.indice - b.indice;
    })
    .map(({ item }) => item);
}
