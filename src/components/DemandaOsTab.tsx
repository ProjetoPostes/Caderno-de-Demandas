import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Loader2, Search, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { mensagemErroSegura } from "@/lib/mensagemErro";
import { cn } from "@/lib/utils";

interface OsDetalhe {
  num_os: number;
  num_obra: string | null;
  cliente: string | null;
  tipo_carta_enviada: string | null;
  data_carta: string | null;
}

interface DemandaOsTabProps {
  numos: number[];
  selecionadas: number[];
  onChange: (proximas: number[]) => void;
  somenteLeitura?: boolean;
}

export function DemandaOsTab({ numos, selecionadas, onChange, somenteLeitura = false }: DemandaOsTabProps) {
  const [busca, setBusca] = useState("");
  const [confirmacao, setConfirmacao] = useState<{ tipo: "unica"; numOs: number } | { tipo: "todas" } | null>(null);

  const chave = useMemo(() => numos.join(","), [numos]);
  const { data: detalhes = [], isLoading, error } = useQuery({
    queryKey: ["demanda-oss-detalhes", chave],
    enabled: numos.length > 0,
    queryFn: async (): Promise<OsDetalhe[]> => {
      const encontrados: OsDetalhe[] = [];
      for (let i = 0; i < numos.length; i += 100) {
        const lote = numos.slice(i, i + 100);
        const { data, error: err } = await supabase
          .from("caderno")
          .select("num_os,tipo_carta_enviada,data_carta,cliente:id_cliente(nome),obra:id_obra(num_obra)")
          .is("deleted_at", null)
          .in("num_os", lote)
          .order("num_os", { ascending: true });
        if (err) throw err;
        for (const row of (data ?? []) as any[]) {
          encontrados.push({
            num_os: Number(row.num_os),
            num_obra: row.obra?.num_obra != null ? String(row.obra.num_obra) : null,
            cliente: row.cliente?.nome ?? null,
            tipo_carta_enviada: row.tipo_carta_enviada ?? null,
            data_carta: row.data_carta ?? null,
          });
        }
      }
      return encontrados;
    },
  });

  const itens = useMemo<OsDetalhe[]>(() => {
    const porNumero = new Map(detalhes.map((d) => [d.num_os, d]));
    return numos.map((n) => porNumero.get(n) ?? { num_os: n, num_obra: null, cliente: null, tipo_carta_enviada: null, data_carta: null });
  }, [numos, detalhes]);

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return itens;
    return itens.filter((i) =>
      String(i.num_os).includes(termo) ||
      (i.num_obra && i.num_obra.toLowerCase().includes(termo)) ||
      (i.cliente && i.cliente.toLowerCase().includes(termo))
    );
  }, [itens, busca]);

  const selecionadasSet = useMemo(() => new Set(selecionadas), [selecionadas]);

  const alternarOs = (numOs: number) => {
    if (somenteLeitura) return;
    if (selecionadasSet.has(numOs)) {
      setConfirmacao({ tipo: "unica", numOs });
    } else {
      onChange([...selecionadas, numOs]);
    }
  };

  const confirmarRetirada = () => {
    if (!confirmacao) return;
    if (confirmacao.tipo === "todas") {
      onChange([]);
    } else {
      onChange(selecionadas.filter((n) => n !== confirmacao.numOs));
    }
    setConfirmacao(null);
  };

  return (
    <>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por OS, obra ou cliente..." className="pl-8 h-9" />
          </div>
          {!somenteLeitura && (
            <div className="flex items-center gap-1.5">
              <Button type="button" variant="outline" size="sm" onClick={() => onChange([...numos])} disabled={selecionadas.length === numos.length}>
                Marcar todas
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => setConfirmacao({ tipo: "todas" })} disabled={selecionadas.length === 0}>
                Limpar
              </Button>
            </div>
          )}
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{mensagemErroSegura(error, "Não foi possível carregar os detalhes das OSs.")}</span>
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin mr-2" />
            <span className="text-sm">Carregando OSs...</span>
          </div>
        ) : filtrados.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma OS encontrada para essa busca.</p>
        ) : (
          <div className="max-h-[280px] space-y-2 overflow-y-auto pr-1">
            {filtrados.map((item) => {
              const marcada = selecionadasSet.has(item.num_os);
              return (
                <label
                  key={item.num_os}
                  className={cn(
                    "flex items-start justify-between gap-3 rounded-lg border p-3 transition-colors",
                    !somenteLeitura && "cursor-pointer hover:bg-muted/50",
                    marcada ? "border-primary/40 bg-primary/5" : "border-border bg-card",
                  )}
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <Checkbox
                      checked={marcada}
                      disabled={somenteLeitura}
                      onCheckedChange={() => alternarOs(item.num_os)}
                      className="mt-0.5"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold">OS {item.num_os}</span>
                        {item.num_obra && (
                          <Badge variant="outline" className="text-[11px] font-normal">
                            Obra {item.num_obra}
                          </Badge>
                        )}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {item.cliente || "Cliente não informado"}
                      </p>
                    </div>
                  </div>
                  {item.tipo_carta_enviada && (
                    <Badge variant="secondary" className="shrink-0 text-[11px]">
                      {item.tipo_carta_enviada}
                      {item.data_carta ? ` · ${format(new Date(item.data_carta), "dd/MM/yy", { locale: ptBR })}` : ""}
                    </Badge>
                  )}
                </label>
              );
            })}
          </div>
        )}

        {!somenteLeitura && selecionadas.length === 0 && (
          <p className="text-xs text-destructive">
            Nenhuma OS marcada. Marque ao menos uma OS para concluir esta demanda pela janela de detalhes.
          </p>
        )}
      </div>

      <AlertDialog open={!!confirmacao} onOpenChange={(v) => { if (!v) setConfirmacao(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmacao?.tipo === "todas" ? "Retirar todas as OSs da conclusão?" : "Retirar OS da conclusão?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmacao?.tipo === "todas" ? (
                <>Deseja realmente desmarcar todas as <strong>{selecionadas.length}</strong> OSs selecionadas? Enquanto nenhuma OS estiver marcada, não será possível concluir a demanda por esta janela.</>
              ) : confirmacao ? (
                <>Deseja realmente retirar a <strong>OS {confirmacao.numOs}</strong> da conclusão desta demanda? Ela não receberá o registro da carta.</>
              ) : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarRetirada}>
              {confirmacao?.tipo === "todas" ? "Desmarcar todas" : "Retirar OS"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}