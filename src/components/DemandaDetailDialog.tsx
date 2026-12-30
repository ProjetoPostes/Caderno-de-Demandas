import { useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CopyableInput } from "@/components/CopyableInput";
import { DemandaOsTab } from "@/components/DemandaOsTab";
import { Demanda } from "@/types/database";
import {
  exigeSelecaoOs,
  lerSelecaoRetornoDemanda,
  limparSelecaoRetornoDemanda,
  obrasVinculadasDemanda,
  ossVinculadasDemanda,
  salvarSelecaoRetornoDemanda,
} from "@/lib/demandaObras";
import { format, isPast, isToday } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Calendar, Clock, User, AlertTriangle, Trash2 } from "lucide-react";

const iniciais = (n: string) =>
  n.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";

interface DemandaDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  demanda: Demanda | null;
  onStatusChange: (demandaId: string, newStatus: string, numosSelecionados?: number[]) => void;
  /** If true, the parent handles confirmation — skip internal AlertDialog */
  skipConfirmation?: boolean;
  remetente?: { nome: string; avatarUrl?: string };
  abaInicial?: "detalhes" | "oss";
  onAbaChange?: (aba: "detalhes" | "oss") => void;
}

const PRIORIDADE_COLORS: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  "Baixa": "outline",
  "Normal": "secondary",
  "Alta": "default",
  "Urgente": "destructive",
};

const STATUS_COLORS: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  "Pendente": "outline",
  "Em Andamento": "secondary",
  "Concluída": "default",
  "Cancelada": "destructive",
};

export function DemandaDetailDialog({ open, onOpenChange, demanda, onStatusChange, skipConfirmation = false, remetente, abaInicial = "detalhes", onAbaChange }: DemandaDetailDialogProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<string | null>(null);
  const [abaAtiva, setAbaAtiva] = useState<"detalhes" | "oss">(abaInicial);

  const ossDaDemanda = useMemo(() => (demanda ? ossVinculadasDemanda(demanda) : []), [demanda]);
  const obrasDaDemanda = useMemo(() => (demanda ? obrasVinculadasDemanda(demanda) : []), [demanda]);
  const exigirSelecao = useMemo(() => (demanda ? exigeSelecaoOs(demanda) : false), [demanda]);
  const mostrarAbaItens = ossDaDemanda.length > 0 || obrasDaDemanda.length > 0;
  const [ossSelecionadas, setOssSelecionadas] = useState<number[]>([]);
  const demandaAbertaIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open || !demanda) {
      demandaAbertaIdRef.current = null;
      return;
    }
    if (demandaAbertaIdRef.current !== demanda.id) {
      demandaAbertaIdRef.current = demanda.id;
      setAbaAtiva(mostrarAbaItens ? abaInicial : "detalhes");
      const selecaoSalva = exigirSelecao ? lerSelecaoRetornoDemanda(demanda.id, ossDaDemanda) : null;
      setOssSelecionadas(selecaoSalva ?? ossDaDemanda);
    }
  }, [open, demanda?.id, ossDaDemanda, abaInicial, mostrarAbaItens, exigirSelecao]);

  if (!demanda) return null;

  const prazoDate = demanda.prazo_execucao ? new Date(demanda.prazo_execucao) : null;
  const isAtrasada = prazoDate && isPast(prazoDate) && !isToday(prazoDate) && demanda.status !== "Concluída" && demanda.status !== "Cancelada";
  const concluirBloqueado = exigirSelecao && demanda.status !== "Concluída" && ossSelecionadas.length === 0;

  const obrasTexto = (() => {
    const partes: string[] = [];
    if (obrasDaDemanda.length > 0) partes.push(obrasDaDemanda.length === 1 ? `Obra ${obrasDaDemanda[0]}` : `${obrasDaDemanda.length} obras (${obrasDaDemanda.slice(0, 2).join(", ")}${obrasDaDemanda.length > 2 ? "..." : ""})`);
    if (ossDaDemanda.length > 0) partes.push(ossDaDemanda.length === 1 ? `OS ${ossDaDemanda[0]}` : `${ossDaDemanda.length} OSs`);
    else if (demanda.num_os) partes.push(`OS ${demanda.num_os}`);
    return partes.join(" · ") || "Não informado";
  })();

  const tituloAbaItens = (() => {
    if (exigirSelecao) return `OSs (${ossSelecionadas.length}/${ossDaDemanda.length})`;
    if (ossDaDemanda.length > 0 && obrasDaDemanda.length > 0) return `OSs e Obras (${ossDaDemanda.length + obrasDaDemanda.length})`;
    if (obrasDaDemanda.length > 0) return `Obras (${obrasDaDemanda.length})`;
    return `OSs (${ossDaDemanda.length})`;
  })();

  const trocarAba = (novaAba: "detalhes" | "oss") => {
    setAbaAtiva(novaAba);
    onAbaChange?.(novaAba);
  };

  const handleStatusSelect = (value: string) => {
    if (value === "Concluída" && concluirBloqueado) {
      trocarAba("oss");
      return;
    }
    const selecionadasParaEnviar = exigirSelecao && value === "Concluída" ? ossSelecionadas : undefined;
    if (skipConfirmation) {
      onStatusChange(demanda.id, value, selecionadasParaEnviar);
    } else {
      setPendingStatus(value);
      setConfirmOpen(true);
    }
  };

  const handleConfirmStatus = () => {
    if (pendingStatus) {
      const selecionadasParaEnviar = exigirSelecao && pendingStatus === "Concluída" ? ossSelecionadas : undefined;
      if (pendingStatus === "Concluída" || pendingStatus === "Cancelada") {
        limparSelecaoRetornoDemanda(demanda.id);
      }
      onStatusChange(demanda.id, pendingStatus, selecionadasParaEnviar);
    }
    setConfirmOpen(false);
    setPendingStatus(null);
  };

  const handleDialogOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) limparSelecaoRetornoDemanda(demanda.id);
    onOpenChange(nextOpen);
  };

  const detalhesConteudo = (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label className="text-muted-foreground">Obra / OS</Label>
          <CopyableInput value={obrasTexto} />
        </div>
        <div className="space-y-2">
          <Label className="text-muted-foreground">Prazo de Execução</Label>
          <div className={`flex items-center gap-2 p-2 rounded border ${isAtrasada ? "border-destructive bg-destructive/10" : "border-input bg-muted"}`}>
            <Calendar className={`h-4 w-4 ${isAtrasada ? "text-destructive" : "text-muted-foreground"}`} />
            <span className={isAtrasada ? "text-destructive font-medium" : ""}>
              {prazoDate ? format(prazoDate, "dd/MM/yyyy", { locale: ptBR }) : "Sem prazo"}
            </span>
            {isAtrasada && <span className="text-xs text-destructive">(Atrasada)</span>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label className="text-muted-foreground">Tipo de Demanda</Label>
          <CopyableInput value={demanda.tipo_demanda ?? "Análise"} />
        </div>
        {demanda.tipo_demanda === "Envio de carta" && demanda.tipo_carta && (
          <div className="space-y-2">
            <Label className="text-muted-foreground">Tipo de Carta</Label>
            <CopyableInput value={demanda.tipo_carta} />
          </div>
        )}
      </div>

      <div className="space-y-2">
        <Label className="text-muted-foreground">Descrição</Label>
        <CopyableInput value={demanda.descricao?.trim() ? demanda.descricao : "Sem descrição"} multiline rows={4} />
      </div>

      <div className="grid grid-cols-1 gap-3 border-t pt-4 sm:grid-cols-2">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Clock className="h-4 w-4" />
          <span>Criada em: {format(new Date(demanda.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}</span>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <User className="h-4 w-4" />
          <span>Atualizada em: {format(new Date(demanda.updated_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <Dialog open={open} onOpenChange={handleDialogOpenChange}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3 text-xl">
              {isAtrasada && <AlertTriangle className="h-5 w-5 text-destructive" />}
              {demanda.titulo}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-5 pt-2">
            {/* Status e Prioridade */}
            <div className="flex flex-wrap gap-4 items-center">
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Status:</span>
                <Badge variant={STATUS_COLORS[demanda.status ?? "Pendente"]}>
                  {demanda.status}
                </Badge>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Prioridade:</span>
                <Badge variant={PRIORIDADE_COLORS[demanda.prioridade ?? "Normal"]}>
                  {demanda.prioridade}
                </Badge>
              </div>
            </div>

            {remetente && (
              <div className="flex items-center gap-3 rounded-lg border bg-muted/40 px-3 py-2">
                <Avatar className="h-9 w-9 border border-border">
                  <AvatarImage src={remetente.avatarUrl} alt={remetente.nome} className="object-cover" />
                  <AvatarFallback className="bg-secondary text-xs font-semibold text-secondary-foreground">
                    {iniciais(remetente.nome)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Enviada por</p>
                  <p className="truncate text-sm font-medium">{remetente.nome}</p>
                </div>
              </div>
            )}

            {mostrarAbaItens ? (
              <Tabs value={abaAtiva} onValueChange={(v) => trocarAba(v as "detalhes" | "oss")}>
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="detalhes">Detalhes</TabsTrigger>
                  <TabsTrigger value="oss">{tituloAbaItens}</TabsTrigger>
                </TabsList>
                <TabsContent value="detalhes" className="mt-4">
                  {detalhesConteudo}
                </TabsContent>
                <TabsContent value="oss" className="mt-4">
                  <DemandaOsTab
                    numos={ossDaDemanda}
                    numObras={obrasDaDemanda}
                    permitirSelecao={exigirSelecao}
                    selecionadas={ossSelecionadas}
                    onChange={setOssSelecionadas}
                    somenteLeitura={demanda.status === "Concluída"}
                    onAntesDeNavegar={() => {
                      if (exigirSelecao) salvarSelecaoRetornoDemanda(demanda.id, ossSelecionadas);
                    }}
                  />
                </TabsContent>
              </Tabs>
            ) : (
              detalhesConteudo
            )}

            {/* Ações */}
            <div className="space-y-2 border-t pt-4">
              {concluirBloqueado && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  <span>Marque ao menos uma OS na aba OSs para concluir esta demanda.</span>
                  {abaAtiva !== "oss" && (
                    <Button type="button" variant="link" size="sm" className="h-auto p-0 text-xs text-destructive underline" onClick={() => trocarAba("oss")}>
                      Ir para OSs
                    </Button>
                  )}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <span className="text-sm font-medium">Alterar Status:</span>
                  <Select value={demanda.status ?? "Pendente"} onValueChange={handleStatusSelect}>
                    <SelectTrigger className="w-[180px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Pendente">Pendente</SelectItem>
                      <SelectItem value="Em Andamento">Em Andamento</SelectItem>
                      <SelectItem value="Concluída" disabled={concluirBloqueado}>Concluída</SelectItem>
                      <SelectItem value="Cancelada">Cancelada</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {demanda.status !== "Cancelada" && (
                  <Button type="button" variant="outline" className="text-destructive hover:text-destructive" onClick={() => handleStatusSelect("Cancelada")}>
                    <Trash2 className="mr-2 h-4 w-4" />
                    Cancelar demanda
                  </Button>
                )}
                <Button variant="outline" onClick={() => handleDialogOpenChange(false)}>
                  Fechar
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog */}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pendingStatus === "Cancelada" ? "Cancelar demanda?" : "Confirmar Alteração de Status"}</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingStatus === "Cancelada" ? (
                <>Deseja cancelar a demanda <strong>"{demanda.titulo}"</strong>? Ela ficará disponível em Canceladas e não será excluída.</>
              ) : (
                <>Você está alterando o status da demanda <strong>"{demanda.titulo}"</strong> de <strong>{demanda.status ?? "Pendente"}</strong> para <strong>{pendingStatus}</strong>. As informações da demanda serão atualizadas.</>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setPendingStatus(null)}>{pendingStatus === "Cancelada" ? "Manter demanda" : "Cancelar"}</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmStatus}>{pendingStatus === "Cancelada" ? "Confirmar cancelamento" : "Confirmar"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
