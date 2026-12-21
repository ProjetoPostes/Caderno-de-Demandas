import { cpfContem, normalizarNumeroObra } from "@/lib/normalizacaoBusca";
import type { Caderno } from "@/types/database";

/** Filtros da tela do Caderno, enviados ao banco pela RPC paginada. */
export interface FiltrosCaderno {
  search: string;
  numObra: string;
  status: string[];
  regional: string[];
  localidade: string[];
  controleOs: string[];
  tranche: string[];
  tipoCarta: string[];
  pendencias: string[];
}

export interface OpcoesCaderno {
  controle_os: string[];
  status: string[];
  regional: string[];
  localidade: string[];
  tranche: string[];
  tipo_carta: string[];
  responsavel: string[];
  criterio: string[];
}

export interface AnalisePendencia {
  id_os: string;
  validacao_municipio: string | null;
  validacao_cpf: string | null;
  enquadramento_beneficiario: string | null;
  coordenadas_conferidas: boolean | null;
  comunidade_validada: boolean | null;
  nome_consumidor_validado: boolean | null;
  casa: string | null;
}

const lista = (v: string[]) => (v.length ? v : null);

export function parametrosCaderno(f: FiltrosCaderno, page: number, pageSize: number) {
  return {
    p_search: f.search.trim() || null,
    p_num_obra: f.numObra.trim() || null,
    p_status: lista(f.status),
    p_regional: lista(f.regional),
    p_localidade: lista(f.localidade),
    p_controle_os: lista(f.controleOs),
    p_tranche: lista(f.tranche),
    p_tipo_carta: lista(f.tipoCarta),
    p_pendencias: lista(f.pendencias),
    p_page: page,
    p_page_size: pageSize,
  };
}

function temPendencia(a: AnalisePendencia | undefined, pendencias: string[]) {
  if (!a) return true; // sem análise: tudo pendente
  return pendencias.some((p) => {
    switch (p) {
      case "municipio": return a.validacao_municipio === null;
      case "cpf": return a.validacao_cpf === null;
      case "enquadramento": return !a.enquadramento_beneficiario || a.enquadramento_beneficiario.toLowerCase().startsWith("pendente");
      case "coordenadas": return a.coordenadas_conferidas === null;
      case "comunidade": return a.comunidade_validada === null;
      case "consumidor": return a.nome_consumidor_validado === null;
      case "casa": return !a.casa;
      default: return true;
    }
  });
}

/** Mesmo filtro da RPC, usado enquanto ela não existe no banco. */
export function filtrarCadernoLocal(rows: Caderno[], analises: Map<string, AnalisePendencia>, f: FiltrosCaderno): Caderno[] {
  const search = f.search.trim();
  const searchLower = search.toLowerCase();
  const obra = normalizarNumeroObra(f.numObra.trim()).toLowerCase();
  return rows.filter((item) =>
    (!search ||
      item.numos.toString().includes(search) ||
      item.nomecli?.toLowerCase().includes(searchLower) ||
      item.numcpf?.includes(search) ||
      cpfContem(item.numcpf, search) ||
      (/^\d+$/.test(search) && normalizarNumeroObra(String(item.numos)).includes(normalizarNumeroObra(search)))) &&
    (!obra || normalizarNumeroObra(String(item.numobra ?? "")).toLowerCase().includes(obra)) &&
    (!f.status.length || f.status.includes(String(item.status ?? ""))) &&
    (!f.regional.length || f.regional.includes(String(item.regional ?? ""))) &&
    (!f.localidade.length || f.localidade.includes(String(item.nomelcd ?? ""))) &&
    (!f.controleOs.length || f.controleOs.includes(String(item.controle_os ?? ""))) &&
    (!f.tranche.length || f.tranche.includes(String(item.tranche ?? ""))) &&
    (!f.tipoCarta.length || f.tipoCarta.includes(String(item.tipo_carta_enviada ?? ""))) &&
    (!f.pendencias.length || temPendencia(analises.get(item.id), f.pendencias)),
  );
}

const distintos = (rows: Caderno[], campo: keyof Caderno) =>
  [...new Set(rows.map((r) => r[campo]).filter((v) => v !== null && v !== undefined && v !== ""))].map(String);

export function opcoesCadernoLocal(rows: Caderno[]): OpcoesCaderno {
  return {
    status: distintos(rows, "status"),
    controle_os: distintos(rows, "controle_os").sort((a, b) => a.localeCompare(b, "pt-BR")),
    regional: distintos(rows, "regional"),
    localidade: distintos(rows, "nomelcd").sort((a, b) => a.localeCompare(b, "pt-BR")),
    tranche: distintos(rows, "tranche"),
    tipo_carta: distintos(rows, "tipo_carta_enviada"),
    responsavel: distintos(rows, "responsavel"),
    criterio: distintos(rows, "criterio"),
  };
}
