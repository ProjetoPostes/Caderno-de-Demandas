import { buscarTodos } from "./buscarTodos";

export interface ItemEnvioDemanda {
  numos?: number;
  numobra?: string | number | null;
}

export function obrasSemOs(itens: ItemEnvioDemanda[]): string[] {
  return [...new Set(itens.filter(i => !i.numos && i.numobra != null)
    .map(i => String(i.numobra)))].sort();
}

export function itensPorTipo(itens: ItemEnvioDemanda[], tipo: "os" | "obra"): ItemEnvioDemanda[] {
  const unicos = new Map<string, ItemEnvioDemanda>();
  for (const item of itens) {
    const valor = tipo === "os" ? item.numos : item.numobra;
    if (valor) unicos.set(String(valor), item);
  }
  return [...unicos.values()];
}

/** Resolve obras em lotes e lê todas as OSs ativas, mesmo com limite de linhas do servidor. */
export async function buscarOssDasObras(client: { from: (table: string) => any }, numeros: string[]): Promise<ItemEnvioDemanda[]> {
  const resultado: ItemEnvioDemanda[] = [];
  for (let inicio = 0; inicio < numeros.length; inicio += 100) {
    const lote = numeros.slice(inicio, inicio + 100);
    const obras = await buscarTodos<{ id_obra: string; num_obra: string | number }>(head => client.from("obra")
      .select("id_obra,num_obra", { count: "exact", head })
      .is("deleted_at", null).in("num_obra", lote).order("id_obra"));
    if (obras.length !== lote.length) throw new Error("Não foi possível localizar todas as obras selecionadas.");
    const numerosPorId = new Map(obras.map(o => [o.id_obra, o.num_obra]));
    const oss = await buscarTodos<{ id_os: string; id_obra: string; num_os: number }>(head => client.from("caderno")
      .select("id_os,id_obra,num_os", { count: "exact", head })
      .is("deleted_at", null).in("id_obra", obras.map(o => o.id_obra))
      .order("id_os"));
    resultado.push(...oss.map(os => ({ numos: Number(os.num_os), numobra: numerosPorId.get(os.id_obra) })));
  }
  return itensPorTipo(resultado, "os");
}