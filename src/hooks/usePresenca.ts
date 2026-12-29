import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useProfile } from "@/hooks/useProfile";

export interface PresencaUsuario { userId: string; nome: string; editando: boolean; avatarUrl: string | null; }

/** Presença volátil (Supabase Realtime Presence) de quem está na mesma tela. Não grava nada no banco. */
export function usePresenca(canal: string | null, editando: boolean) {
  const { user } = useAuth();
  const { profile } = useProfile();
  const [outros, setOutros] = useState<PresencaUsuario[]>([]);
  const [ch, setCh] = useState<ReturnType<typeof supabase.channel> | null>(null);
  const nome = profile?.full_name || (user?.user_metadata?.full_name as string) || user?.email || "Usuário";
  const avatarUrl = profile?.avatar_url ?? null;

  useEffect(() => {
    if (!canal || !user) return;
    const c = supabase.channel(canal, { config: { presence: { key: user.id } } });
    c.on("presence", { event: "sync" }, () => {
      const estado = c.presenceState<PresencaUsuario>();
      const lista: PresencaUsuario[] = [];
      for (const [key, metas] of Object.entries(estado)) {
        if (key === user.id || !metas.length) continue;
        const m = metas[metas.length - 1];
        lista.push({ userId: key, nome: m.nome, editando: metas.some((x) => x.editando), avatarUrl: m.avatarUrl ?? null });
      }
      setOutros(lista);
    }).subscribe((status) => { if (status === "SUBSCRIBED") setCh(c); });
    return () => { setCh(null); setOutros([]); supabase.removeChannel(c); };
  }, [canal, user]);

  useEffect(() => {
    if (ch && user) ch.track({ userId: user.id, nome, editando, avatarUrl });
  }, [ch, user, nome, editando, avatarUrl]);

  return outros;
}
