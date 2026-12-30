import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Loader2, Search, AlertCircle, ExternalLink, Building2, FileText } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { mensagemErroSegura } from "@/lib/mensagemErro";
import { cn } from "@/lib/utils";

interface OsDetalhe {
  id_os: string | null;
  num_os: number;
  id_obra: number | null;
  num_obra: string | null;
  cliente: string | null;
  tipo_carta_enviada: string | null;
  data_carta: string | null;
}

interface ObraDetalhe {
  id_obra: number | null;
  num_obra: string;
  status: string | null;
  analise_obra: string | null;
  etapa: string | null;
}

interface DemandaOsTabProps {
  numos: number[];
  numObras?: string[];
  permitirSelecao: boolean;
  selecionadas: number[];
  onChange: (proximas: number[]) => void;
  somenteLeitura?: boolean;
  onAntesDeNavegar?: () => void;
}

export function DemandaOsTab({ numos, numObras = [], permitirSelecao, selecionadas, onChange, somenteLeitura = false, onAntesDeNavegar }: DemandaOsTabProps) {
  const navigate = useNavigate();
  const [busca, setBusca] = useState("");
  const [confirmacao, setConfirmacao] = useState<{ tipo: "unica"; numOs: number } | { tipo: "todas" } | null>(null);

  const abrirRota = (rota: string) => {
    onAntesDeNavegar?.();
    navigate(rota);
  };

  const chaveOs = useMemo(() => numos.join(","), [numos]);
  const chaveObras = useMemo(() => numObras.join(","), [numObras]);

  const { data: detalhesOs = [], isLoading: carregandoOs, error: erroOs } = useQuery({
    queryKey: ["demanda-oss-detalhes", chaveOs],
    enabled: numos.length > 0,
    queryFn: async (): Promise<OsDetalhe[]> => {
      const encontrados: OsDetalhe[] = [];
      for (let i = 0; i < numos.length; i += 100) {
        const lote = numos.slice(i, i + 100);
        const { data, error: err } = await supabase
          .from("caderno")
          .select("id_os,num_os,tipo_carta_enviada,data_carta,cliente:id_cliente(nome),obra:id_obra(id_obra,num_obra)")
          .is("deleted_at", null)
          .in("num_os", lote)
          .order("num_os", { ascending: true });
        if (err) throw err;
        for (const row of (data ?? []) as any[]) {
          const idOsTexto = row.id_os != null ? String(row.id_os).trim() : "";
          const idObraNum = row.obra?.id_obra != null ? Number(row.obra.id_obra) : NaN;
          encontrados.push({
            id_os: idOsTexto ? idOsTexto : null,
            num_os: Number(row.num_os),
            id_obra: Number.isFinite(idObraNum) ? idObraNum : null,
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

  const { data: detalhesObras = [], isLoading: carregandoObras, error: erroObras } = useQuery({
    queryKey: ["demanda-obras-detalhes", chaveObras],
    enabled: numObras.length > 0,
    queryFn: async (): Promise<ObraDetalhe[]> => {
      const encontrados: ObraDetalhe[] = [];
      for (let i = 0; i < numObras.length; i += 100) {
        const lote = numObras.slice(i, i + 100);
        const { data, error: err } = await supabase
          .from("obra")
          .select("id_obra,num_obra,status,analise_obra,etapa")
          .is("deleted_at", null)
          .in("num_obra", lote)
          .order("num_obra", { ascending: true });
        if (err) throw err;
        for (const row of (data ?? []) as any[]) {
          const idObraNum = row.id_obra != null ? Number(row.id_obra) : NaN;
          encontrados.push({
            id_obra: Number.isFinite(idObraNum) ? idObraNum : null,
            num_obra: String(row.num_obra ?? ""),
            status: row.status ?? null,
            analise_obra: row.analise_obra ?? null,
            etapa: row.etapa ?? null,
          });
        }
      }
      return encontrados;
    },
  });

  const itensOs = useMemo<OsDetalhe[]>(() => {
    const porNumero = new Map(detalhesOs.map((d) => [d.num_os, d]));
    return numos.map((n) => porNumero.get(n) ?? { id_os: null, num_os: n, id_obra: null, num_obra: null, cliente: null, tipo_carta_enviada: null, data_carta: null });
  }, [numos, detalhesOs]);

  const itensObras = useMemo<ObraDetalhe[]>(() => {
    const porNumero = new Map(detalhesObras.map((d) => [d.num_obra, d]));
    return numObras.map((n) => porNumero.get(n) ?? { id_obra: null, num_obra: n, status: null, analise_obra: null, etapa: null });
  }, [numObras, detalhesObras]);

  const ossFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return itensOs;
    return itensOs.filter((i) =>
      String(i.num_os).includes(termo) ||
      (i.num_obra && i.num_obra.toLowerCase().includes(termo)) ||
      (i.cliente && i.cliente.toLowerCase().includes(termo))
    );
  }, [itensOs, busca]);

  const obrasFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return itensObras;
    return itensObras.filter((i) =>
      i.num_obra.toLowerCase().includes(termo) ||
      (i.status && i.status.toLowerCase().includes(termo)) ||
      (i.analise_obra && i.analise_obra.toLowerCase().includes(termo)) ||
      (i.etapa && i.etapa.toLowerCase().includes(termo))
    );
  }, [itensObras, busca]);

  const selecionadasSet = useMemo(() => new Set(selecionadas), [selecionadas]);
  const isLoading = carregandoOs || carregandoObras;
  const error = erroOs ?? erroObras;
  const editavel = permitirSelecao && !somenteLeitura;
  const semResultados = ossFiltradas.length === 0 && obrasFiltradas.length === 0;

  const alternarOs = (numOs: number) => {
    if (!editavel) return;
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

  const placeholderBusca = numos.length > 0 && numObras.length > 0
    ? "Buscar por OS, obra ou cliente..."
    : numObras.length > 0
      ? "Buscar por obra ou status..."
      : "Buscar por OS, obra ou cliente...";

  return (
    <>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder={placeholderBusca} className="pl-8 h-9" />
          </div>
          {editavel && (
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
            <span>{mensagemErroSegura(error, "Não foi possível carregar os detalhes dos itens.")}</span>
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin mr-2" />
            <span className="text-sm">Carregando...</span>
          </div>
        ) : semResultados ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Nenhum item encontrado para essa busca.</p>
        ) : (
          <div className="max-h-[300px] space-y-3 overflow-y-auto pr-1">
            {obrasFiltradas.length > 0 && (
              <div className="space-y-2">
                {ossFiltradas.length > 0 && (
                  <p className="text-xs font-medium text-muted-foreground">Obras ({obrasFiltradas.length})</p>
                )}
                {obrasFiltradas.map((obra) => (
                  <div
                    key={obra.num_obra}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-3 transition-colors",
                      obra.id_obra != null && "cursor-pointer hover:bg-muted/50",
                    )}
                    onClick={() => { if (obra.id_obra != null) abrirRota(`/obras/${obra.id_obra}`); }}
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold">Obra {obra.num_obra}</span>
                          {obra.analise_obra && <Badge variant="secondary" className="text-[11px]">{obra.analise_obra}</Badge>}
                          {obra.status && <Badge variant="outline" className="text-[11px] font-normal">{obra.status}</Badge>}
                        </div>
                        {obra.etapa && <p className="truncate text-xs text-muted-foreground">{obra.etapa}</p>}
                      </div>
                    </div>
                    {obra.id_obra != null ? (
                      <Button type="button" variant="ghost" size="sm" className="h-8 shrink-0 gap-1 text-xs" onClick={(e) => { e.stopPropagation(); abrirRota(`/obras/${obra.id_obra}`); }}>
                        Analisar <ExternalLink className="h-3.5 w-3.5" />
                      </Button>
                    ) : (
                      <span className="shrink-0 text-xs text-muted-foreground">Não encontrada</span>
                    )}
                  </div>
                ))}
              </div>
            )}

            {ossFiltradas.length > 0 && (
              <div className="space-y-2">
                {obrasFiltradas.length > 0 && (
                  <p className="text-xs font-medium text-muted-foreground">OSs ({ossFiltradas.length})</p>
                )}
                {ossFiltradas.map((item) => {
                  const marcada = permitirSelecao && selecionadasSet.has(item.num_os);
                  return (
                    <div
                      key={item.num_os}
                      className={cn(
                        "flex items-start justify-between gap-3 rounded-lg border p-3 transition-colors",
                        !permitirSelecao && item.id_os != null && "cursor-pointer hover:bg-muted/50",
                        marcada ? "border-primary/40 bg-primary/5" : "border-border bg-card",
                      )}
                      onClick={() => { if (!permitirSelecao && item.id_os != null) abrirRota(`/analise/${item.id_os}`); }}
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        {permitirSelecao ? (
                          <Checkbox
                            checked={marcada}
                            disabled={somenteLeitura}
                            onCheckedChange={() => alternarOs(item.num_os)}
                            className="mt-0.5"
                            aria-label={`Selecionar OS ${item.num_os}`}
                          />
                        ) : (
                          <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                        )}
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            {item.id_os != null ? (
                              <button
                                type="button"
                                className="text-left text-sm font-semibold hover:underline"
                                onClick={(e) => { e.stopPropagation(); abrirRota(`/analise/${item.id_os}`); }}
                              >
                                OS {item.num_os}
                              </button>
                            ) : (
                              <span className="text-sm font-semibold">OS {item.num_os}</span>
                            )}
                            {item.num_obra && (
                              item.id_obra != null ? (
                                <button
                                  type="button"
                                  title="Abrir validação da obra"
                                  onClick={(e) => { e.stopPropagation(); abrirRota(`/obras/${item.id_obra}`); }}
                                >
                                  <Badge variant="outline" className="cursor-pointer text-[11px] font-normal hover:bg-muted">
                                    Obra {item.num_obra}
                                  </Badge>
                                </button>
                              ) : (
                                <Badge variant="outline" className="text-[11px] font-normal">
                                  Obra {item.num_obra}
                                </Badge>
                              )
                            )}
                          </div>
                          <p className="truncate text-xs text-muted-foreground">
                            {item.cliente || "Cliente não informado"}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {item.tipo_carta_enviada && (
                          <Badge variant="secondary" className="text-[11px]">
                            {item.tipo_carta_enviada}
                            {item.data_carta ? ` · ${format(new Date(item.data_carta), "dd/MM/yy", { locale: ptBR })}` : ""}
                          </Badge>
                        )}
                        {item.id_os != null ? (
                          <Button type="button" variant="ghost" size="sm" className="h-8 gap-1 text-xs" onClick={(e) => { e.stopPropagation(); abrirRota(`/analise/${item.id_os}`); }}>
                            Analisar <ExternalLink className="h-3.5 w-3.5" />
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">Não encontrada</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {editavel && selecionadas.length === 0 && (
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