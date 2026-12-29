import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Demanda } from "@/types/database";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { mapDatabaseError } from "@/lib/errorHandler";
import { softDelete } from "./useSecurityRpc";
import { alvosConclusao } from "@/lib/demandaObras";

export type CreateDemandaInput = Omit<
  Demanda,
  "id" | "created_at" | "updated_at" | "criado_por" | "deleted_at" | "deleted_by" | "num_obra" | "num_os"
> & { num_obra?: string | null; num_os?: number | null };

export const TIPOS_DEMANDA = ["Envio de carta", "Análise", "Atualização de orçamento", "Geração de OS espelho"];

export { extractNumObras, extractNumos } from "@/lib/demandaObras";
export const TIPOS_CARTA = [
  "Futuro Pleito",
  "Sem casa",
  "Sem documento de posse",
  "Sem critério",
  "Orçamento",
  "Suspensão de Obra",
  "Retomada de Obra",
];

// Strip the legacy `tipo` alias when sending to the DB (column doesn't exist)
function stripDb(d: Partial<Demanda>): Record<string, unknown> {
  const { tipo: _tipo, ...rest } = d;
  return rest as Record<string, unknown>;
}

export function useDemandas() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const { data, isLoading, error } = useQuery({
    queryKey: ["demandas"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("demandas")
        .select("*")
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return ((data ?? []) as Demanda[]).map((d) => ({
        ...d,
        tipo: d.tipo_demanda, // alias for back-compat in UI
      }));
    },
    enabled: !!user,
  });

  const createMutation = useMutation({
    mutationFn: async (demanda: CreateDemandaInput) => {
      const payload = stripDb({ ...demanda, criado_por: user!.id } as Partial<Demanda>);
      const { error } = await supabase.from("demandas").insert(payload);
      if (error) throw error;
      return demanda;
    },
    onSuccess: (_, demanda) => {
      queryClient.invalidateQueries({ queryKey: ["demandas"] });
      toast.success("Demanda criada", {
        description: `"${demanda.titulo}" foi adicionada ao sistema.`,
      });
    },
    onError: (error) =>
      toast.error("Erro ao criar demanda", { description: mapDatabaseError(error) }),
  });

  const updateMutation = useMutation({
    mutationFn: async (demanda: Partial<Demanda> & { id: string }) => {
      const { id, ...rest } = demanda;
      const payload = stripDb(rest);
      const { error } = await supabase.from("demandas").update(payload).eq("id", id);
      if (error) throw error;
      return demanda;
    },
    onSuccess: (_, demanda) => {
      queryClient.invalidateQueries({ queryKey: ["demandas"] });
      toast.success("Demanda atualizada", {
        description: demanda.titulo
          ? `"${demanda.titulo}" foi atualizada.`
          : "As alterações foram salvas.",
      });
    },
    onError: (error) =>
      toast.error("Erro ao atualizar demanda", {
        description: mapDatabaseError(error),
      }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const result = await softDelete("demandas", id);
      if (!result.success) throw new Error(result.error || "Erro ao deletar demanda");
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["demandas"] });
      toast.success("Demanda removida");
    },
    onError: (error) =>
      toast.error("Erro ao remover demanda", { description: mapDatabaseError(error) }),
  });

  const concluirDemandaMutation = useMutation({
    mutationFn: async (entrada: Demanda | { demanda: Demanda; numosSelecionados?: number[] }) => {
      const demanda = "demanda" in entrada ? entrada.demanda : entrada;
      const numosSelecionados = "demanda" in entrada ? entrada.numosSelecionados : undefined;
      const { numos, numObras: unicas } = alvosConclusao(demanda, numosSelecionados);
      const dataCarta = new Date().toISOString().split("T")[0];

      // Conclusão, carta no Caderno e responsável das obras gravados juntos pelo banco.
      const { data: unico, error: erroUnico } = await (supabase.rpc as any)("concluir_demanda", {
        p_id: demanda.id, p_num_os: numos, p_num_obras: unicas, p_data_carta: dataCarta,
      });
      if (!erroUnico) {
        const r = (unico ?? {}) as { os_atualizadas?: number; obras_atualizadas?: number };
        return { demanda, cadernoCount: r.os_atualizadas ?? 0, cadernoError: false, obrasCount: r.obras_atualizadas ?? 0 };
      }
      if (erroUnico.code !== "PGRST202" && erroUnico.code !== "42883") throw erroUnico;

      // Compatibilidade enquanto a função não existe no banco: grava em etapas.
      let cadernoCount = 0;
      let cadernoError = false;

      if (numos.length > 0) {
        const { error: cadErr } = await supabase
          .from("caderno")
          .update({ tipo_carta_enviada: demanda.tipo_carta, data_carta: dataCarta })
          .in("num_os", numos);
        if (cadErr) {
          console.error("Erro ao atualizar caderno:", cadErr);
          cadernoError = true;
        } else {
          cadernoCount = numos.length;
        }
      }

      const { error } = await supabase
        .from("demandas")
        .update({ status: "Concluída" })
        .eq("id", demanda.id);
      if (error) throw error;

      // Responsável das obras da demanda passa a ser quem concluiu
      let obrasCount = 0;
      if (unicas.length > 0 && user) {
        const { data: perfil } = await supabase
          .from("profiles").select("full_name").eq("user_id", user.id).maybeSingle();
        const nome = (perfil as { full_name?: string | null } | null)?.full_name || user.email || user.id;
        const { error: obraErr } = await supabase
          .from("obra").update({ responsavel: nome }).in("num_obra", unicas);
        if (obraErr) { console.error("Erro ao atualizar responsável da obra:", obraErr); cadernoError = true; }
        else obrasCount = unicas.length;
      }

      return { demanda, cadernoCount, cadernoError, obrasCount };
    },
    onSuccess: ({ demanda, cadernoCount, cadernoError, obrasCount }) => {
      queryClient.invalidateQueries({ queryKey: ["obras"] });
      queryClient.invalidateQueries({ queryKey: ["demandas"] });
      queryClient.invalidateQueries({ queryKey: ["caderno"] });
      if (cadernoError) {
        toast.warning("Demanda concluída com ressalvas", {
          description: `"${demanda.titulo}" foi concluída, mas houve erro ao atualizar o Caderno ou o responsável da obra.`,
        });
      } else {
        toast.success("Demanda concluída", {
          description: `"${demanda.titulo}" foi marcada como concluída.${
            cadernoCount > 0 ? ` Caderno atualizado para ${cadernoCount} OS(s).` : ""
          }${obrasCount > 0 ? ` Responsável atualizado em ${obrasCount} obra(s).` : ""}`,
        });
      }
    },
    onError: (error) =>
      toast.error("Erro ao concluir demanda", { description: mapDatabaseError(error) }),
  });

  return {
    data: data ?? [],
    isLoading,
    error,
    createDemanda: createMutation.mutate as (demanda: CreateDemandaInput) => void,
    updateDemanda: updateMutation.mutate,
    deleteDemanda: deleteMutation.mutate,
    concluirDemanda: concluirDemandaMutation.mutate,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
    isConcluindo: concluirDemandaMutation.isPending,
  };
}
