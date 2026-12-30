/// <reference types="bun" />
import { describe, expect, it } from "bun:test";
import { avancoFisico, dadosGraficoVR, larguraBarraVR, normalizarLinha, resumoDashboard } from "./dashboardObras";

const linhas = [
  { unidade: "Medidor Monofásico - 40 A com poste", meta_programa: "1162", valor_referencia: "1", quantidade_executada: "20", vr_previsto: "1162", vr_executado: "20" },
  { unidade: "Poste", meta_programa: 5982, valor_referencia: 30, quantidade_executada: 0, vr_previsto: 179460, vr_executado: 0 },
  { unidade: "Transformador", vr_previsto: 1000, vr_executado: 500 },
].map(normalizarLinha);

describe("avanço físico", () => {
  it("é vr_executado total / vr_previsto total", () => {
    expect(avancoFisico(linhas)).toBeCloseTo(520 / 181622, 10);
  });
  it("é 0 sem vr_previsto", () => {
    expect(avancoFisico([])).toBe(0);
  });
  it("separa medidor como consumidor", () => {
    const r = resumoDashboard(linhas);
    expect(r.consumidor.length).toBe(1);
    expect(r.avancoConsumidor).toBeCloseTo(20 / 1162, 10);
    expect(r.avancoRedes).toBeCloseTo(500 / 180460, 10);
  });
});

describe("gráfico VR previsto x executado", () => {
  it("ordena pelo maior previsto e calcula o percentual de cada unidade", () => {
    const dados = dadosGraficoVR([
      normalizarLinha({ unidade: "Rede AT / mnt / 35.0 KV", vr_previsto: 17000, vr_executado: 6200 }),
      normalizarLinha({ unidade: "Poste", vr_previsto: 181000, vr_executado: 40000 }),
      normalizarLinha({ unidade: "Sem previsto", vr_previsto: 0, vr_executado: 10 }),
    ]);
    expect(dados.map((d) => d.unidade)).toEqual(["Poste", "Rede AT / mnt / 35.0 KV", "Sem previsto"]);
    expect(dados[0].percentual).toBeCloseTo(22.1, 1);
    expect(dados[1].percentual).toBeCloseTo(36.5, 1);
    expect(dados[2].percentual).toBe(0);
  });

  it("mantém barras positivas pequenas visíveis sem representar zero como progresso", () => {
    expect(larguraBarraVR(60, 181000)).toBe(0.5);
    expect(larguraBarraVR(0, 181000)).toBe(0);
    expect(larguraBarraVR(120, 100)).toBe(100);
  });
});
