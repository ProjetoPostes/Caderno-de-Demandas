export interface QuantitativoDashboard {
  unidade: string;
  meta_programa: number;
  valor_referencia: number;
  quantidade_executada: number;
  vr_previsto: number;
  vr_executado: number;
  percentual_execucao: number;
  saldo_fisico: number;
}

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export function normalizarLinha(r: Record<string, unknown>): QuantitativoDashboard {
  return {
    unidade: String(r.unidade ?? ""),
    meta_programa: num(r.meta_programa),
    valor_referencia: num(r.valor_referencia),
    quantidade_executada: num(r.quantidade_executada),
    vr_previsto: num(r.vr_previsto),
    vr_executado: num(r.vr_executado),
    percentual_execucao: num(r.percentual_execucao),
    saldo_fisico: num(r.saldo_fisico),
  };
}

export const isConsumidor = (unidade: string) => /medidor/i.test(unidade);

/** Avanço físico = soma vr_executado / soma vr_previsto (0..1). */
export function avancoFisico(linhas: QuantitativoDashboard[]): number {
  const prev = linhas.reduce((s, l) => s + l.vr_previsto, 0);
  const exec = linhas.reduce((s, l) => s + l.vr_executado, 0);
  return prev > 0 ? exec / prev : 0;
}

export function resumoDashboard(linhas: QuantitativoDashboard[]) {
  const redes = linhas.filter((l) => !isConsumidor(l.unidade));
  const consumidor = linhas.filter((l) => isConsumidor(l.unidade));
  return {
    redes,
    consumidor,
    vrPrevisto: linhas.reduce((s, l) => s + l.vr_previsto, 0),
    vrExecutado: linhas.reduce((s, l) => s + l.vr_executado, 0),
    avancoGeral: avancoFisico(linhas),
    avancoRedes: avancoFisico(redes),
    avancoConsumidor: avancoFisico(consumidor),
  };
}

export interface ItemGraficoVR {
  unidade: string;
  previsto: number;
  executado: number;
  percentual: number;
}

/** Ordena pelo maior VR previsto e calcula o percentual de cada unidade. */
export function dadosGraficoVR(linhas: QuantitativoDashboard[]): ItemGraficoVR[] {
  return linhas
    .map((l) => ({
      unidade: l.unidade,
      previsto: l.vr_previsto,
      executado: l.vr_executado,
      percentual: l.vr_previsto > 0 ? (l.vr_executado / l.vr_previsto) * 100 : 0,
    }))
    .sort((a, b) => b.previsto - a.previsto || a.unidade.localeCompare(b.unidade, "pt-BR"));
}

/** Mantém valores positivos pequenos visíveis e limita a barra à área disponível. */
export function larguraBarraVR(valor: number, maximo: number): number {
  if (valor <= 0 || maximo <= 0) return 0;
  return Math.min(100, Math.max(0.5, (valor / maximo) * 100));
}
