import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { buscarTodos } from "@/lib/buscarTodos";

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

export async function buscarAnalisesUcsDaObra(idObra: number): Promise<{ id_analise: number; numero_uc: string | null }[]> {
  const oss = await buscarTodos<{ id_os: string }>((head) => supabase.from("caderno")
    .select("id_os", { count: "exact", head }).eq("id_obra", idObra).is("deleted_at", null).order("id_os"));
  const ucs: { id_analise: number; numero_uc: string | null }[] = [];
  for (let i = 0; i < oss.length; i += 100) {
    const analises = await buscarTodos<{ id_analise: number; numero_uc: string | null }>((head) => supabase.from("analise_os")
      .select("id_analise,numero_uc", { count: "exact", head }).in("id_os", oss.slice(i, i + 100).map(os => os.id_os))
      .eq("analise_atual", true).is("deleted_at", null).order("id_analise"));
    ucs.push(...analises);
  }
  return ucs;
}

/** Marca TXT gerado = "Sim" nas análises atuais cujas UCs estão no TXT da obra. */
export async function marcarTxtGeradoOs(idsAnalise: (number | string)[]) {
  for (let i = 0; i < idsAnalise.length; i += 100) {
    const { error } = await supabase.from("analise_os").update({ txt_gerado: "Sim" } as never).in("id_analise", idsAnalise.slice(i, i + 100) as never);
    if (error) throw error;
  }
}
