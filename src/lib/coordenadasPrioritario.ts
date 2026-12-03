export interface RegistroPrioritarioCoord {
  id: string;
  tranche: string | null;
  municipio: string | null;
  endereco: string | null;
  latitude: string;
  longitude: string;
}

const preenchido = (v: unknown) => v !== null && v !== undefined && String(v).trim() !== "";

/** Keeps only Prioritário rows with both latitude and longitude filled (validated or not). */
export function registrosComCoordenadas(rows: Record<string, unknown>[]): RegistroPrioritarioCoord[] {
  return rows
    .filter((r) => preenchido(r.latitude) && preenchido(r.longitude))
    .map((r, i) => ({
      id: String(r.id ?? i),
      tranche: preenchido(r.tranche) ? String(r.tranche) : null,
      municipio: preenchido(r.nome_municipio_correto) ? String(r.nome_municipio_correto) : preenchido(r.municipio) ? String(r.municipio) : null,
      endereco: preenchido(r.endereco) ? String(r.endereco) : null,
      latitude: String(r.latitude).trim(),
      longitude: String(r.longitude).trim(),
    }));
}
