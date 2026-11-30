export interface AlteracaoCampo { campo: string; antes: unknown; depois: unknown }

const IGNORADOS = new Set(["created_at", "updated_at"]);

/** Lista só os campos que mudaram entre os dois snapshots (aceita logs completos antigos e diffs novos). */
export function camposAlterados(
  antes: Record<string, unknown> | null,
  depois: Record<string, unknown> | null,
): AlteracaoCampo[] {
  const chaves = new Set([...Object.keys(antes ?? {}), ...Object.keys(depois ?? {})]);
  return [...chaves]
    .filter((c) => !IGNORADOS.has(c))
    .filter((c) => JSON.stringify(antes?.[c] ?? null) !== JSON.stringify(depois?.[c] ?? null))
    .map((c) => ({ campo: c, antes: antes?.[c] ?? null, depois: depois?.[c] ?? null }));
}
