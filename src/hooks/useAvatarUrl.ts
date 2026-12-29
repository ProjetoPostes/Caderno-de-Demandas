import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { BUCKET_AVATARS, extrairCaminhoAvatar, isUrlExternaAvatar } from "@/lib/avatarPerfil";

const VALIDADE_URL_SEGUNDOS = 3600;
const STALE_TIME_MS = 45 * 60 * 1000;

export function useAvatarUrl(avatarRef: string | null | undefined): string | undefined {
  const caminho = extrairCaminhoAvatar(avatarRef);

  const { data } = useQuery({
    queryKey: ["avatar-signed-url", caminho],
    queryFn: async () => {
      if (!caminho) return null;
      const { data: signed, error } = await supabase.storage
        .from(BUCKET_AVATARS)
        .createSignedUrl(caminho, VALIDADE_URL_SEGUNDOS);
      if (error || !signed?.signedUrl) return null;
      return signed.signedUrl;
    },
    enabled: Boolean(caminho),
    staleTime: STALE_TIME_MS,
    gcTime: 55 * 60 * 1000,
    retry: false,
  });

  if (isUrlExternaAvatar(avatarRef)) return avatarRef?.trim();
  return data ?? undefined;
}

export function useAvatarUrls(refs: Array<string | null | undefined>): Record<string, string> {
  const caminhos = useMemo(() => {
    const set = new Set<string>();
    for (const ref of refs) {
      const c = extrairCaminhoAvatar(ref);
      if (c) set.add(c);
    }
    return Array.from(set).sort();
  }, [refs]);

  const { data } = useQuery({
    queryKey: ["avatar-signed-urls", caminhos],
    queryFn: async () => {
      if (!caminhos.length) return {} as Record<string, string>;
      const { data: signedList, error } = await supabase.storage
        .from(BUCKET_AVATARS)
        .createSignedUrls(caminhos, VALIDADE_URL_SEGUNDOS);
      if (error || !signedList) return {} as Record<string, string>;
      const mapa: Record<string, string> = {};
      for (const item of signedList) {
        if (item.path && item.signedUrl) mapa[item.path] = item.signedUrl;
      }
      return mapa;
    },
    enabled: caminhos.length > 0,
    staleTime: STALE_TIME_MS,
    gcTime: 55 * 60 * 1000,
    retry: false,
  });

  return useMemo(() => {
    const resultado: Record<string, string> = { ...(data ?? {}) };
    for (const ref of refs) {
      if (ref && isUrlExternaAvatar(ref)) resultado[ref] = ref.trim();
    }
    return resultado;
  }, [data, refs]);
}