import { describe, expect, test } from "bun:test";
import {
  alternarValorDoFiltro,
  filtroEstaVazio,
  valoresDoFiltro,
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
});
