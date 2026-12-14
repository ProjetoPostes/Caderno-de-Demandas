import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { History, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { HistoricoOsRow } from "@/integrations/supabase/schema";

const valor = (v: string | null) => (v == null || v === "" ? "—" : v);

export function HistoricoOsButton({ numOs }: { numOs: number }) {
  const [aberto, setAberto] = useState(false);
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["historico-os-detalhe", numOs],
    enabled: aberto,
    queryFn: async () => {
      const { data: registros, error: erroHistorico } = await supabase
        .from("historico_os")
        .select("id, num_os, user_id, campo, valor_old, valor_new, created_at")
        .eq("num_os", numOs)
        .order("created_at", { ascending: false })
        .limit(200);
      if (erroHistorico) throw erroHistorico;

      const rows = (registros ?? []) as HistoricoOsRow[];
      const ids = [...new Set(rows.map((r) => r.user_id).filter((id): id is string => !!id))];
      let usuarios = new Map<string, string>();
      if (ids.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("user_id, full_name, username")
          .in("user_id", ids);
        usuarios = new Map(
          ((profiles ?? []) as { user_id: string; full_name: string | null; username: string | null }[])
            .map((p) => [p.user_id, p.full_name || p.username || "Usuário"]),
        );
      }
      return { rows, usuarios };
    },
  });

  return (
    <Sheet open={aberto} onOpenChange={setAberto}>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm"><History className="mr-1 h-4 w-4" />Histórico</Button>
      </SheetTrigger>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader><SheetTitle>Últimas alterações da OS {numOs}</SheetTitle></SheetHeader>
        <div className="mt-4 space-y-3 text-sm">
          {isLoading && <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Carregando…</div>}
          {isError && <p className="text-destructive">Não foi possível carregar o histórico: {(error as { message?: string })?.message}</p>}
          {!isLoading && !isError && data?.rows.length === 0 && <p className="text-muted-foreground">Nenhuma alteração registrada.</p>}
          {data?.rows.map((r) => (
            <div key={r.id} className="rounded-md border p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{(r.user_id && data.usuarios.get(r.user_id)) || "Usuário"}</span>
                <Badge variant="secondary">{r.campo ?? "Alteração"}</Badge>
              </div>
              <p className="text-xs text-muted-foreground">{format(new Date(r.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}</p>
              <p className="mt-2 break-words text-xs">
                <span className="text-muted-foreground line-through">{valor(r.valor_old)}</span>{" → "}<span>{valor(r.valor_new)}</span>
              </p>
            </div>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}
