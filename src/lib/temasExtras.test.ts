import { describe, expect, test } from "bun:test";
import { ehTemaExtra, registrarClique } from "./temasExtras";

describe("temas extras", () => {
  test("lavanda e floresta são extras; claro não", () => {
    expect(ehTemaExtra("lavanda")).toBe(true);
    expect(ehTemaExtra("floresta")).toBe(true);
    expect(ehTemaExtra("light")).toBe(false);
  });
  test("3 cliques em até 1,5s desbloqueiam", () => {
    let r = registrarClique([], 0);
    r = registrarClique(r.cliques, 500);
    expect(r.desbloqueia).toBe(false);
    expect(registrarClique(r.cliques, 1000).desbloqueia).toBe(true);
  });
  test("cliques espaçados não desbloqueiam", () => {
    let r = registrarClique([], 0);
    r = registrarClique(r.cliques, 1000);
    expect(registrarClique(r.cliques, 2000).desbloqueia).toBe(false);
  });
});
