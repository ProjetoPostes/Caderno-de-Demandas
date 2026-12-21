import { describe, expect, test } from "bun:test";
import { filtrarCadernoLocal, opcoesCadernoLocal, parametrosCaderno, type FiltrosCaderno } from "./cadernoFiltro";
import type { Caderno } from "@/types/database";

const vazio: FiltrosCaderno = { search: "", numObra: "", status: [], regional: [], localidade: [], controleOs: [], tranche: [], tipoCarta: [], pendencias: [] };
const linha = (p: Partial<Caderno>) => ({ id: "a", numos: 1, numobra: null, nomecli: null, numcpf: null, status: null, regional: null, tranche: null, tipo_carta_enviada: null, ...p }) as Caderno;

describe("filtros do Caderno", () => {
  test("filtros vazios não são enviados ao banco", () => {
    expect(parametrosCaderno(vazio, 2, 150)).toMatchObject({ p_search: null, p_status: null, p_localidade: null, p_controle_os: null, p_pendencias: null, p_page: 2 });
  });
  test("várias opções do mesmo filtro somam resultados", () => {
    const rows = [linha({ id: "1", status: "A" }), linha({ id: "2", status: "B" }), linha({ id: "3", status: "C" })];
    expect(filtrarCadernoLocal(rows, new Map(), { ...vazio, status: ["A", "C"] }).map((r) => r.id)).toEqual(["1", "3"]);
  });
  test("obra com zero à esquerda é encontrada", () => {
    expect(filtrarCadernoLocal([linha({ numobra: "12345" })], new Map(), { ...vazio, numObra: "0012345" })).toHaveLength(1);
  });
  test("Controle OS permite múltiplos valores em conjunto com localidade", () => {
    const rows = [linha({ id: "1", nomelcd: "Palmas", controle_os: "Em ação" }), linha({ id: "2", nomelcd: "Palmas", controle_os: "Concluído" }), linha({ id: "3", nomelcd: "Gurupi", controle_os: "Em ação" }), linha({ id: "4", nomelcd: "Palmas", controle_os: "Pendente" })];
    const filtros = { ...vazio, localidade: ["Palmas"], controleOs: ["Em ação", "Concluído"] };
    expect(filtrarCadernoLocal(rows, new Map(), filtros).map(r => r.id)).toEqual(["1", "2"]);
    expect(parametrosCaderno(filtros, 1, 150).p_controle_os).toEqual(["Em ação", "Concluído"]);
    expect(opcoesCadernoLocal(rows).controle_os).toEqual(["Concluído", "Em ação", "Pendente"]);
  });
  test("OS sem análise conta como pendente", () => {
    expect(filtrarCadernoLocal([linha({})], new Map(), { ...vazio, pendencias: ["cpf"] })).toHaveLength(1);
  });
  test("localidades são combinadas entre si e respeitam os outros filtros", () => {
    const rows = [linha({ id: "1", nomelcd: "Palmas", status: "A" }), linha({ id: "2", nomelcd: "Araguaína", status: "A" }), linha({ id: "3", nomelcd: "Palmas", status: "B" }), linha({ id: "4", nomelcd: "Gurupi", status: "A" })];
    const filtros = { ...vazio, localidade: ["Palmas", "Araguaína"], status: ["A"] };
    expect(filtrarCadernoLocal(rows, new Map(), filtros).map(r => r.id)).toEqual(["1", "2"]);
    expect(parametrosCaderno(filtros, 1, 150).p_localidade).toEqual(["Palmas", "Araguaína"]);
    expect(opcoesCadernoLocal(rows).localidade).toEqual(["Araguaína", "Gurupi", "Palmas"]);
  });
});
