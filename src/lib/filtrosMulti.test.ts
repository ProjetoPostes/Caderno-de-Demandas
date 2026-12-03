import { describe, expect, test } from "bun:test";
import {
  alternarValorDoFiltro,
  combinacoesDeFiltros,
  filtroEstaVazio,
  mesclarPorChave,
  ordenarRegistros,
  paginarRegistrosMesclados,
  valoresDoFiltro,
  LIMITE_COMBINACOES,
} from "./filtrosMulti";

describe("seleção múltipla de filtros", () => {
  test("um valor continua sendo visto como lista de um item", () => {
    expect(valoresDoFiltro("9ª Tranche")).toEqual(["9ª Tranche"]);
    expect(valoresDoFiltro(["9ª Tranche", "10ª Tranche"])).toEqual(["9ª Tranche", "10ª Tranche"]);
    expect(valoresDoFiltro(undefined)).toEqual([]);
    expect(valoresDoFiltro("")).toEqual([]);
    expect(valoresDoFiltro(["", "9ª Tranche", "9ª Tranche"])).toEqual(["9ª Tranche"]);
  });

  test("marcar e desmarcar mantém a ordem de clique", () => {
    const um = alternarValorDoFiltro(undefined, "9ª Tranche");
    const dois = alternarValorDoFiltro(um, "10ª Tranche");
    expect(dois).toEqual(["9ª Tranche", "10ª Tranche"]);
    expect(alternarValorDoFiltro(dois, "9ª Tranche")).toEqual(["10ª Tranche"]);
    expect(filtroEstaVazio([])).toBe(true);
    expect(filtroEstaVazio(["9ª Tranche"])).toBe(false);
  });

  test("duas tranches viram duas consultas, uma para cada valor", () => {
    expect(combinacoesDeFiltros({ tranche: ["9ª Tranche", "10ª Tranche"] })).toEqual([
      { tranche: "9ª Tranche", filtros: {} },
      { tranche: "10ª Tranche", filtros: {} },
    ]);
  });

  test("um valor por campo continua sendo uma única consulta com tranche separada", () => {
    expect(combinacoesDeFiltros({
      tranche: "9ª Tranche", status: "INDEFERIDA", ods: "45",
    })).toEqual([
      { tranche: "9ª Tranche", filtros: { status: "INDEFERIDA", ods: "45" } },
    ]);
  });

  test("filtros vazios não entram na consulta", () => {
    expect(combinacoesDeFiltros({ tranche: "", status: [], ods: undefined })).toEqual([
      { tranche: null, filtros: {} },
    ]);
  });

  test("campos com várias opções se combinam entre si", () => {
    const combinacoes = combinacoesDeFiltros({
      tranche: ["9ª Tranche", "10ª Tranche"],
      status: ["INDEFERIDA", "ATIVA"],
    });
    expect(combinacoes).toHaveLength(4);
    expect(combinacoes).toContainEqual({ tranche: "9ª Tranche", filtros: { status: "INDEFERIDA" } });
    expect(combinacoes).toContainEqual({ tranche: "10ª Tranche", filtros: { status: "ATIVA" } });
  });

  test("excesso de combinações é recusado em vez de consultar o banco dezenas de vezes", () => {
    // 4 tranches x 3 status = 12, o limite permitido.
    expect(combinacoesDeFiltros({
      tranche: ["7ª Tranche", "8ª Tranche", "9ª Tranche", "10ª Tranche"],
      status: ["A", "B", "C"],
    })).toHaveLength(LIMITE_COMBINACOES);
    // 4 tranches x 4 status = 16, acima do limite.
    expect(LIMITE_COMBINACOES).toBe(12);
    expect(combinacoesDeFiltros({
      tranche: ["7ª Tranche", "8ª Tranche", "9ª Tranche", "10ª Tranche"],
      status: ["A", "B", "C", "D"],
    })).toBeNull();
  });
});

describe("união das combinações", () => {
  const obra = (id: number, num: string, status: string) => ({ id_obra: id, num_obra: num, status });

  test("a mesma obra aparece uma única vez e o total conta a união", () => {
    const resultado = paginarRegistrosMesclados(
      [[obra(1, "10", "A"), obra(2, "20", "A")], [obra(2, "20", "A"), obra(3, "30", "B")]],
      "num_obra", "asc", 1, 10, (o) => o.id_obra,
    );
    expect(resultado.total).toBe(3);
    expect(resultado.rows.map((o) => o.id_obra)).toEqual([1, 2, 3]);
  });

  test("a ordenação numérica da página vale para o resultado unido", () => {
    const resultado = paginarRegistrosMesclados(
      [[obra(1, "99079", "A")], [obra(2, "102100423", "B")]],
      "num_obra", "asc", 1, 10, (o) => o.id_obra,
    );
    expect(resultado.rows.map((o) => o.num_obra)).toEqual(["99079", "102100423"]);
  });

  test("a página seguinte pega os itens que faltam, sem repetir", () => {
    const listas = [[obra(1, "1", "A"), obra(2, "2", "A")], [obra(3, "3", "B")]];
    const primeira = paginarRegistrosMesclados(listas, "num_obra", "asc", 1, 2, (o) => o.id_obra);
    const segunda = paginarRegistrosMesclados(listas, "num_obra", "asc", 2, 2, (o) => o.id_obra);
    expect(primeira.rows.map((o) => o.id_obra)).toEqual([1, 2]);
    expect(segunda.rows.map((o) => o.id_obra)).toEqual([3]);
    expect(segunda.total).toBe(3);
  });

  test("vazios vão para o fim na ordem crescente e para o início na decrescente", () => {
    const linhas = [{ id_obra: 1, status: "A" }, { id_obra: 2, status: null }, { id_obra: 3, status: "B" }];
    expect(ordenarRegistros(linhas, "status", "asc").map((l) => l.status)).toEqual(["A", "B", null]);
    expect(ordenarRegistros(linhas, "status", "desc").map((l) => l.status)).toEqual([null, "B", "A"]);
  });

  test("obras repetidas entre as combinações não se repetem na união", () => {
    expect(mesclarPorChave(
      [[obra(1, "10", "A")], [obra(1, "10", "A"), obra(2, "20", "B")]],
      (o) => o.id_obra,
    ).map((o) => o.id_obra)).toEqual([1, 2]);
  });
});
