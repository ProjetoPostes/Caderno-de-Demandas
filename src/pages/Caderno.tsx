import { useState, useMemo, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { buscarPaginaCaderno, useCadernoFiltrado } from "@/hooks/useCadernoFiltrado";
import type { FiltrosCaderno } from "@/lib/cadernoFiltro";
import { useNavigate } from "react-router-dom";
import { useCaderno } from "@/hooks/useCaderno";
import { useUserRole } from "@/hooks/useUserRole";
import { Caderno as CadernoType } from "@/types/database";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Pencil, Search, X, ChevronLeft, ChevronRight, Download, Loader2, Eye, Send, ClipboardCheck } from "lucide-react";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Checkbox } from "@/components/ui/checkbox";
import { exportToExcel } from "@/lib/excelUtils";
import { carregarAnalisesCaderno } from "@/hooks/cadernoExportacao";
import { colunasAnaliseCaderno } from "@/lib/cadernoExportacao";
import { toast } from "sonner";
import { DemandaDetailDialog } from "@/components/DemandaDetailDialog";
import { MultiSelectFilter } from "@/components/tables/MultiSelectFilter";
import { OsSelectionDialog } from "@/components/OsSelectionDialog";
import { EnviarOsObrasDialog } from "@/components/EnviarOsObrasDialog";
import { BulkEditCadernoDialog } from "@/components/BulkEditCadernoDialog";
import { maskCpf } from "@/lib/cpfMask";
import { rotaObra } from "@/lib/rotas";
import { useObrasIdsPorNumero } from "@/hooks/useTabelasOperacionais";
import { Caderno as CadernoDBType } from "@/types/database";
import { CopyableInput } from "@/components/CopyableInput";

const formSchema = z.object({
  id_os: z.string().uuid("ID da OS inválido"),
  numos: z.number(),
  numobra: z.string().nullish(),
  status: z.string().nullish(),
  nomelcd: z.string().nullish(),
  regional: z.string().nullish(),
  controle_os: z.string().nullish(),
  origem: z.string().nullish(),
  prazo: z.string().nullish(),
  nomecli: z.string().nullish(),
  numcpf: z.string().nullish(),
  dth_nascimento: z.string().nullish(),
  email: z.string().nullish(),
  numtel: z.string().nullish(),
  numtel2: z.string().nullish(),
  complemento: z.string().nullish(),
  dsclgr_os: z.string().nullish(),
  datasol: z.string().nullish(),
  datacontab: z.string().nullish(),
  data_766: z.string().nullish(),
  dataprev: z.string().nullish(),
  datatertrab: z.string().nullish(),
  dth_envio_dineng: z.string().nullish(),
  dth_retorno_dineng: z.string().nullish(),
  dth_impedimento: z.string().nullish(),
  motivo_improcedencia: z.string().nullish(),
  pendencia_obra: z.string().nullish(),
  criterio: z.string().nullish(),
  tipo_carta_enviada: z.string().nullish(),
  base_5311: z.string().nullish(),
  tranche: z.string().nullish(),
  responsavel: z.string().nullish(),
  prioridade: z.string().nullish(),
  observacao: z.string().nullish(),
  empreiteira: z.string().nullish(),
  data_recebimento: z.string().nullish(),
  bloco_cliente: z.string().nullish(),
  data_carta: z.string().nullish(),
});

type FormData = z.infer<typeof formSchema>;

const ITEMS_PER_PAGE = 150;

const PENDENCIAS = [
  { value: "municipio", label: "Município" },
  { value: "cpf", label: "CPF" },
  { value: "enquadramento", label: "Enquadramento" },
  { value: "coordenadas", label: "Coordenadas" },
  { value: "comunidade", label: "Comunidade" },
  { value: "consumidor", label: "Consumidor" },
  { value: "casa", label: "Casa" },
];

function lerFiltroMulti(chave: string): string[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(chave) ?? "[]");
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}

export default function Caderno() {
  const { updateCaderno, bulkUpdateCaderno, isBulkUpdating } = useCaderno(undefined, false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { canEdit, isAdmin, isOperadorChefe } = useUserRole();
  const canEditPrioridade = isAdmin || isOperadorChefe;
  const [search, setSearch] = useState(() => sessionStorage.getItem("caderno:search") ?? "");
  const [filterStatus, setFilterStatus] = useState<string[]>(() => lerFiltroMulti("caderno:filterStatus"));
  const [filterRegional, setFilterRegional] = useState<string[]>(() => lerFiltroMulti("caderno:filterRegional"));
  const [filterControleOs, setFilterControleOs] = useState<string[]>(() => lerFiltroMulti("caderno:filterControleOs"));
  const [filterLocalidade, setFilterLocalidade] = useState<string[]>(() => lerFiltroMulti("caderno:filterLocalidade"));
  const [filterTranche, setFilterTranche] = useState<string[]>(() => lerFiltroMulti("caderno:filterTranche"));
  const [filterTipoCarta, setFilterTipoCarta] = useState<string[]>(() => lerFiltroMulti("caderno:filterTipoCarta"));
  const [filterObra, setFilterObra] = useState<string>(() => sessionStorage.getItem("caderno:filterObra") ?? "");
  const [filterPendencia, setFilterPendencia] = useState<string[]>(() => lerFiltroMulti("caderno:filterPendencia"));

  useEffect(() => {
    sessionStorage.setItem("caderno:search", search);
    sessionStorage.setItem("caderno:filterStatus", JSON.stringify(filterStatus));
    sessionStorage.setItem("caderno:filterRegional", JSON.stringify(filterRegional));
    sessionStorage.setItem("caderno:filterControleOs", JSON.stringify(filterControleOs));
    sessionStorage.setItem("caderno:filterLocalidade", JSON.stringify(filterLocalidade));
    sessionStorage.setItem("caderno:filterTranche", JSON.stringify(filterTranche));
    sessionStorage.setItem("caderno:filterTipoCarta", JSON.stringify(filterTipoCarta));
    sessionStorage.setItem("caderno:filterPendencia", JSON.stringify(filterPendencia));
    sessionStorage.setItem("caderno:filterObra", filterObra);
  }, [filterObra, search, filterStatus, filterRegional, filterLocalidade, filterControleOs, filterTranche, filterTipoCarta, filterPendencia]);
  const [currentPage, setCurrentPage] = useState(1);
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<CadernoType | null>(null);
  const [selectedItems, setSelectedItems] = useState<CadernoType[]>([]);
  const [enviarDialogOpen, setEnviarDialogOpen] = useState(false);
  const [bulkEditDialogOpen, setBulkEditDialogOpen] = useState(false);

  const handleBulkUpdate = async (updates: Partial<CadernoDBType>) => {
    const ids = selectedItems.map((item) => item.id);
    return await bulkUpdateCaderno({ ids, updates });
  };

  const staticCriterios = [
    "2- CadUnico",
    "PRONAF",
    "Nao possui criterio",
    "ATER",
    "Analisar",
    "6- Assentamentos rurais",
    "Crédito Fundiario",
    "Quilombola",
    "Indigena",
  ];

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
  });

  const filtros = useMemo<FiltrosCaderno>(() => ({
    search, numObra: filterObra, status: filterStatus, regional: filterRegional, localidade: filterLocalidade, controleOs: filterControleOs,
    tranche: filterTranche, tipoCarta: filterTipoCarta, pendencias: filterPendencia,
  }), [search, filterObra, filterStatus, filterRegional, filterLocalidade, filterControleOs, filterTranche, filterTipoCarta, filterPendencia]);
  const pagina = useCadernoFiltrado(queryClient, filtros, currentPage, ITEMS_PER_PAGE);
  const isLoading = pagina.isLoading;
  const paginatedData = pagina.data?.rows ?? [];
  const totalFiltrado = pagina.data?.total ?? 0;
  const opcoes = pagina.data?.opcoes;
  const totalPages = Math.ceil(totalFiltrado / ITEMS_PER_PAGE);

  const numobrasPagina = useMemo(() => paginatedData.map((item) => item.numobra), [paginatedData]);
  const { data: obrasIds } = useObrasIdsPorNumero(numobrasPagina);

  const clearFilters = () => {
    setSearch("");
    setFilterStatus([]);
    setFilterRegional([]);
    setFilterLocalidade([]);
    setFilterControleOs([]);
    setFilterTranche([]);
    setFilterTipoCarta([]);
    setFilterPendencia([]);
    setFilterObra("");
    setCurrentPage(1);
  };

  const handleEdit = (item: CadernoType) => {
    setSelectedItem(item);
    form.reset({
      id_os: item.id,
      numos: item.numos,
      numobra: item.numobra,
      status: item.status,
      nomelcd: item.nomelcd,
      regional: item.regional,
      controle_os: item.controle_os,
      origem: item.origem,
      prazo: item.prazo,
      nomecli: item.nomecli,
      numcpf: item.numcpf,
      dth_nascimento: item.dth_nascimento,
      email: item.email,
      numtel: item.numtel,
      numtel2: item.numtel2,
      complemento: item.complemento,
      dsclgr_os: item.dsclgr_os,
      datasol: item.datasol,
      datacontab: item.datacontab,
      data_766: item.data_766,
      dataprev: item.dataprev,
      datatertrab: item.datatertrab,
      dth_envio_dineng: item.dth_envio_dineng,
      dth_retorno_dineng: item.dth_retorno_dineng,
      dth_impedimento: item.dth_impedimento,
      motivo_improcedencia: item.motivo_improcedencia,
      pendencia_obra: item.pendencia_obra,
      criterio: item.criterio,
      tipo_carta_enviada: item.tipo_carta_enviada,
      base_5311: item.base_5311,
      tranche: item.tranche,
      responsavel: item.responsavel,
      prioridade: item.prioridade,
      observacao: item.observacao,
      empreiteira: item.empreiteira,
      data_recebimento: item.data_recebimento,
      bloco_cliente: item.bloco_cliente,
      data_carta: item.data_carta,
    });
    setEditDrawerOpen(true);
  };

  const onSubmit = async (formData: FormData) => {
    if (!selectedItem || !canEdit) return;
    // Only send editable fields
    const updateData: Record<string, unknown> = {
      motivo_improcedencia: formData.motivo_improcedencia,
      criterio: formData.criterio,
      tipo_carta_enviada: formData.tipo_carta_enviada,
      base_5311: formData.base_5311,
      tranche: formData.tranche,
      responsavel: formData.responsavel,
      observacao: formData.observacao,
      data_carta: formData.data_carta,
    };
    if (canEditPrioridade) {
      updateData.prioridade = formData.prioridade;
    }
    await updateCaderno.mutateAsync({ id: selectedItem.id, ...updateData });
    setEditDrawerOpen(false);
  };

  const handleExport = async () => {
    let todas;
    let analises: Awaited<ReturnType<typeof carregarAnalisesCaderno>>;
    try {
      todas = (await buscarPaginaCaderno(queryClient, filtros, 1, Math.max(totalFiltrado, 1))).rows;
      analises = await carregarAnalisesCaderno(todas.map((item) => item.id));
    } catch (err) {
      toast.error(`Erro ao exportar: ${err instanceof Error ? err.message : String(err)}`);
      return;
    }
    const exportData = todas.map((item) => ({
      NUMOS: item.numos,
      NUMOBRA: item.numobra,
      STATUS: item.status,
      REGIONAL: item.regional,
      NOMECLI: item.nomecli,
      NUMCPF: item.numcpf,
      EMAIL: item.email,
      NUMTEL: item.numtel,
      RESPONSAVEL: item.responsavel,
      TRANCHE: item.tranche,
      ...colunasAnaliseCaderno(analises.get(item.id)),
    }));
    exportToExcel(exportData, "Caderno", `caderno_${new Date().toISOString().split("T")[0]}.xlsx`)
      .then(() => toast.success("Dados exportados com sucesso!"))
      .catch((err) => toast.error(`Erro ao exportar: ${err.message}`));
  };

  const handleSelectItem = (item: CadernoType, checked: boolean) => {
    if (checked) {
      setSelectedItems((prev) => [...prev, item]);
    } else {
      setSelectedItems((prev) => prev.filter((i) => i.id !== item.id));
    }
  };

  const handleSelectAll = (checked: boolean | "indeterminate") => {
    if (checked === true) {
      setSelectedItems(paginatedData);
    } else {
      setSelectedItems([]);
    }
  };

  const clearSelection = () => {
    setSelectedItems([]);
  };

  const statuses = opcoes?.status ?? [];
  const regionais = opcoes?.regional ?? [];
  const controlesOs = opcoes?.controle_os ?? [];
  const localidades = opcoes?.localidade ?? [];
  const tranches = opcoes?.tranche ?? [];
  const tiposCartas = opcoes?.tipo_carta ?? [];
  const responsaveis = opcoes?.responsavel ?? [];
  const criteriosFromData = opcoes?.criterio ?? [];
  const criterios = [...new Set([...staticCriterios, ...criteriosFromData, ...(selectedItem?.criterio ? [selectedItem.criterio] : [])])];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Filtros</CardTitle>
        </CardHeader>
        <CardContent>
            {pagina.data?.controleOsDisponivel === false && <p className="mb-3 text-sm text-muted-foreground">O filtro Controle OS ficará disponível após executar a atualização SQL get_caderno_filtrado_filtros. Os demais filtros continuam disponíveis.</p>}
            {pagina.data?.localidadeDisponivel === false && <p className="mb-3 text-sm text-muted-foreground">O filtro Localidade ficará disponível após executar a atualização SQL get_caderno_filtrado_localidade. Os demais filtros continuam disponíveis.</p>}
            {pagina.isError && <p role="alert" className="mb-3 text-sm text-destructive">{pagina.error instanceof Error ? pagina.error.message : "Não foi possível consultar o Caderno."}</p>}
            <div className="flex flex-wrap gap-3">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Buscar por OS, Nome ou CPF..." value={search} onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }} className="pl-8" />
              </div>
              <Input className="w-[150px]" aria-label="Nº Obra" placeholder="Nº Obra" value={filterObra} onChange={e => { setFilterObra(e.target.value); setCurrentPage(1); }} />
              <MultiSelectFilter className="h-10 w-[150px] text-sm" label="Status" opcoes={statuses.map((v) => ({ value: String(v), label: String(v) }))} valor={filterStatus} onChange={(v) => { setFilterStatus(v); setCurrentPage(1); }} />
              <MultiSelectFilter className="h-10 w-[150px] text-sm" label="Regional" opcoes={regionais.map((v) => ({ value: String(v), label: String(v) }))} valor={filterRegional} onChange={(v) => { setFilterRegional(v); setCurrentPage(1); }} />
              <MultiSelectFilter className="h-10 w-[190px] text-sm" label="Localidade" opcoes={localidades.map((v) => ({ value: String(v), label: String(v) }))} valor={filterLocalidade} onChange={(v) => { setFilterLocalidade(v); setCurrentPage(1); }} />
              <MultiSelectFilter className="h-10 w-[190px] text-sm" label="Controle OS" opcoes={controlesOs.map((v) => ({ value: String(v), label: String(v) }))} valor={filterControleOs} onChange={(v) => { setFilterControleOs(v); setCurrentPage(1); }} />
              <MultiSelectFilter className="h-10 w-[150px] text-sm" label="Tranche" opcoes={tranches.map((v) => ({ value: String(v), label: String(v) }))} valor={filterTranche} onChange={(v) => { setFilterTranche(v); setCurrentPage(1); }} />
              <MultiSelectFilter className="h-10 w-[150px] text-sm" label="Tipo Carta" opcoes={tiposCartas.map((v) => ({ value: String(v), label: String(v) }))} valor={filterTipoCarta} onChange={(v) => { setFilterTipoCarta(v); setCurrentPage(1); }} />
              <MultiSelectFilter className="h-10 w-[190px] text-sm" label="Pendente de validação" opcoes={PENDENCIAS.map((p) => ({ value: p.value, label: `Pendente: ${p.label}` }))} valor={filterPendencia} onChange={(v) => { setFilterPendencia(v); setCurrentPage(1); }} />
              <Button variant="outline" size="icon" onClick={clearFilters}><X className="h-4 w-4" /></Button>
              <Button variant="outline" onClick={handleExport}><Download className="h-4 w-4 mr-2" />Exportar</Button>
              {selectedItems.length > 0 && (
                <>
                  {canEdit && (
                    <Button variant="secondary" onClick={() => setBulkEditDialogOpen(true)}>
                      <Pencil className="h-4 w-4 mr-2" />Editar ({selectedItems.length})
                    </Button>
                  )}
                  <Button onClick={() => setEnviarDialogOpen(true)}><Send className="h-4 w-4 mr-2" />Enviar ({selectedItems.length})</Button>
                </>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-0">
            <ScrollArea className="w-full">
              <div className="min-w-[2400px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[50px]">
                        <Checkbox checked={paginatedData.length > 0 && paginatedData.every((item) => selectedItems.some((s) => s.id === item.id))} onCheckedChange={handleSelectAll} />
                      </TableHead>
                      <TableHead className="w-[50px]">Ações</TableHead>
                      <TableHead>NUMOS</TableHead>
                      <TableHead>NUMOBRA</TableHead>
                      <TableHead>LCD</TableHead>
                      <TableHead>Controle OS</TableHead>
                      <TableHead>Origem</TableHead>
                      <TableHead>Nome Cliente</TableHead>
                      <TableHead>CPF</TableHead>
                      <TableHead>Complemento</TableHead>
                      <TableHead>Logradouro</TableHead>
                      <TableHead>Data Sol</TableHead>
                      <TableHead>Data Ter Trab</TableHead>
                      <TableHead>Motivo Improcedência</TableHead>
                      <TableHead>Critério</TableHead>
                      <TableHead>Tipo Carta</TableHead>
                      <TableHead>Base 5311</TableHead>
                      <TableHead>Tranche</TableHead>
                      <TableHead>Responsável</TableHead>
                      <TableHead>Prioridade</TableHead>
                      <TableHead>Empreiteira</TableHead>
                      <TableHead>Data Carta</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedData.length === 0 ? (
                      <TableRow><TableCell colSpan={32} className="text-center text-muted-foreground py-8">Nenhum registro encontrado</TableCell></TableRow>
                    ) : (
                      paginatedData.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell><Checkbox checked={selectedItems.some((s) => s.id === item.id)} onCheckedChange={(checked) => handleSelectItem(item, !!checked)} /></TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <Button variant="ghost" size="icon" onClick={() => handleEdit(item)}>
                                {canEdit ? <Pencil className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                              </Button>
                              <Button onClick={() => navigate(`/analise/${item.id}`)}>
                                <ClipboardCheck className="h-4 w-4 mr-1" />Analisar
                              </Button>
                            </div>
                          </TableCell>

                          <TableCell className="font-mono text-xs">{item.numos}</TableCell>
                          <TableCell className="font-mono text-xs">
                            {(() => {
                              const idObra = item.numobra ? obrasIds?.get(String(item.numobra)) : undefined;
                              const rota = rotaObra(idObra);
                              return rota ? (
                                <button
                                  type="button"
                                  className="text-primary underline-offset-2 hover:underline"
                                  title="Abrir a tela desta obra"
                                  onClick={() => navigate(rota)}
                                >
                                  {item.numobra}
                                </button>
                              ) : (
                                item.numobra ?? "-"
                              );
                            })()}
                          </TableCell>
                          <TableCell className="text-xs">{item.nomelcd ?? "-"}</TableCell>
                          <TableCell><Badge variant="secondary">{item.controle_os ?? "-"}</Badge></TableCell>
                          <TableCell>{item.origem ?? "-"}</TableCell>
                          <TableCell className="max-w-[200px] truncate">{item.nomecli ?? "-"}</TableCell>
                          <TableCell className="font-mono text-xs">{maskCpf(item.numcpf)}</TableCell>
                          <TableCell className="text-xs">{item.complemento ?? "-"}</TableCell>
                          <TableCell className="text-xs max-w-[200px] truncate">{item.dsclgr_os ?? "-"}</TableCell>
                          <TableCell className="text-xs">{item.datasol ?? "-"}</TableCell>
                          <TableCell className="text-xs">{item.datatertrab ?? "-"}</TableCell>
                          <TableCell className="text-xs max-w-[150px] truncate">{item.motivo_improcedencia ?? "-"}</TableCell>
                          <TableCell className="text-xs">{item.criterio ?? "-"}</TableCell>
                          <TableCell className="text-xs">{item.tipo_carta_enviada ?? "-"}</TableCell>
                          <TableCell>{item.base_5311 ?? "-"}</TableCell>
                          <TableCell>{item.tranche ?? "-"}</TableCell>
                          <TableCell>{item.responsavel ?? "-"}</TableCell>
                          <TableCell>{item.prioridade ?? "-"}</TableCell>
                          <TableCell className="text-xs">{item.empreiteira ?? "-"}</TableCell>
                          <TableCell className="text-xs">{item.data_carta ?? "-"}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
              <ScrollBar orientation="horizontal" />
            </ScrollArea>
            <div className="flex items-center justify-between px-4 py-3 border-t">
              <div className="text-sm text-muted-foreground">Mostrando {totalFiltrado > 0 ? ((currentPage - 1) * ITEMS_PER_PAGE) + 1 : 0} a {Math.min(currentPage * ITEMS_PER_PAGE, totalFiltrado)} de {totalFiltrado}</div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={currentPage === 1}><ChevronLeft className="h-4 w-4" /></Button>
                <span className="text-sm">Página {currentPage} de {totalPages || 1}</span>
                <Button variant="outline" size="sm" onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages || totalPages === 0}><ChevronRight className="h-4 w-4" /></Button>
              </div>
            </div>
          </CardContent>
        </Card>

      <Dialog open={editDrawerOpen} onOpenChange={setEditDrawerOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh]">
          <DialogHeader>
            <DialogTitle>{canEdit ? "Editar OS" : "Visualizar OS"}</DialogTitle>
            <DialogDescription>{canEdit ? "Informações da OS. Campos editáveis destacados abaixo." : "Visualize as informações (somente leitura)"}</DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[calc(85vh-120px)] pr-4">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit, (errs) => { console.error("Caderno form validation errors", errs); toast.error("Verifique os campos do formulário"); })} className="space-y-4 py-4">
                {/* Informações da OS (somente leitura) */}
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium">Informações da OS</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-3 gap-3">
                      <FormItem><FormLabel>NUMOS</FormLabel><CopyableInput value={String(selectedItem?.numos ?? "")} /></FormItem>
                      <FormItem><FormLabel>NUMOBRA</FormLabel><CopyableInput value={selectedItem?.numobra} /></FormItem>
                      <FormItem><FormLabel>Status</FormLabel><CopyableInput value={selectedItem?.status} /></FormItem>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <FormItem><FormLabel>Nome LCD</FormLabel><CopyableInput value={selectedItem?.nomelcd} /></FormItem>
                      <FormItem><FormLabel>Regional</FormLabel><CopyableInput value={selectedItem?.regional} /></FormItem>
                      <FormItem><FormLabel>Controle OS</FormLabel><CopyableInput value={selectedItem?.controle_os} /></FormItem>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <FormItem><FormLabel>Nome Cliente</FormLabel><CopyableInput value={selectedItem?.nomecli} /></FormItem>
                      <FormItem><FormLabel>CPF</FormLabel><CopyableInput value={maskCpf(selectedItem?.numcpf)} /></FormItem>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <FormItem><FormLabel>Dt. Nascimento</FormLabel><CopyableInput value={selectedItem?.dth_nascimento} /></FormItem>
                      <FormItem><FormLabel>Telefone</FormLabel><CopyableInput value={selectedItem?.numtel} /></FormItem>
                      <FormItem><FormLabel>Email</FormLabel><CopyableInput value={selectedItem?.email} /></FormItem>
                    </div>
                    <FormItem><FormLabel>Logradouro</FormLabel><CopyableInput value={selectedItem?.dsclgr_os} /></FormItem>
                    <FormItem><FormLabel>Complemento</FormLabel><CopyableInput value={selectedItem?.complemento} /></FormItem>
                  </CardContent>
                </Card>

                {/* Editable fields */}
                {canEdit && (
                  <Card className="border-primary/50 bg-primary/5">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium">Campos Editáveis</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <FormField control={form.control} name="motivo_improcedencia" render={({ field }) => (<FormItem><FormLabel>Motivo Improcedência</FormLabel><FormControl><Textarea {...field} value={field.value ?? ""} /></FormControl></FormItem>)} />
                      <div className="grid grid-cols-2 gap-3">
                        <FormField control={form.control} name="criterio" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Critério</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value ?? undefined}>
                              <FormControl><SelectTrigger><SelectValue placeholder="Selecione um critério" /></SelectTrigger></FormControl>
                              <SelectContent>
                                {criterios.map((item) => (<SelectItem key={item} value={item}>{item}</SelectItem>))}
                              </SelectContent>
                            </Select>
                          </FormItem>
                        )} />
                        <FormField control={form.control} name="tipo_carta_enviada" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Tipo Carta Enviada</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value ?? undefined}>
                              <FormControl><SelectTrigger><SelectValue placeholder="Selecione o tipo" /></SelectTrigger></FormControl>
                              <SelectContent>
                                {tiposCartas.map((item) => (<SelectItem key={item} value={item}>{item}</SelectItem>))}
                              </SelectContent>
                            </Select>
                          </FormItem>
                        )} />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <FormField control={form.control} name="responsavel" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Responsável</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value ?? undefined}>
                              <FormControl><SelectTrigger><SelectValue placeholder="Selecione o responsável" /></SelectTrigger></FormControl>
                              <SelectContent>
                                {responsaveis.length === 0 ? (
                                  <SelectItem value="__none__" disabled>Nenhum responsável cadastrado</SelectItem>
                                ) : responsaveis.map((item) => (<SelectItem key={item} value={item}>{item}</SelectItem>))}
                              </SelectContent>
                            </Select>
                          </FormItem>
                        )} />
                        <FormField control={form.control} name="empreiteira" render={({ field }) => (<FormItem><FormLabel>Empreiteira</FormLabel><FormControl><Input {...field} value={field.value ?? ""} /></FormControl></FormItem>)} />
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        <FormField control={form.control} name="base_5311" render={({ field }) => (<FormItem><FormLabel>Base 5311</FormLabel><FormControl><Input {...field} value={field.value ?? ""} /></FormControl></FormItem>)} />
                        <FormField control={form.control} name="tranche" render={({ field }) => (<FormItem><FormLabel>Tranche</FormLabel><FormControl><Input {...field} value={field.value ?? ""} /></FormControl></FormItem>)} />
                        <FormField control={form.control} name="data_carta" render={({ field }) => (<FormItem><FormLabel>Data Carta</FormLabel><FormControl><Input type="date" {...field} value={field.value ?? ""} /></FormControl></FormItem>)} />
                      </div>
                      <FormField control={form.control} name="observacao" render={({ field }) => (<FormItem><FormLabel>Observação</FormLabel><FormControl><Textarea {...field} value={field.value ?? ""} /></FormControl></FormItem>)} />
                      {canEditPrioridade && (
                        <FormField control={form.control} name="prioridade" render={({ field }) => (<FormItem><FormLabel>Prioridade (Admin/Chefe)</FormLabel><FormControl><Input {...field} value={field.value ?? ""} /></FormControl></FormItem>)} />
                      )}
                    </CardContent>
                  </Card>
                )}

                {canEdit && (
                  <div className="flex justify-end gap-2 pt-4">
                    <Button type="submit" disabled={updateCaderno.isPending}>{updateCaderno.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Salvar</Button>
                    <Button type="button" variant="outline" onClick={() => setEditDrawerOpen(false)}>Cancelar</Button>
                  </div>
                )}
              </form>
            </Form>
          </ScrollArea>
        </DialogContent>
      </Dialog>

      
      <EnviarOsObrasDialog open={enviarDialogOpen} onOpenChange={setEnviarDialogOpen} selectedItems={selectedItems} onClearSelection={clearSelection} />
      
      <BulkEditCadernoDialog
        open={bulkEditDialogOpen}
        onOpenChange={setBulkEditDialogOpen}
        selectedItems={selectedItems}
        onBulkUpdate={handleBulkUpdate}
        isUpdating={isBulkUpdating}
        onClearSelection={clearSelection}
      />
    </div>
  );
}
