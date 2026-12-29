export interface DemandaPrazo {
  prazo_execucao: string | null;
  status: string | null;
  operador_id: string | null;
}

function diaLocal(valor: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(valor);
}

/** Conta demandas ativas do operador vencidas e que vencem hoje. */
export function contarPrazos(demandas: DemandaPrazo[], operadorId: string, hoje = new Date()) {
  const ref = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()).getTime();
  let vencidas = 0;
  let hojeCount = 0;
  for (const d of demandas) {
    if (d.operador_id !== operadorId || !d.prazo_execucao || d.status === "Concluída" || d.status === "Cancelada") continue;
    const t = diaLocal(d.prazo_execucao).getTime();
    if (t < ref) vencidas++;
    else if (t === ref) hojeCount++;
  }
  return { vencidas, hoje: hojeCount };
}
