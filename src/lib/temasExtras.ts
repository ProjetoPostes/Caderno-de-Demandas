export const TEMAS_EXTRAS = ["lavanda", "floresta", "botanico", "holst"] as const;
export const CHAVE_TEMAS_EXTRAS = "lpt_temas_extras";
export const CLIQUES_DESBLOQUEIO = 3;
export const JANELA_CLIQUES_MS = 1500;

export function ehTemaExtra(tema: string | undefined): boolean {
  return !!tema && (TEMAS_EXTRAS as readonly string[]).includes(tema);
}

/** Registra um clique e informa se completou a sequência de desbloqueio. */
export function registrarClique(cliques: number[], agora: number): { cliques: number[]; desbloqueia: boolean } {
  const recentes = [...cliques, agora].filter(t => agora - t <= JANELA_CLIQUES_MS);
  if (recentes.length >= CLIQUES_DESBLOQUEIO) return { cliques: [], desbloqueia: true };
  return { cliques: recentes, desbloqueia: false };
}
