import { describe, it, expect } from "bun:test";
import { contarPrazos } from "./alertaPrazoDemandas";

const hoje = new Date(2026, 11, 3);
describe("contarPrazos", () => {
  it("canceladas não contam no aviso de prazo", () => {
    expect(contarPrazos([
      { prazo_execucao: "2026-12-01", status: "Cancelada", operador_id: "u1" },
      { prazo_execucao: "2026-12-03", status: "Cancelada", operador_id: "u1" },
    ], "u1", hoje)).toEqual({ vencidas: 0, hoje: 0 });
  });
  it("conta vencidas e de hoje só do operador, ignorando concluídas", () => {
    const r = contarPrazos([
      { prazo_execucao: "2026-12-01", status: "Pendente", operador_id: "u1" },
      { prazo_execucao: "2026-12-03", status: "Pendente", operador_id: "u1" },
      { prazo_execucao: "2026-11-01", status: "Concluída", operador_id: "u1" },
      { prazo_execucao: "2026-11-01", status: "Pendente", operador_id: "u2" },
      { prazo_execucao: "2026-12-10", status: "Pendente", operador_id: "u1" },
    ], "u1", hoje);
    expect(r).toEqual({ vencidas: 1, hoje: 1 });
  });
});
