import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Profile } from "@/types/database";
import { toast } from "sonner";
import { mapDatabaseError } from "@/lib/errorHandler";
import {
  BUCKET_AVATARS,
  caminhoAvatarUsuario,
  extrairCaminhoAvatar,
  validarArquivoAvatar,
} from "@/lib/avatarPerfil";

export function useProfile() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const { data: profile, isLoading } = useQuery({
    queryKey: ["profile", user?.id],
    queryFn: async () => {
      if (!user) return null;
      
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      
      if (error) throw error;
      return data as Profile | null;
    },
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
  });

  const updateMutation = useMutation({
    mutationFn: async (updates: Partial<Profile>) => {
      if (!user) throw new Error("Usuário não autenticado");
      
      const { error } = await supabase
        .from("profiles")
        .update(updates)
        .eq("user_id", user.id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      toast.success("Perfil atualizado com sucesso!");
    },
    onError: (error) => {
      toast.error(mapDatabaseError(error));
    },
  });

  const uploadAvatarMutation = useMutation({
    mutationFn: async (file: File) => {
      if (!user) throw new Error("Usuário não autenticado");
      const erroValidacao = validarArquivoAvatar(file);
      if (erroValidacao) throw new Error(erroValidacao);

      const novoCaminho = caminhoAvatarUsuario(user.id, file.type);
      const { error: uploadError } = await supabase.storage
        .from(BUCKET_AVATARS)
        .upload(novoCaminho, file, { contentType: file.type, upsert: false });
      if (uploadError) throw uploadError;

      const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: novoCaminho })
        .eq("user_id", user.id);
      if (updateError) {
        await supabase.storage.from(BUCKET_AVATARS).remove([novoCaminho]).catch(() => undefined);
        throw updateError;
      }

      const caminhoAntigo = extrairCaminhoAvatar(profile?.avatar_url);
      if (caminhoAntigo && caminhoAntigo !== novoCaminho) {
        await supabase.storage.from(BUCKET_AVATARS).remove([caminhoAntigo]).catch(() => undefined);
      }
      return novoCaminho;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      queryClient.invalidateQueries({ queryKey: ["avatar-signed-url"] });
      queryClient.invalidateQueries({ queryKey: ["avatar-signed-urls"] });
      toast.success("Foto de perfil atualizada!");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? mapDatabaseError(error) : "Erro ao enviar foto de perfil.");
    },
  });

  const removeAvatarMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Usuário não autenticado");
      const caminhoAntigo = extrairCaminhoAvatar(profile?.avatar_url);

      const { error } = await supabase
        .from("profiles")
        .update({ avatar_url: null })
        .eq("user_id", user.id);
      if (error) throw error;

      if (caminhoAntigo) {
        await supabase.storage.from(BUCKET_AVATARS).remove([caminhoAntigo]).catch(() => undefined);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      queryClient.invalidateQueries({ queryKey: ["avatar-signed-url"] });
      queryClient.invalidateQueries({ queryKey: ["avatar-signed-urls"] });
      toast.success("Foto de perfil removida!");
    },
    onError: (error) => {
      toast.error(mapDatabaseError(error));
    },
  });

  return {
    profile,
    isLoading,
    updateProfile: updateMutation.mutate,
    isUpdating: updateMutation.isPending,
    uploadAvatar: uploadAvatarMutation.mutateAsync,
    isUploadingAvatar: uploadAvatarMutation.isPending,
    removeAvatar: removeAvatarMutation.mutateAsync,
    isRemovingAvatar: removeAvatarMutation.isPending,
  };
}
