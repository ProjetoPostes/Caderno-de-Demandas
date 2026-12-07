import { describe, expect, test } from "bun:test";
import { filtrarCadernoLocal, parametrosCaderno, type FiltrosCaderno } from "./cadernoFiltro";
import type { Caderno } from "@/types/database";

const vazio: FiltrosCaderno = { search: "", numObra: "", status: [], regional: [], tranche: [], tipoCarta: [], pendencias: [] };
const linha = (p: Partial<Caderno>) => ({ id: "a", numos: 1, numobra: null, nomecli: null, numcpf: null, status: null, regional: null, tranche: null, tipo_carta_enviada: null, ...p }) as Caderno;

describe("filtros do Caderno", () => {
  test("filtros vazios não são enviados ao banco", () => {
    expect(parametrosCaderno(vazio, 2, 150)).toMatchObject({ p_search: null, p_status: null, p_pendencias: null, p_page: 2 });
  });
  test("várias opções do mesmo filtro somam resultados", () => {
    const rows = [linha({ id: "1", status: "A" }), linha({ id: "2", status: "B" }), linha({ id: "3", status: "C" })];
    expect(filtrarCadernoLocal(rows, new Map(), { ...vazio, status: ["A", "C"] }).map((r) => r.id)).toEqual(["1", "3"]);
  });
  test("obra com zero à esquerda é encontrada", () => {
    expect(filtrarCadernoLocal([linha({ numobra: "12345" })], new Map(), { ...vazio, numObra: "0012345" })).toHaveLength(1);
  });
  test("OS sem análise conta como pendente", () => {
    expect(filtrarCadernoLocal([linha({})], new Map(), { ...vazio, pendencias: ["cpf"] })).toHaveLength(1);
  });
});
