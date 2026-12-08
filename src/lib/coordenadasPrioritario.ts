import { distanciaMetros } from "./analiseCoordenadas";
import { fmtCoord } from "./coords";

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

type Coordenada = number | string | null | undefined;

function numeroCoordenada(valor: Coordenada, limite: number): number | null {
  const texto = fmtCoord(valor);
  const numero = Number(texto);
  return texto && Number.isFinite(numero) && Math.abs(numero) <= limite ? numero : null;
}

/** Distância em metros entre as coordenadas do Prioritário e as coordenadas ENBPAR. */
export function distanciaPrioritarioEnbpar(
  latitude: Coordenada,
  longitude: Coordenada,
  latitudeEnbpar: Coordenada,
  longitudeEnbpar: Coordenada,
): number | null {
  const lat1 = numeroCoordenada(latitude, 90);
  const lon1 = numeroCoordenada(longitude, 180);
  const lat2 = numeroCoordenada(latitudeEnbpar, 90);
  const lon2 = numeroCoordenada(longitudeEnbpar, 180);
  if (lat1 === null || lon1 === null || lat2 === null || lon2 === null) return null;
  return distanciaMetros(lat1, lon1, lat2, lon2);
}
