import { beforeEach, expect, mock, test } from "bun:test";

const paginas: Record<number, unknown> = {};
type Parametros = { p_pagina: number; p_tamanho: number; p_busca: string | null };
const rpc = mock(async (_nome: string, params: Parametros) => ({ data: paginas[params.p_pagina], error: null as unknown }));
const from = mock(() => { throw new Error("a tabela não deve ser consultada"); });
mock.module("@/integrations/supabase/client", () => ({ supabase: { rpc, from } }));
mock.module("@tanstack/react-query", () => ({ useQuery: (opts: unknown) => opts, useMutation: mock(), useQueryClient: mock() }));
mock.module("@/contexts/AuthContext", () => ({ useAuth: mock() }));
mock.module("sonner", () => ({ toast: {} }));
const { usePrioritarios, buscarPrioritariosFiltrados } = await import("./useTabelasOperacionais");

beforeEach(() => { rpc.mockClear(); for (const k of Object.keys(paginas)) delete paginas[Number(k)]; });

test("lista e cards vêm da mesma chamada, com obra e CPF normalizados", async () => {
  paginas[2] = { rows: [{ id: "a" }], total: 21, com_tranche: 9, check_po: 4, impedimento: 2 };
  const q = usePrioritarios({ page: 2, pageSize: 20, search: "123.456", sortField: "tranche", sortDir: "desc", filters: {
    obra: "005807", decisao: ["MANTIDO", "Ajustar"],
  } }) as unknown as { queryFn: () => Promise<unknown> };

  expect(await q.queryFn()).toEqual({
    rows: [{ id: "a" }], total: 21,
    kpis: { total: 21, comTranche: 9, checkPo: 4, impedimento: 2 },
  });
  expect(rpc).toHaveBeenCalledTimes(1);
  expect(rpc).toHaveBeenCalledWith("get_prioritarios_filtrados", {
    p_busca: "123.456", p_busca_cpf: "123456", p_cpf: null, p_num_obra: "5807",
    p_filtros: { decisao: { valores: ["MANTIDO", "Ajustar"], nulo: false } },
    p_preenchimento: {}, p_ordem: "tranche", p_direcao: "desc", p_pagina: 2, p_tamanho: 20,
  });
  expect(from).not.toHaveBeenCalled();
});

test("exportação percorre todos os lotes do resultado filtrado", async () => {
  const lote = (inicio: number, quantidade: number) => Array.from({ length: quantidade }, (_, i) => ({ id: inicio + i }));
  paginas[1] = { rows: lote(0, 1000), total: 1500 };
  paginas[2] = { rows: lote(1000, 500), total: 1500 };

  const registros = await buscarPrioritariosFiltrados({ search: "maria", filters: { decisao: "MANTIDO" } });

  expect(registros).toHaveLength(1500);
  expect(registros.at(-1) as unknown).toEqual({ id: 1499 });
  expect(rpc.mock.calls.map((c) => [c[1].p_pagina, c[1].p_tamanho])).toEqual([[1, 1000], [2, 1000]]);
  expect(rpc.mock.calls[0][1].p_busca).toBe("maria");
});

test("erro da função não é confundido com lista vazia", async () => {
  rpc.mockImplementationOnce(async () => ({ data: null, error: Object.assign(new Error("permission denied"), { code: "42501" }) }));
  const q = usePrioritarios() as unknown as { queryFn: () => Promise<unknown> };
  await expect(q.queryFn()).rejects.toThrow("permission denied");
});

test("função ausente vira erro, sem consultar a tabela", async () => {
  rpc.mockImplementation(async () => ({ data: null, error: { code: "PGRST202", message: "função não encontrada" } }));
  const q = usePrioritarios() as unknown as { queryFn: () => Promise<unknown> };
  await expect(q.queryFn()).rejects.toMatchObject({ code: "PGRST202" });
  await expect(buscarPrioritariosFiltrados()).rejects.toMatchObject({ code: "PGRST202" });
  expect(from).not.toHaveBeenCalled();
});

test("exportação incompleta é recusada em vez de sair pela metade", async () => {
  rpc.mockImplementation(async (_nome: string, params: Parametros) => ({ data: params.p_pagina === 1 ? { rows: [{ id: 1 }], total: 3 } : { rows: [], total: 3 }, error: null }));
  await expect(buscarPrioritariosFiltrados()).rejects.toThrow("todos os prioritários");
});
