import proj4 from "proj4";
import { fmtCoord, coordsDoMapa } from "./coords";

export interface CoordenadasSolicitacao {
  tipo_coordenada: string;
  fuso_utm: string;
  hemisferio_utm: string;
  coordenada_x_solicitacao: string;
  coordenada_y_solicitacao: string;
}

export function validarTipoCoordenada(form: CoordenadasSolicitacao): string | null {
  if (!form.tipo_coordenada) return null;

  if (!["utm", "graus_decimais"].includes(form.tipo_coordenada)) {
    return "Selecione o tipo de coordenada.";
  }

  if (form.tipo_coordenada === "utm") {
    if (form.fuso_utm != null && form.fuso_utm.trim() !== "") {
      const fuso = Number(form.fuso_utm);

      if (!Number.isInteger(fuso) || fuso < 1 || fuso > 60) {
        return "Informe um fuso UTM inteiro de 1 a 60.";
      }
    }

    if (form.hemisferio_utm != null && form.hemisferio_utm !== "") {
      if (!["N", "S"].includes(form.hemisferio_utm)) {
        return "Selecione o hemisfério UTM.";
      }
    }
  }

  return null;
}

export function localizarCoordenadas(form: CoordenadasSolicitacao) {
  const erro = validarTipoCoordenada(form);
  if (erro) throw new Error(erro);
  const xTexto = fmtCoord(form.coordenada_x_solicitacao);
  const yTexto = fmtCoord(form.coordenada_y_solicitacao);
  const x = Number(xTexto);
  const y = Number(yTexto);
  if (!xTexto || !yTexto || !Number.isFinite(x) || !Number.isFinite(y)) throw new Error("Preencha coordenadas X e Y numéricas.");
  let latitude = x;
  let longitude = y;
  if (form.tipo_coordenada === "utm") {
    if (x < 100000 || x > 900000 || y < 0 || y > 10000000) throw new Error("Coordenadas UTM fora dos limites: X entre 100.000 e 900.000 e Y entre 0 e 10.000.000 metros.");
    // UTM X = easting, Y = northing; geographic X/Y follow the existing latitude/longitude convention.
    [longitude, latitude] = proj4(`+proj=utm +zone=${Number(form.fuso_utm)} ${form.hemisferio_utm === "S" ? "+south" : ""} +datum=WGS84 +units=m +no_defs`, "EPSG:4326", [x, y]);
  }
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) throw new Error("Latitude deve estar entre -90 e 90 e longitude entre -180 e 180.");
  const mapa = coordsDoMapa(latitude, longitude);
  if (!mapa) throw new Error("Não foi possível localizar as coordenadas.");
  return { latitude, longitude, mapsUrl: mapa.url, earthUrl: `https://earth.google.com/web/@${latitude},${longitude},0a,1000d,35y,0h,0t,0r` };
}
/** Distância em metros entre dois pontos WGS84 (fórmula de Haversine). */
export function distanciaMetros(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const r = 6371000, rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad, dLon = (lon2 - lon1) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}

export interface CamposCoordenadas extends CoordenadasSolicitacao {
  coordenada_x_utm: string;
  coordenada_y_utm: string;
}

const fmtNum = (v: number, casas: number) => v.toFixed(casas).replace(".", ",");
const numOuNull = (s: string) => {
  const t = fmtCoord(s);
  const n = Number(t);
  return t && Number.isFinite(n) ? n : null;
};

/** Monta a entrada de localizarCoordenadas a partir do par que o analista digitou. */
export function entradaLocalizacao(f: CamposCoordenadas): CoordenadasSolicitacao {
  return f.tipo_coordenada === "utm"
    ? { ...f, coordenada_x_solicitacao: f.coordenada_x_utm, coordenada_y_solicitacao: f.coordenada_y_utm }
    : f;
}

/**
 * Calcula o par complementar: em UTM, graus decimais (X = latitude, Y = longitude);
 * em graus decimais, UTM X/Y, fuso e hemisfério. Retorna null quando a entrada está incompleta ou inválida.
 */
export function converterCoordenadas(f: CamposCoordenadas): Partial<CamposCoordenadas> | null {
  if (f.tipo_coordenada === "utm") {
    if (!f.fuso_utm || !f.hemisferio_utm) return null;
    try {
      const p = localizarCoordenadas(entradaLocalizacao(f));
      return { coordenada_x_solicitacao: fmtNum(p.latitude, 6), coordenada_y_solicitacao: fmtNum(p.longitude, 6) };
    } catch { return null; }
  }
  if (f.tipo_coordenada === "graus_decimais") {
    const lat = numOuNull(f.coordenada_x_solicitacao);
    const lon = numOuNull(f.coordenada_y_solicitacao);
    if (lat == null || lon == null || Math.abs(lat) > 80 || Math.abs(lon) > 180) return null;
    const fuso = Math.min(60, Math.floor((lon + 180) / 6) + 1);
    const sul = lat < 0;
    const [x, y] = proj4("EPSG:4326", `+proj=utm +zone=${fuso} ${sul ? "+south" : ""} +datum=WGS84 +units=m +no_defs`, [lon, lat]);
    return { coordenada_x_utm: fmtNum(x, 2), coordenada_y_utm: fmtNum(y, 2), fuso_utm: String(fuso), hemisferio_utm: sul ? "S" : "N" };
  }
  return null;
}

const UTM_22S = "+proj=utm +zone=22 +south +datum=WGS84 +units=m +no_defs";

/** Distância (m) entre a UC (sempre UTM 22S: latitude_uc = X/Leste, longitude_uc = Y/Norte; corrige se invertidos) e a OS em graus decimais. */
export function distanciaUcUtm(ucA: number, ucB: number, osLat: number, osLon: number): number {
  const [x, y] = ucA > 1_000_000 && ucB < 1_000_000 ? [ucB, ucA] : [ucA, ucB];
  const [lon, lat] = proj4(UTM_22S, "EPSG:4326", [x, y]);
  return distanciaMetros(lat, lon, osLat, osLon);
}
