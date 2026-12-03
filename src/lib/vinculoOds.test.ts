import { describe, expect, it } from "bun:test";
import { decidirVinculoOds } from "./vinculoOds";

const reg = (id_obra: number | null) => ({ id_ods: 1, id_obra, num_ods: "123", status_ods: "Aberta" });

describe("decidirVinculoOds", () => {
  it("bloqueia ODS já vinculada a outra obra", () => {
    const r = decidirVinculoOds("123", reg(99), 10);
    expect(r.ok).toBe(false);
    expect(r.mensagem).toContain("99");
  });
  it("permite ODS livre", () => expect(decidirVinculoOds("123", reg(null), 10).ok).toBe(true));
  it("permite ODS já desta obra", () => expect(decidirVinculoOds("123", reg(10), 10).ok).toBe(true));
  it("recusa ODS inexistente", () => expect(decidirVinculoOds("123", null, 10).ok).toBe(false));
  it("recusa ODS vazia", () => expect(decidirVinculoOds("  ", reg(null), 10).ok).toBe(false));
});
