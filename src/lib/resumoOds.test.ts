import { describe, expect, it } from "bun:test";
import { resumirOds } from "./resumoOds";

describe("resumirOds", () => {
  it("conta as ODS e soma quantidades e padrões, tratando vazios como zero", () => {
    expect(resumirOds([
      { qtd_previsto: 10, qtd_realizado: "4", padroes_tranche: 3 },
      { qtd_previsto: null, qtd_realizado: 2, padroes_tranche: null },
    ])).toEqual({ totalOds: 2, qtdPrevisto: 10, qtdRealizado: 6, padroesTranche: 3 });
  });
  it("retorna zeros sem linhas", () => {
    expect(resumirOds([])).toEqual({ totalOds: 0, qtdPrevisto: 0, qtdRealizado: 0, padroesTranche: 0 });
  });
});
