import { expect, test } from "bun:test";
import { buscarOssDasObras, obrasSemOs, itensPorTipo } from "./ossParaDemanda";

test("somente obras sem OS precisam de busca; seleções avulsas do Caderno são preservadas", () => {
  expect(obrasSemOs([{ numos: 0, numobra: "10" }, { numos: 0, numobra: "10" }, { numos: 30, numobra: "20" }])).toEqual(["10"]);
  expect(itensPorTipo([{ numos: 30 }, { numos: 30 }, { numos: 0, numobra: "10" }], "os")).toEqual([{ numos: 30 }]);
});

test("envio por obra não transforma números de obra em OS e não repete obras", () => {
  expect(itensPorTipo([{ numos: 30, numobra: "10" }, { numos: 40, numobra: "10" }], "obra")).toEqual([{ numos: 40, numobra: "10" }]);
  expect(itensPorTipo([{ numos: 0, numobra: "10" }], "os")).toEqual([]);
});

function clienteFalso(falhar = false) {
  const obras = [{ id_obra: "a", num_obra: "10" }, { id_obra: "b", num_obra: "20" }];
  const oss = Array.from({ length: 7 }, (_, n) => ({ id_os: String(n), id_obra: n < 4 ? "a" : "b", num_os: 100 + n }));
  return { from: (tabela: string) => {
    let rows: any[] = tabela === "obra" ? obras : oss;
    let head = false;
    const query: any = {
      select: (_: string, options: { head: boolean }) => { head = options.head; return query; },
      is: () => query,
      in: (campo: string, valores: unknown[]) => { rows = rows.filter(r => valores.includes(String(r[campo]))); return query; },
      order: () => query,
      then: (resolve: any) => Promise.resolve({ count: rows.length, data: head ? null : rows, error: null }).then(resolve),
      range: async (start: number, end: number) => ({
        data: rows.slice(start, Math.min(end + 1, start + 2)),
        error: falhar && tabela === "caderno" && start > 0 ? new Error("Falha na leitura") : null,
      }),
    };
    return query;
  } };
}

test("envia todas as OSs de várias obras, incluindo páginas posteriores", async () => {
  const itens = await buscarOssDasObras(clienteFalso(), ["10", "20"]);
  expect(itens.map(i => i.numos)).toEqual([100, 101, 102, 103, 104, 105, 106]);
  expect(itens.map(i => i.numobra)).toEqual(["10", "10", "10", "10", "20", "20", "20"]);
});

test("não envia uma lista parcial quando a leitura de outra página falha", async () => {
  await expect(buscarOssDasObras(clienteFalso(true), ["10", "20"])).rejects.toThrow("Falha na leitura");
});