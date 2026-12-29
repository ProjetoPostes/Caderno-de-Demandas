import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { History, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { camposAlterados } from "@/lib/historicoAlteracoes";
import { mensagemErroSegura } from "@/lib/mensagemErro";

interface Registro {
  id: string;
  action: string;
  created_at: string;
  usuario_nome: string | null;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
}

const ROTULO: Record<string, string> = { INSERT: "Criação", UPDATE: "Alteração", DELETE: "Exclusão" };
const valor = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v));

export function HistoricoOsButton({ idOs, numOs }: { idOs: string; numOs: number }) {
  const [aberto, setAberto] = useState(false);
  const { data = [], isLoading, isError, error } = useQuery({
    queryKey: ["historico-os-detalhe", idOs],
    enabled: aberto,
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase.rpc as any)("get_historico_os", { p_id_os: idOs });
      if (error) throw error;
      return (data ?? []) as Registro[];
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
          {isError && <p className="text-destructive">{mensagemErroSegura(error, "Não foi possível carregar o histórico.")}</p>}
          {!isLoading && !isError && data.length === 0 && <p className="text-muted-foreground">Nenhuma alteração registrada.</p>}
          {data.map((r) => {
            const campos = camposAlterados(r.old_data, r.new_data);
            return (
              <div key={r.id} className="rounded-md border p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{r.usuario_nome ?? "Usuário"}</span>
                  <Badge variant="secondary">{ROTULO[r.action] ?? r.action}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">{format(new Date(r.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}</p>
                <ul className="mt-2 space-y-1">
                  {campos.map((c) => (
                    <li key={c.campo} className="break-words text-xs">
                      <span className="font-medium">{c.campo}:</span>{" "}
                      <span className="text-muted-foreground line-through">{valor(c.antes)}</span> → <span>{valor(c.depois)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </SheetContent>
    </Sheet>
  );
}
