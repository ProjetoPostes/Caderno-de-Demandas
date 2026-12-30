import { useState, useEffect, useMemo, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useDemandas } from "@/hooks/useDemandas";
import { useRemetentesDemandas } from "@/hooks/useRemetentesDemandas";
import { useAvatarUrls } from "@/hooks/useAvatarUrl";
import { extrairCaminhoAvatar } from "@/lib/avatarPerfil";
import { useAuth } from "@/contexts/AuthContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Loader2, Calendar, Clock, CheckCircle, GripVertical, Trash2, AlertTriangle, ArrowUp, Minus, ArrowDown } from "lucide-react";
import { COLUNAS_QUADRO, colunaDoStatus, novoStatusAoSoltar, rotuloPrazo, type DestinoQuadro, type TomPrazo } from "@/lib/quadroDemandas";
import { limparSelecaoRetornoDemanda, obrasVinculadasDemanda, ossSelecionaveisDemanda, ossVinculadasDemanda } from "@/lib/demandaObras";
import { format, isToday, isTomorrow, isPast } from "date-fns";
import type React from "react";
import { ptBR } from "date-fns/locale";
import { Demanda } from "@/types/database";
import { DemandaDetailDialog } from "@/components/DemandaDetailDialog";
import { cn } from "@/lib/utils";

const iniciais = (n: string) =>
  n.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";

const PRIORIDADE_ESTILO: Record<string, { borda: string; selo: string; Icone: typeof AlertTriangle }> = {
  Urgente: {
    borda: "border-l-4 border-l-destructive",
    selo: "bg-destructive text-destructive-foreground shadow-sm ring-1 ring-destructive/30",
    Icone: AlertTriangle,
  },
  Alta: {
    borda: "border-l-4 border-l-amber-500",
    selo: "bg-amber-500 text-slate-950 shadow-sm ring-1 ring-amber-600/30",
    Icone: ArrowUp,
  },
  Normal: {
    borda: "border-l-4 border-l-primary/50",
    selo: "border border-primary/30 bg-primary/15 text-primary",
    Icone: Minus,
  },
  Baixa: {
    borda: "border-l-4 border-l-muted-foreground/30",
    selo: "border border-border bg-muted text-muted-foreground",
    Icone: ArrowDown,
  },
};


export default function MinhasDemandasPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const highlightId = searchParams.get("highlight");
  const demandaParamId = searchParams.get("demanda");
  const abaParam: "detalhes" | "oss" = searchParams.get("aba") === "oss" ? "oss" : "detalhes";
  const { user } = useAuth();
  const { data: demandas, isLoading, updateDemanda, concluirDemanda } = useDemandas();
  const [filtroRapido, setFiltroRapido] = useState<"todas" | "hoje" | "atrasadas">("todas");
  const [filtroTipo, setFiltroTipo] = useState<string | null>(null);
  const [arrastandoId, setArrastandoId] = useState<string | null>(null);
  const [colunaAlvo, setColunaAlvo] = useState<DestinoQuadro | null>(null);
  const [canceladasOpen, setCanceladasOpen] = useState(false);
  const quadroRef = useRef<HTMLDivElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const [alturaQuadro, setAlturaQuadro] = useState(600);
  const [selectedDemanda, setSelectedDemanda] = useState<Demanda | null>(null);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [highlightedId, setHighlightedId] = useState<string | null>(highlightId);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingStatusChange, setPendingStatusChange] = useState<{ id: string; status: string; numosSelecionados?: number[] } | null>(null);

  useEffect(() => {
    const atualizarAltura = () => {
      if (quadroRef.current) setAlturaQuadro(Math.max(360, window.innerHeight - quadroRef.current.getBoundingClientRect().top - 24));
    };
    atualizarAltura();
    window.addEventListener("resize", atualizarAltura);
    const observer = new ResizeObserver(atualizarAltura);
    if (areaRef.current) observer.observe(areaRef.current);
    return () => { window.removeEventListener("resize", atualizarAltura); observer.disconnect(); };
  }, [isLoading]);

  // Auto-open highlighted demanda
  useEffect(() => {
    const alvoId = highlightId || demandaParamId;
    if (alvoId && demandas.length > 0) {
      const demandaToHighlight = demandas.find(d => d.id === alvoId);
      if (demandaToHighlight) {
        setSelectedDemanda(demandaToHighlight);
        setDetailDialogOpen(true);
        if (highlightId) {
          setTimeout(() => {
            setHighlightedId(null);
            setSearchParams((prev) => {
              const next = new URLSearchParams(prev);
              next.delete("highlight");
              next.set("demanda", highlightId);
              return next;
            }, { replace: true });
          }, 3000);
        }
      }
    }
  }, [highlightId, demandaParamId, demandas, setSearchParams]);

  // Filter demandas for current user
  const minhasDemandas = demandas.filter(d => d.operador_id === user?.id);
  const remetentes = useRemetentesDemandas(useMemo(() => minhasDemandas.map((d) => d.criado_por), [minhasDemandas]));
  const avatarUrls = useAvatarUrls(useMemo(() => Object.values(remetentes).map((r) => r.avatar_url), [remetentes]));
  const resolverRemetente = (criadoPor: string) => {
    const r = remetentes[criadoPor];
    if (!r) return undefined;
    const chave = r.avatar_url ? (extrairCaminhoAvatar(r.avatar_url) ?? r.avatar_url) : null;
    return { nome: r.nome, avatarUrl: chave ? avatarUrls[chave] : undefined };
  };

  const demandasHoje = minhasDemandas.filter(d => 
    d.prazo_execucao && isToday(new Date(d.prazo_execucao)) && d.status !== "Concluída" && d.status !== "Cancelada"
  );
  
  const demandasAmanha = minhasDemandas.filter(d => 
    d.prazo_execucao && isTomorrow(new Date(d.prazo_execucao)) && d.status !== "Concluída" && d.status !== "Cancelada"
  );
  
  const demandasAtrasadas = minhasDemandas.filter(d => 
    d.prazo_execucao && isPast(new Date(d.prazo_execucao)) && !isToday(new Date(d.prazo_execucao)) && d.status !== "Concluída" && d.status !== "Cancelada"
  );
  
  const demandasPendentes = minhasDemandas.filter(d => d.status === "Pendente" || d.status === "Em Andamento");
  const demandasConcluidas = minhasDemandas.filter(d => d.status === "Concluída");
  const demandasCanceladas = minhasDemandas.filter(d => d.status === "Cancelada");

  const handleStatusChange = (demandaId: string, newStatus: string, numosSelecionados?: number[]) => {
    setPendingStatusChange({ id: demandaId, status: newStatus, numosSelecionados });
    setConfirmOpen(true);
  };

  const handleConfirmStatusChange = () => {
    if (!pendingStatusChange) return;
    const { id, status, numosSelecionados } = pendingStatusChange;
    
    if (status === "Concluída") {
      const demanda = demandas.find(d => d.id === id);
      if (demanda) {
        concluirDemanda({ demanda, numosSelecionados });
      }
      limparSelecaoRetornoDemanda(id);
    } else {
      updateDemanda({ id, status });
      if (status === "Cancelada") limparSelecaoRetornoDemanda(id);
    }
    
    setConfirmOpen(false);
    setPendingStatusChange(null);
  };

  const handleOpenDetail = (demanda: Demanda) => {
    limparSelecaoRetornoDemanda(demanda.id);
    setSelectedDemanda(demanda);
    setDetailDialogOpen(true);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("demanda", demanda.id);
      next.delete("aba");
      return next;
    }, { replace: true });
  };

  const handleDetailOpenChange = (open: boolean) => {
    setDetailDialogOpen(open);
    if (!open) {
      if (selectedDemanda) limparSelecaoRetornoDemanda(selectedDemanda.id);
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete("demanda");
        next.delete("aba");
        return next;
      }, { replace: true });
    }
  };

  const handleAbaChange = (aba: "detalhes" | "oss") => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (selectedDemanda) next.set("demanda", selectedDemanda.id);
      if (aba === "oss") next.set("aba", "oss");
      else next.delete("aba");
      return next;
    }, { replace: true });
  };

  const tiposDisponiveis = Array.from(new Set(minhasDemandas.map(d => d.tipo_demanda).filter(Boolean))).sort();
  const demandasQuadro = minhasDemandas.filter(d => {
    if (filtroRapido === "hoje" && !demandasHoje.includes(d)) return false;
    if (filtroRapido === "atrasadas" && !demandasAtrasadas.includes(d)) return false;
    if (filtroTipo && d.tipo_demanda !== filtroTipo) return false;
    return colunaDoStatus(d.status) !== null;
  });

  const handleDrop = (destino: DestinoQuadro) => {
    setColunaAlvo(null);
    const demanda = demandas.find(d => d.id === arrastandoId);
    setArrastandoId(null);
    if (!demanda) return;
    const novo = novoStatusAoSoltar(demanda.status, destino);
    if (novo) handleStatusChange(demanda.id, novo);
  };

  const TOM_PRAZO: Record<TomPrazo, string> = {
    atrasada: "bg-destructive/10 text-destructive",
    hoje: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
    breve: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
    ok: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    concluida: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  };

  const DemandaCard = ({ demanda }: { demanda: Demanda }) => {
    const prazo = rotuloPrazo(demanda.prazo_execucao, demanda.status);
    const isHighlighted = highlightedId === demanda.id;
    const arrastando = arrastandoId === demanda.id;
    const remetente = resolverRemetente(demanda.criado_por);
    const prioridade = demanda.prioridade ?? "Normal";
    const estiloPrioridade = PRIORIDADE_ESTILO[prioridade] ?? PRIORIDADE_ESTILO.Normal;
    const IconePrioridade = estiloPrioridade.Icone;
    const obrasResumo = obrasVinculadasDemanda(demanda);
    const ossResumo = ossVinculadasDemanda(demanda);
    const resumoAlvos = [
      obrasResumo.length === 1 ? `Obra ${obrasResumo[0]}` : obrasResumo.length > 1 ? `${obrasResumo.length} obras` : "",
      ossResumo.length === 1 ? `OS ${ossResumo[0]}` : ossResumo.length > 1 ? `${ossResumo.length} OSs` : demanda.num_os ? `OS ${demanda.num_os}` : "",
    ].filter(Boolean).join(" · ");

    return (
      <div
        draggable={demanda.status !== "Cancelada"}
        onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; setArrastandoId(demanda.id); }}
        onDragEnd={() => { setArrastandoId(null); setColunaAlvo(null); }}
        onClick={() => handleOpenDetail(demanda)}
        className={cn(
          "group flex min-h-[188px] cursor-grab flex-col active:cursor-grabbing rounded-xl border bg-card p-4 text-card-foreground shadow-sm transition-all hover:shadow-md",
          prazo?.tom === "atrasada" && "border-destructive/40",
          estiloPrioridade.borda,
          arrastando && "opacity-40 rotate-1",
          isHighlighted && "ring-2 ring-primary ring-offset-2 animate-pulse"
        )}
      >
        <div className="flex flex-1 items-start gap-2">
          <GripVertical className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/50 group-hover:text-muted-foreground" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">{demanda.tipo_demanda}</span>
                {demanda.tipo_carta && (
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">{demanda.tipo_carta}</span>
                )}
              </div>
              <span
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-xs font-bold tracking-wide",
                  estiloPrioridade.selo,
                )}
                title={`Prioridade: ${prioridade}`}
              >
                <IconePrioridade className="h-3.5 w-3.5" />
                {prioridade}
              </span>
            </div>
            <p className="text-[15px] font-semibold leading-snug">{demanda.titulo}</p>
            {resumoAlvos && (
              <p className="truncate text-xs font-medium text-muted-foreground">{resumoAlvos}</p>
            )}
            {demanda.descricao?.trim() ? (
              <p className="line-clamp-2 text-xs text-muted-foreground">{demanda.descricao}</p>
            ) : (
              <p className="text-xs italic text-muted-foreground/70">Sem descrição</p>
            )}
            <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/60 pt-3">
              <div className="flex min-w-0 items-center gap-2">
                {remetente && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Avatar className="h-10 w-10 shrink-0 border border-border">
                        <AvatarImage src={remetente.avatarUrl} alt={remetente.nome} className="object-cover" />
                        <AvatarFallback className="bg-secondary text-xs font-semibold text-secondary-foreground">
                          {iniciais(remetente.nome)}
                        </AvatarFallback>
                      </Avatar>
                    </TooltipTrigger>
                    <TooltipContent>Enviada por {remetente.nome}</TooltipContent>
                  </Tooltip>
                )}
                <div className="min-w-0">
                  {remetente && <p className="truncate text-xs font-medium leading-tight">{remetente.nome}</p>}
                  <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    {format(new Date(demanda.created_at), "dd/MM/yyyy", { locale: ptBR })}
                  </span>
                </div>
              </div>
              {prazo ? (
                <span className={cn("flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium", TOM_PRAZO[prazo.tom])}>
                  <Calendar className="h-3 w-3" />
                  {prazo.texto}
                </span>
              ) : (
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                  <Calendar className="h-3 w-3" />
                  Sem prazo
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const kpis = [
    { titulo: "Demandas ativas", valor: demandasPendentes.length, cor: "" },
    { titulo: "Vencendo hoje", valor: demandasHoje.length, cor: "text-amber-600 dark:text-amber-400" },
    { titulo: "Atrasadas", valor: demandasAtrasadas.length, cor: "text-destructive" },
    { titulo: "Concluídas", valor: demandasConcluidas.length, cor: "text-emerald-600 dark:text-emerald-400" },
  ];

  const Chip = ({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: React.ReactNode }) => (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-full px-3 py-1 text-xs font-medium transition-colors",
        ativo ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/70"
      )}
    >
      {children}
    </button>
  );

  return (
    <>
      <div ref={areaRef} className="space-y-5">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {kpis.map((k) => (
            <div key={k.titulo} data-demand-summary className="rounded-2xl border bg-card p-4 shadow-sm">
              <p className="text-xs text-muted-foreground">{k.titulo}</p>
              <p className={cn("text-2xl font-bold", k.cor)}>{k.valor}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Chip ativo={filtroRapido === "todas"} onClick={() => setFiltroRapido("todas")}>Todas</Chip>
          <Chip ativo={filtroRapido === "hoje"} onClick={() => setFiltroRapido("hoje")}>Vencendo hoje {demandasHoje.length}</Chip>
          <Chip ativo={filtroRapido === "atrasadas"} onClick={() => setFiltroRapido("atrasadas")}>Atrasadas {demandasAtrasadas.length}</Chip>
          {tiposDisponiveis.length > 0 && <span className="mx-1 h-5 w-px bg-border" />}
          {tiposDisponiveis.map((t) => (
            <Chip key={t} ativo={filtroTipo === t} onClick={() => setFiltroTipo(filtroTipo === t ? null : t)}>{t}</Chip>
          ))}
          <Button
            type="button"
            variant="outline"
            aria-label={`Canceladas (${demandasCanceladas.length})`}
            onClick={() => setCanceladasOpen(true)}
            onDragOver={(e) => { e.preventDefault(); setColunaAlvo("Cancelada"); }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setColunaAlvo(null); }}
            onDrop={(e) => { e.preventDefault(); handleDrop("Cancelada"); }}
            className={cn("ml-auto h-12 min-w-[220px] gap-3 rounded-xl border-destructive bg-destructive px-6 text-destructive-foreground shadow-sm hover:border-destructive hover:bg-destructive/90 hover:text-destructive-foreground", colunaAlvo === "Cancelada" && arrastandoId && "ring-4 ring-destructive/30")}
          >
            <Trash2 className="h-5 w-5" />
            {colunaAlvo === "Cancelada" && arrastandoId ? "Solte para cancelar" : "Canceladas"}
            <span className="rounded-full bg-destructive-foreground/15 px-2.5 py-0.5 text-sm font-semibold">{demandasCanceladas.length}</span>
          </Button>
        </div>

        {minhasDemandas.length === 0 ? (
          <div className="rounded-2xl border bg-card py-10 text-center text-muted-foreground">
            <CheckCircle className="mx-auto mb-4 h-12 w-12 text-emerald-500" />
            <p>Você não tem demandas atribuídas no momento.</p>
          </div>
        ) : (
          <TooltipProvider delayDuration={150}>
          <div ref={quadroRef} className="grid grid-cols-[repeat(3,minmax(240px,1fr))] gap-4 overflow-x-auto" style={{ height: alturaQuadro }}>
            {COLUNAS_QUADRO.map((coluna) => {
              const itens = demandasQuadro.filter(d => colunaDoStatus(d.status) === coluna);
              const alvo = colunaAlvo === coluna && arrastandoId !== null;
              return (
                <section
                  key={coluna}
                  aria-label={coluna}
                  onDragOver={(e) => { e.preventDefault(); if (colunaAlvo !== coluna) setColunaAlvo(coluna); }}
                  onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setColunaAlvo(null); }}
                  onDrop={(e) => { e.preventDefault(); handleDrop(coluna); }}
                  className={cn(
                    "flex h-full min-h-0 min-w-[240px] flex-col gap-3 overflow-hidden rounded-2xl bg-muted/60 p-3 transition-colors",
                    alvo && "bg-primary/5 ring-2 ring-dashed ring-primary/40"
                  )}
                >
                  <header className="flex shrink-0 items-center justify-between px-1">
                    <h2 className="text-sm font-semibold">{coluna}</h2>
                    <span className="rounded-full bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground">{itens.length}</span>
                  </header>
                  <div role="region" aria-label={`Demandas ${coluna}`} tabIndex={0} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain pr-2 [scrollbar-gutter:stable] [&>div]:shrink-0">
                  {itens.map((d) => <DemandaCard key={d.id} demanda={d} />)}
                  {itens.length === 0 && (
                    <div className="flex flex-1 items-center justify-center rounded-xl border-2 border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                      Arraste uma demanda para cá
                    </div>
                  )}
                  </div>
                </section>
              );
            })}
          </div>
          </TooltipProvider>
        )}
      </div>

      <Dialog open={canceladasOpen} onOpenChange={setCanceladasOpen}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Trash2 className="h-5 w-5" />Demandas canceladas ({demandasCanceladas.length})</DialogTitle>
            <DialogDescription>As demandas canceladas continuam disponíveis. Clique em um card para consultar os detalhes ou alterar o status.</DialogDescription>
          </DialogHeader>
          <TooltipProvider delayDuration={150}>
            <div className="space-y-3">
              {demandasCanceladas.map(d => <DemandaCard key={d.id} demanda={d} />)}
              {demandasCanceladas.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nenhuma demanda cancelada.</p>}
            </div>
          </TooltipProvider>
        </DialogContent>
      </Dialog>

      {/* Detail Dialog */}
      <DemandaDetailDialog
        open={detailDialogOpen}
        onOpenChange={handleDetailOpenChange}
        demanda={demandas.find(d => d.id === selectedDemanda?.id) ?? selectedDemanda}
        onStatusChange={handleStatusChange}
        skipConfirmation
        remetente={selectedDemanda ? resolverRemetente(selectedDemanda.criado_por) : undefined}
        abaInicial={abaParam}
        onAbaChange={handleAbaChange}
      />

      {/* Confirmation Dialog */}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pendingStatusChange?.status === "Cancelada" ? "Cancelar demanda?" : "Confirmar Alteração de Status"}</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingStatusChange && (() => {
                const demanda = demandas.find(d => d.id === pendingStatusChange.id);
                const totalOs = demanda ? ossSelecionaveisDemanda(demanda).length : 0;
                const qtdSel = pendingStatusChange.numosSelecionados?.length;
                if (demanda && pendingStatusChange.status === "Cancelada") return <>Deseja cancelar a demanda <strong>"{demanda.titulo}"</strong>? Ela ficará disponível em Canceladas e não será excluída.</>;
                return demanda
                  ? (
                    <>
                      Você está alterando o status da demanda <strong>"{demanda.titulo}"</strong> de <strong>{demanda.status ?? "Pendente"}</strong> para <strong>{pendingStatusChange.status}</strong>.
                      {pendingStatusChange.status === "Concluída" && qtdSel !== undefined && totalOs > 0 && (
                        <> Serão atualizadas <strong>{qtdSel} de {totalOs}</strong> OS(s) selecionada(s).</>
                      )}
                      {" "}As informações da demanda serão atualizadas.
                    </>
                  )
                  : "As informações da demanda serão atualizadas.";
              })()}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setPendingStatusChange(null)}>{pendingStatusChange?.status === "Cancelada" ? "Manter demanda" : "Cancelar"}</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmStatusChange}>{pendingStatusChange?.status === "Cancelada" ? "Confirmar cancelamento" : "Confirmar"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
