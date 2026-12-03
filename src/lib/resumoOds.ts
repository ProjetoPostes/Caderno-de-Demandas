export type LinhaResumoOds = { qtd_previsto: number | string | null; qtd_realizado: number | string | null; padroes_tranche: number | string | null };
export type ResumoOds = { totalOds: number; qtdPrevisto: number; qtdRealizado: number; padroesTranche: number };

const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

/** Totais dos cards da tela de ODS sobre o resultado filtrado completo. */
export function resumirOds(linhas: LinhaResumoOds[]): ResumoOds {
  return linhas.reduce<ResumoOds>((r, l) => ({
    totalOds: r.totalOds + 1,
    qtdPrevisto: r.qtdPrevisto + num(l.qtd_previsto),
    qtdRealizado: r.qtdRealizado + num(l.qtd_realizado),
    padroesTranche: r.padroesTranche + num(l.padroes_tranche),
  }), { totalOds: 0, qtdPrevisto: 0, qtdRealizado: 0, padroesTranche: 0 });
}
