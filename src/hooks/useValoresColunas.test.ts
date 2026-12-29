import { beforeEach, expect, mock, test } from "bun:test";

let resposta: { data: unknown; error: unknown } = { data: null, error: null };
const rpc = mock(async (..._args: unknown[]) => resposta);
const from = mock((_tabela: string) => { throw new Error("não deve consultar a tabela"); });
mock.module("@/integrations/supabase/client", () => ({ supabase: { rpc, from } }));
mock.module("@tanstack/react-query", () => ({ useQuery: (opts: unknown) => opts, useMutation: mock(), useQueryClient: mock() }));
mock.module("@/contexts/AuthContext", () => ({ useAuth: mock() }));
mock.module("sonner", () => ({ toast: {} }));
const { buscarValoresColunas } = await import("./useValoresColunas");
const { useMunicipiosLocalidade } = await import("./useTabelasOperacionais");

beforeEach(() => { rpc.mockClear(); from.mockClear(); });

test("Localidades lê as opções somente da função do banco", async () => {
  resposta = { data: { cod_lcd: ["0001"], nome_lcd: ["Palmas", "Araguaína"], regional: [] }, error: null };
  const r = await buscarValoresColunas({ tabela: "localidade", chave: "id_loc" }, ["cod_lcd", "nome_lcd", "regional"]);
  expect(rpc.mock.calls).toEqual([["get_filtros_localidades"]]);
  expect(from).not.toHaveBeenCalled();
  expect(r.nome_lcd.map((o) => o.label)).toEqual(["Não informado", "Araguaína", "Palmas"]);
  expect(r.regional.map((o) => o.label)).toEqual(["Não informado"]);
});

test("Histórico OS usa a própria função", async () => {
  resposta = { data: { campo: ["status"], valor_new: ["A"] }, error: null };
  await buscarValoresColunas({ tabela: "historico_os", chave: "id" }, ["campo", "valor_new"]);
  expect(rpc.mock.calls).toEqual([["get_filtros_historico_os"]]);
  expect(from).not.toHaveBeenCalled();
});

test("função com erro falha sem baixar a tabela", async () => {
  resposta = { data: null, error: { code: "PGRST202", message: "função não encontrada" } };
  await expect(buscarValoresColunas({ tabela: "localidade", chave: "id_loc" }, ["nome_lcd"])).rejects.toMatchObject({ code: "PGRST202" });
  expect(from).not.toHaveBeenCalled();
});

test("coluna que a função não devolve falha sem baixar a tabela", async () => {
  resposta = { data: { campo: ["status"] }, error: null };
  await expect(buscarValoresColunas({ tabela: "historico_os", chave: "id" }, ["campo", "valor_new"])).rejects.toThrow("valor_new");
  expect(from).not.toHaveBeenCalled();
});

test("Obras e Prioritários também não baixam a tabela quando a função falha ou vem incompleta", async () => {
  resposta = { data: { status: ["ATIVA"], etapa: ["Projeto"] }, error: null };
  const r = await buscarValoresColunas({ tabela: "obra", chave: "id_obra", incluirVazios: false }, ["status", "etapa"]);
  expect(rpc.mock.calls).toEqual([["get_filtros_obras"]]);
  expect(r.status.map((o) => o.label)).toEqual(["ATIVA"]);
  resposta = { data: { tranche: ["7ª Tranche"] }, error: null };
  await expect(buscarValoresColunas({ tabela: "prioritario", chave: "id" }, ["tranche", "decisao"])).rejects.toThrow("decisao");
  resposta = { data: null, error: { code: "PGRST202", message: "função não encontrada" } };
  await expect(buscarValoresColunas({ tabela: "obra", chave: "id_obra" }, ["status"])).rejects.toMatchObject({ code: "PGRST202" });
  expect(from).not.toHaveBeenCalled();
});

test("municípios falham quando a função falha, sem baixar a tabela", async () => {
  const q = useMunicipiosLocalidade() as unknown as { queryFn: () => Promise<string[]> };
  resposta = { data: null, error: { code: "42501", message: "permission denied" } };
  await expect(q.queryFn()).rejects.toMatchObject({ code: "42501" });
  expect(from).not.toHaveBeenCalled();
  resposta = { data: [" Palmas ", { nome_lcd: "Araguaína" }, ""], error: null };
  expect(await q.queryFn()).toEqual(["Araguaína", "Palmas"]);
});
