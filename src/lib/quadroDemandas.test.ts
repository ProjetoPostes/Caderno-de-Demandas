import { describe, it, expect } from "bun:test";
import { colunaDoStatus, novoStatusAoSoltar, rotuloPrazo } from "./quadroDemandas";

describe("quadro de demandas", () => {
  it("sem status vai para Pendente e cancelada fica fora", () => {
    expect(colunaDoStatus(null)).toBe("Pendente");
    expect(colunaDoStatus("Cancelada")).toBeNull();
  });
  it("soltar na mesma coluna não muda o status", () => {
    expect(novoStatusAoSoltar("Em Andamento", "Em Andamento")).toBeNull();
    expect(novoStatusAoSoltar(null, "Pendente")).toBeNull();
  });
  it("soltar em outra coluna muda o status", () => {
    expect(novoStatusAoSoltar("Pendente", "Concluída")).toBe("Concluída");
  });
  it("soltar na lixeira solicita o status Cancelada, sem excluir a demanda", () => {
    expect(novoStatusAoSoltar("Pendente", "Cancelada")).toBe("Cancelada");
    expect(novoStatusAoSoltar("Em Andamento", "Cancelada")).toBe("Cancelada");
    expect(novoStatusAoSoltar("Concluída", "Cancelada")).toBe("Cancelada");
    expect(novoStatusAoSoltar("Cancelada", "Cancelada")).toBeNull();
  });
  it("canceladas não apresentam aviso de atraso", () => {
    expect(rotuloPrazo("2026-12-01T12:00:00", "Cancelada", new Date(2026, 11, 3))).toBeNull();
  });
  it("prazo relativo", () => {
    const hoje = new Date(2026, 11, 3, 10);
    expect(rotuloPrazo("2026-12-01T12:00:00", "Pendente", hoje)?.texto).toBe("Atrasada 2d");
    expect(rotuloPrazo("2026-12-03T18:00:00", "Pendente", hoje)?.tom).toBe("hoje");
    expect(rotuloPrazo("2026-12-04T12:00:00", "Pendente", hoje)?.texto).toBe("Amanhã");
    expect(rotuloPrazo("2026-12-08T12:00:00", "Pendente", hoje)?.texto).toBe("Em 5 dias");
  });
});
