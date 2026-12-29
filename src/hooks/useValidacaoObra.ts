import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { analisesComUcNoTxt, conferirSelecaoTxt } from "@/lib/validacaoEnbparTxt";
import { buscarTodos } from "@/lib/buscarTodos";
import { erroLocal } from "@/lib/mensagemErro";

const funcaoAusente = (e: { code?: string }) => e.code === "PGRST202" || e.code === "42883";

/** Grava o TXT na obra e marca as OSs em uma só transação; null enquanto a função não existe no banco. */
export async function salvarTxtUcsObra(idObra: number, conteudo: string): Promise<{ txt: string; marcadas: number } | null> {
  const { data, error } = await (supabase.rpc as any)("salvar_txt_ucs_obra", { p_id_obra: idObra, p_txt: conteudo });
  if (error) { if (funcaoAusente(error)) return null; throw error; }
  const r = data as { txt_ucs: string; os_marcadas: number };
  if (r?.txt_ucs !== conteudo) throw erroLocal("Não foi possível confirmar o conteúdo do TXT salvo.");
  return { txt: r.txt_ucs, marcadas: r.os_marcadas };
}

/** Vincula a ODS e copia ODS / Status ODS para a obra em uma só transação; null enquanto a função não existe no banco. */
export async function vincularOdsObra(idObra: number, numOds: string): Promise<{ num_ods: string; status_ods: string | null } | null> {
  const { data, error } = await (supabase.rpc as any)("vincular_ods_obra", { p_id_obra: idObra, p_num_ods: numOds });
  if (error) { if (funcaoAusente(error)) return null; throw error; }
  return data as { num_ods: string; status_ods: string | null };
}

export interface ObraValidacao {
  id_obra: number;
  num_obra: string | null;
  status: string | null;
  sigco: number | null;
  valor_orcado: number | null;
  valor_realizado: number | null;
  nome_lcd: string | null;
  tipo_atendimento: string | null;
  analise_obra: string | null;
  cadastro_enbpar: string | null;
  check_txt: string | boolean | null;
  txt_ucs?: string | null;
  data_analise: string | null;
  responsavel: string | null;
  obs?: string | null;
  ods?: string | null;
  status_ods?: string | null;
}

export interface TipoQuantitativo {
  id: string;
  nome: string;
  categoria: string | null;
  unidade: string | null;
}

export interface QuantitativoObra {
  id: string;
  obra_id: number;
  tipo_quantitativo_id: string;
  quantidade: number;
  tipo: TipoQuantitativo | null;
}

export function useObraDetalhe(idObra: number | null) {
  return useQuery({
    queryKey: ["obra-detalhe", idObra],
    enabled: idObra !== null,
    queryFn: async () => {
      const { data, error } = await supabase.from("obra").select("*").eq("id_obra", idObra).maybeSingle();
      if (error) throw error;
      return data as ObraValidacao | null;
    },
  });
}

export function useSalvarValidacaoObra(idObra: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (dados: Partial<ObraValidacao>) => {
      const { error } = await supabase.from("obra").update(dados).eq("id_obra", idObra);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["obra-detalhe", idObra] }),
  });
}

export function useTiposQuantitativos() {
  return useQuery({
    queryKey: ["tipos-quantitativos"],
    queryFn: async () => {
      return buscarTodos<TipoQuantitativo>((head) =>
        supabase.from("tipos_quantitativos")
          .select("id,nome,categoria,unidade", { count: "exact", head })
          .order("nome")
          .order("id")
      );
    },
  });
}

export function useQuantitativosObra(idObra: number | null) {
  return useQuery({
    queryKey: ["quantitativos-obra", idObra],
    enabled: idObra !== null,
    queryFn: async () => {
      return buscarTodos<QuantitativoObra>((head) => supabase
        .from("quantitativos_obras")
        .select("id,obra_id,tipo_quantitativo_id,quantidade,tipo:tipo_quantitativo_id(id,nome,categoria,unidade)", { count: "exact", head })
        .eq("obra_id", idObra)
        .order("id"));
    },
  });
}

export function useSalvarQuantitativo(idObra: number) {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (item: {
      id?: string;
      tipo_quantitativo_id: string;
      quantidade: number;
    }) => {
      const payload = {
        obra_id: idObra,
        tipo_quantitativo_id: item.tipo_quantitativo_id,
        quantidade: item.quantidade,
      };

      const { error } = item.id
        ? await supabase.from("quantitativos_obras").update(payload).eq("id", item.id)
        : await supabase.from("quantitativos_obras").insert(payload);

      if (error) throw error;
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["quantitativos-obra", idObra] }),
  });
}

export function useExcluirQuantitativo(idObra: number) {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("quantitativos_obras")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["quantitativos-obra", idObra] }),
  });
}

/** Independent of the list RPC: its payload does not guarantee numero_uc. */
export async function buscarUcsDaObra(idObra: number): Promise<(string | null)[]> {
  return (await buscarAnalisesUcsDaObra(idObra)).map(a => a.numero_uc);
}

export interface AnaliseUcObra {
  id_analise: number;
  id_os: string;
  numero_uc: string | null;
  resultado_analise: string | null;
}

export function useAnalisesTxtObra(idObra: number | null, aberto: boolean) {
  return useQuery({
    queryKey: ["obra-analises-txt", idObra],
    enabled: idObra !== null && aberto,
    staleTime: 0,
    queryFn: () => buscarAnalisesUcsDaObra(idObra!),
  });
}

export function useGerarTxtObra(idObra: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (selecionadas: AnaliseUcObra[]) => {
      const atuais = await buscarAnalisesUcsDaObra(idObra);
      const conteudo = conferirSelecaoTxt(selecionadas, atuais);
      const unico = await salvarTxtUcsObra(idObra, conteudo);
      if (unico) return unico.txt;
      // Compatibilidade enquanto a função não existe no banco: grava em etapas.
      const { data, error } = await supabase.from("obra")
        .update({ txt_ucs: conteudo, check_txt: "Sim" } as never).eq("id_obra", idObra)
        .select("txt_ucs").single();
      if (error) throw error;
      const salvo = (data as unknown as { txt_ucs: string }).txt_ucs;
      if (salvo !== conteudo) throw erroLocal("Não foi possível confirmar o conteúdo do TXT salvo.");
      try {
        await marcarTxtGeradoOs(analisesComUcNoTxt(salvo, atuais));
      } catch {
        throw erroLocal("O TXT foi salvo na obra, mas não foi possível marcar as OSs. Confirme novamente para concluir.");
      }
      return salvo;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["obra-os-list", idObra] });
      qc.invalidateQueries({ queryKey: ["obras"] });
    },
  });
}

export async function buscarAnalisesUcsDaObra(idObra: number): Promise<AnaliseUcObra[]> {
  const oss = await buscarTodos<{ id_os: string }>((head) => supabase.from("caderno")
    .select("id_os", { count: "exact", head }).eq("id_obra", idObra).is("deleted_at", null).order("id_os"));
  const ucs: AnaliseUcObra[] = [];
  for (let i = 0; i < oss.length; i += 100) {
    const analises = await buscarTodos<AnaliseUcObra>((head) => supabase.from("analise_os")
      .select("id_analise,id_os,numero_uc,resultado_analise", { count: "exact", head }).in("id_os", oss.slice(i, i + 100).map(os => os.id_os))
      .eq("analise_atual", true).is("deleted_at", null).order("id_analise"));
    ucs.push(...analises);
  }
  return ucs;
}

/** Marca TXT gerado = "Sim" nas análises atuais cujas UCs estão no TXT da obra. */
export async function marcarTxtGeradoOs(idsAnalise: (number | string)[]) {
  for (let i = 0; i < idsAnalise.length; i += 100) {
    const lote = idsAnalise.slice(i, i + 100);
    const { data, error } = await supabase.from("analise_os").update({ txt_gerado: "Sim" } as never)
      .in("id_analise", lote as never).eq("analise_atual", true).is("deleted_at", null).select("id_analise");
    if (error) throw error;
    if (data?.length !== lote.length) throw erroLocal("Não foi possível confirmar a marcação de todas as OSs do TXT.");
  }
}
