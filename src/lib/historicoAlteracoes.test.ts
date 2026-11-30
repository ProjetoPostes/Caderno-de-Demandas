import { describe, expect, test } from "bun:test";
import { camposAlterados } from "./historicoAlteracoes";

describe("camposAlterados", () => {
  test("mostra apenas os campos que mudaram", () => {
    expect(camposAlterados({ a: 1, b: "x", updated_at: "1" }, { a: 1, b: "y", updated_at: "2" }))
      .toEqual([{ campo: "b", antes: "x", depois: "y" }]);
  });
  test("sem alteração real retorna vazio", () => {
    expect(camposAlterados({ a: 1 }, { a: 1 })).toEqual([]);
  });
});
