import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { buscarTodos } from "@/lib/buscarTodos";
import type {
  AnaliseOsRow,
  CriterioEnquadramentoRow,
  Json,
} from "@/integrations/supabase/schema";

export interface OsResumo {
  id_os: string;
  num_os: number;
  datasol: string | null;
  tranche: string | null;
  status: string | null;
  id_obra: number | null;
  num_obra: string | null;
  id_cliente: number | null;
  cpf: string | null;
  nome: string | null;
  dt_nasc: string | null;
  nome_lcd: string | null;
  municipio: string | null;
  codigo_ibge_municipio: string | null;
  uf: string | null;
  regional: string | null;
  dsclgr_os: string | null;
  complemento: string | null;
}

interface CadernoJoined {
  id_os: string;
  num_os: number;
  datasol: string | null;
  tranche: string | null;
  status: string | null;
  id_cliente: number | null;
  complemento: string | null;
  dsclgr_os: string | null;
  obra: { id_obra: number; num_obra: string | null } | null;
  cliente: { cpf: string | null; nome: string | null; dt_nasc: string | null } | null;
  localidade: {
    nome_lcd: string | null;
    municipio: string | null;
    codigo_ibge_municipio: string | null;
    uf: string | null;
    regional: string | null;
  } | null;
}

export function useOsResumo(idOs: string | undefined) {
  return useQuery({
    queryKey: ["analise-os-resumo", idOs],
    enabled: !!idOs,
    queryFn: async (): Promise<OsResumo> => {
      const { data, error } = await supabase
        .from("caderno")
        .select(
          "id_os, num_os, datasol, tranche, status, id_cliente, complemento, dsclgr_os, obra:id_obra(id_obra, num_obra), cliente:id_cliente(cpf, nome, dt_nasc), localidade:id_loc(nome_lcd, municipio, codigo_ibge_municipio, uf, regional)",
        )
        .eq("id_os", idOs as string)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("OS não encontrada");
      const row = data as unknown as CadernoJoined;
      return {
        id_os: row.id_os,
        num_os: row.num_os,
        datasol: row.datasol,
        tranche: row.tranche,
        status: row.status,
        id_obra: row.obra?.id_obra ?? null,
        num_obra: row.obra?.num_obra ?? null,
        id_cliente: row.id_cliente ?? null,
        cpf: row.cliente?.cpf ?? null,
        nome: row.cliente?.nome ?? null,
        dt_nasc: row.cliente?.dt_nasc ?? null,
        nome_lcd: row.localidade?.nome_lcd ?? null,
        municipio: row.localidade?.municipio ?? null,
        codigo_ibge_municipio: row.localidade?.codigo_ibge_municipio ?? null,
        uf: row.localidade?.uf ?? null,
        regional: row.localidade?.regional ?? null,
        dsclgr_os: row.dsclgr_os ?? null,
        complemento: row.complemento ?? null,
      };
    },
  });
}

export function useAnaliseAtual(idOs: string | undefined) {
  return useQuery({
    queryKey: ["analise-os", idOs],
    enabled: !!idOs,
    queryFn: async (): Promise<AnaliseOsRow | null> => {
      const { data, error } = await supabase
        .from("analise_os")
        .select("*")
        .eq("id_os", idOs as string)
        .eq("analise_atual", true)
        .is("deleted_at", null)
        .maybeSingle();
      if (error) throw error;
      return (data as AnaliseOsRow | null) ?? null;
    },
  });
}

export function useCriteriosEnquadramento() {
  return useQuery({
    queryKey: ["criterios-enquadramento"],
    queryFn: async (): Promise<CriterioEnquadramentoRow[]> => {
      const { data, error } = await supabase
        .from("criterios_enquadramento")
        .select("*")
        .eq("ativo", true)
        .order("categoria", { ascending: true })
        .order("ordem", { ascending: true });
      if (error) throw error;
      return (data as CriterioEnquadramentoRow[]) ?? [];
    },
  });
}

export function useCriteriosDaAnalise(idAnalise: string | undefined) {
  return useQuery({
    queryKey: ["analise-criterios", idAnalise],
    enabled: !!idAnalise,
    queryFn: async (): Promise<number[]> => {
      const { data, error } = await supabase
        .from("analise_criterios")
        .select("id_criterio")
        .eq("id_analise", idAnalise as string);
      if (error) throw error;
      return ((data as { id_criterio: number }[]) ?? []).map((r) => r.id_criterio);
    },
  });
}

export function useAnalistas() {
  return useQuery({
    queryKey: ["analistas-profiles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("user_id, full_name, username")
        .order("full_name", { ascending: true });
      if (error) throw error;
      return (data as { user_id: string; full_name: string | null; username: string | null }[]) ?? [];
    },
  });
}

export interface SalvarAnaliseArgs {
  idOs: string;
  dados: Record<string, Json>;
  criterios: number[];
  concluir: boolean;
}

type ValorComplementar = string | number | boolean | null;

/** Texto vazio equivale a nulo, como a função do banco grava. */
const textoOuNulo = (v: Json | undefined) => (typeof v === "string" && v !== "" ? v : null);
const numeroOuNulo = (v: Json | undefined) => {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string" || v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const LEITORES_COMPLEMENTARES: Record<string, (v: Json | undefined) => ValorComplementar> = {
  cpf_validado: textoOuNulo,
  validacao_nome: (v) => (typeof v === "boolean" ? v : null),
  nome_validado: textoOuNulo,
  latitude_uc: numeroOuNulo,
  longitude_uc: numeroOuNulo,
};

/** Campos que a versão antiga de salvar_analise_os não grava; só os que vieram no envio. */
export function camposComplementares(dados: Record<string, Json>): Record<string, ValorComplementar> {
  const campos: Record<string, ValorComplementar> = {};
  for (const [campo, ler] of Object.entries(LEITORES_COMPLEMENTARES)) {
    if (campo in dados) campos[campo] = ler(dados[campo]);
  }
  return campos;
}

/** Compara o valor gravado com o enviado; números podem voltar como texto do banco. */
function mesmoValor(gravado: unknown, enviado: ValorComplementar): boolean {
  const normalizado = gravado === "" || gravado === undefined ? null : gravado;
  if (normalizado === null || enviado === null) return normalizado === enviado;
  if (typeof enviado === "number") return Number(normalizado) === enviado;
  return normalizado === enviado;
}

export function useSalvarAnalise() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ idOs, dados, criterios, concluir }: SalvarAnaliseArgs) => {
      // A função grava a análise inteira, validação do beneficiário incluída, em uma só transação.
      const { data, error } = await supabase.rpc("salvar_analise_os", {
        p_id_os: idOs,
        p_dados: dados as Json,
        p_criterios: criterios,
        p_concluir: concluir,
      });
      if (error) throw error;
      const idAnalise = data as string;

      // Compatibilidade: a versão antiga da função ignora estes campos. Confere o que ficou
      // gravado e só complementa quando difere, sem tocar em campo que não foi enviado.
      const esperado = camposComplementares(dados);
      const campos = Object.keys(esperado);
      if (campos.length === 0) return idAnalise;
      const { data: gravado, error: erroLeitura } = await supabase
        .from("analise_os")
        .select(campos.join(", "))
        .eq("id_analise", idAnalise)
        .maybeSingle();
      if (erroLeitura) throw erroLeitura;
      const atual = (gravado ?? {}) as Record<string, unknown>;
      const pendentes = Object.fromEntries(campos.filter((c) => !mesmoValor(atual[c], esperado[c])).map((c) => [c, esperado[c]]));
      if (Object.keys(pendentes).length > 0) {
        const { error: erroComplemento } = await supabase.from("analise_os").update(pendentes).eq("id_analise", idAnalise);
        if (erroComplemento) throw erroComplemento;
      }
      return idAnalise;
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ["analise-os", vars.idOs] });
      queryClient.invalidateQueries({ queryKey: ["analise-criterios"] });
    },
  });
}

export interface AnalisePendenciaRow {
  id_os: string;
  validacao_municipio: string | null;
  validacao_cpf: string | null;
  enquadramento_beneficiario: string | null;
  coordenadas_conferidas: boolean | null;
  comunidade_validada: boolean | null;
  nome_consumidor_validado: boolean | null;
  casa: string | null;
}

/** Análises atuais de todas as OSs, usadas apenas para filtros de pendência. */
export function useAnalisesAtuaisPendencias() {
  return useQuery({
    queryKey: ["analises-atuais-pendencias"],
    queryFn: async (): Promise<AnalisePendenciaRow[]> => {
      const sel = "id_os, validacao_municipio, validacao_cpf, enquadramento_beneficiario, coordenadas_conferidas, comunidade_validada, nome_consumidor_validado, casa";
      const rows = await buscarTodos<AnalisePendenciaRow>((head) =>
        head
          ? supabase.from("analise_os").select("id_os", { count: "exact", head: true }).eq("analise_atual", true).is("deleted_at", null)
          : supabase.from("analise_os").select(sel).eq("analise_atual", true).is("deleted_at", null).order("id_os", { ascending: true }));
      return rows;
    },
  });
}
