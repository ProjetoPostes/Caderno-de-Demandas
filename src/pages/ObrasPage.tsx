import { useDebounce } from "@/hooks/useDebounce";
import { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, FileText, Wallet, Banknote, Loader2, Send, Download } from "lucide-react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { EnviarOsObrasDialog } from "@/components/EnviarOsObrasDialog";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useResumoObras } from "@/hooks/useResumoObras";
import { SimpleTablePage, type SortDir } from "@/components/tables/SimpleTablePage";
import { useObras, useObraOsCounts, useTranchesCaderno } from "@/hooks/useTabelasOperacionais";
import type { ValorFiltro } from "@/lib/filtrosMulti";
import { listarTodasObrasFiltradas } from "@/lib/obrasFiltradas";
import { obraParaPlanilha, type ObraExportavel } from "@/lib/obrasExportacao";
import { faltaRegulada, mesclarRegulada, rotuloRegulada } from "@/lib/obrasRegulada";
import { carregarRegulada, useObrasRegulada } from "@/hooks/useObrasRegulada";
import type { Obra } from "@/types/database";

const PAGE_SIZE = 20;
const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export default function ObrasPage({ standalone = false }: { standalone?: boolean }) {
  const salvo = useMemo(() => {
    try { return JSON.parse(sessionStorage.getItem("obras:estado") ?? "{}"); } catch { return {}; }
  }, []);
  const [search, setSearch] = useState<string>(salvo.search ?? "");
  const [filters, setFilters] = useState<Record<string, ValorFiltro>>(salvo.filters ?? {});
  const [sortField, setSortField] = useState<string>(salvo.sortField ?? "num_obra");
  const [sortDir, setSortDir] = useState<SortDir>(salvo.sortDir ?? "asc");
  const [page, setPage] = useState<number>(salvo.page ?? 1);
  useEffect(() => {
    sessionStorage.setItem("obras:estado", JSON.stringify({ search, filters, sortField, sortDir, page }));
  }, [search, filters, sortField, sortDir, page]);
  const buscaAtraso = useDebounce(search, 350);
  const filtrosAtraso = useDebounce(filters, 350);

  const { data: tranchesOpcoes } = useTranchesCaderno();
  const { data, isLoading, isError: erroObras, error: erroDeObras, refetch: recarregarObras } = useObras({ page, pageSize: PAGE_SIZE, search: buscaAtraso, sortField, sortDir, filters: filtrosAtraso });
  const resumo = useResumoObras({ search: buscaAtraso, filters: filtrosAtraso });
  const atualizando = search !== buscaAtraso || filters !== filtrosAtraso || resumo.isFetching;
  const rows = data?.rows ?? [];
  const idObras = useMemo(() => rows.map((o) => o.id_obra), [rows]);
  const faltaCampoRegulada = faltaRegulada(rows);
  const { data: reguladaValores } = useObrasRegulada(faltaCampoRegulada ? idObras : []);
  const obrasExibidas = useMemo(
    () => (reguladaValores ? mesclarRegulada(rows, reguladaValores) : rows),
    [rows, reguladaValores],
  );
  const temQtdOs = rows.length > 0 && rows.every((o) => (o as unknown as { qtd_os?: unknown }).qtd_os != null);
  const { data: countsExtras } = useObraOsCounts(temQtdOs ? [] : idObras);
  const counts = useMemo(() => temQtdOs
    ? Object.fromEntries(rows.map((o) => [o.id_obra, Number((o as unknown as { qtd_os: unknown }).qtd_os) || 0]))
    : countsExtras, [temQtdOs, rows, countsExtras]);

  const navigate = useNavigate();
  const [selecionadas, setSelecionadas] = useState<Record<string, string>>({});
  const [enviarOpen, setEnviarOpen] = useState(false);
  const qtdSel = Object.keys(selecionadas).length;
  const paginaToda = rows.length > 0 && rows.every((o) => selecionadas[String(o.id_obra)]);
  const alternar = (o: Obra, marcar: boolean) => setSelecionadas((p) => {
    const n = { ...p };
    if (marcar && o.num_obra) n[String(o.id_obra)] = String(o.num_obra); else delete n[String(o.id_obra)];
    return n;
  });

  const [exportando, setExportando] = useState(false);

  /** Exporta todas as obras do filtro atual, não apenas a página visível. */
  const exportarXlsx = async () => {
    setExportando(true);
    try {
      const obras = await listarTodasObrasFiltradas<ObraExportavel>({
        search: buscaAtraso, filters: filtrosAtraso, sortField, sortDir,
      });
      if (obras.length === 0) {
        toast.info("Nenhuma obra encontrada com os filtros atuais.");
        return;
      }
      const obrasComRegulada = faltaRegulada(obras)
        ? mesclarRegulada(obras, await carregarRegulada(obras.map((o) => o.id_obra)))
        : obras;
      const { exportToExcel } = await import("@/lib/excelUtils");
      const dataArquivo = new Date().toISOString().slice(0, 10);
      await exportToExcel(obrasComRegulada.map(obraParaPlanilha), "Obras", `obras_${dataArquivo}.xlsx`);
      toast.success(`${obras.length.toLocaleString("pt-BR")} obra(s) exportada(s) com sucesso.`);
    } catch (error) {
      toast.error(`Erro ao exportar: ${error instanceof Error ? error.message : "erro desconhecido"}`);
    } finally {
      setExportando(false);
    }
  };

  return (
    <>
      <SimpleTablePage<Obra>
        standalone={standalone}
        title="Obras"
        subtitle="Tabela de obras"
        icon={<Building2 className="h-4 w-4" />}
        isLoading={isLoading}
        rows={obrasExibidas}
        total={data?.total ?? 0}
        totalNosFiltros="obras"
        headerActions={
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 text-xs">
              <Checkbox checked={paginaToda} onCheckedChange={(v) => rows.forEach((o) => alternar(o, !!v))} aria-label="Selecionar obras da página" />
              Selecionar página
            </label>
            <Button variant="outline" size="sm" onClick={exportarXlsx} disabled={exportando}>
              {exportando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Download className="mr-1 h-4 w-4" />}
              {exportando ? "Exportando..." : "Exportar XLSX"}
            </Button>
            {qtdSel > 0 && <Button variant="ghost" size="sm" onClick={() => setSelecionadas({})}>Limpar</Button>}
            <Button size="sm" disabled={qtdSel === 0} onClick={() => setEnviarOpen(true)}>
              <Send className="mr-2 h-4 w-4" />Enviar para Demanda ({qtdSel})
            </Button>
          </div>
        }
        summary={
          <div className="space-y-2">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-busy={atualizando}>
              {[
                { titulo: "Número de obras", valor: resumo.data?.numeroObras.toLocaleString("pt-BR"), Icone: Building2 },
                { titulo: "Quantidade de OSs", valor: resumo.data?.totalOs.toLocaleString("pt-BR"), Icone: FileText },
                { titulo: "Valor orçado", valor: resumo.data && moeda.format(resumo.data.valorOrcado), Icone: Wallet },
                { titulo: "Valor realizado", valor: resumo.data && moeda.format(resumo.data.valorRealizado), Icone: Banknote },
              ].map(({ titulo, valor, Icone }) => (
                <Card key={titulo}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
                      <span>{titulo}</span><Icone className="h-4 w-4 shrink-0" />
                    </div>
                    <div className="mt-2 flex min-h-8 items-center gap-2 text-xl font-semibold tabular-nums break-all">
                      {atualizando ? <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-label="Atualizando totais" /> : resumo.isError ? "—" : valor ?? "—"}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            {resumo.isError && !atualizando && <div role="alert" className="flex items-center gap-2 text-sm text-destructive">
              Não foi possível carregar os totais das obras.
              <Button variant="outline" size="sm" onClick={() => resumo.refetch()}>Tentar novamente</Button>
            </div>}
            {erroObras && !atualizando && <div role="alert" className="flex items-center gap-2 text-sm text-destructive">
              {erroDeObras?.message ?? "Não foi possível listar as obras."}
              <Button variant="outline" size="sm" onClick={() => recarregarObras()}>Tentar novamente</Button>
            </div>}
          </div>
        }
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        search={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Buscar por número ou status..."
        filterSource={{ tabela: "obra", chave: "id_obra", incluirVazios: false }}
        columnFilters={[
          { field: "num_obra", label: "Num Obra", type: "text" },
          { field: "status", label: "Status", multiSelect: true },
          { field: "status_unificado", label: "Status unificado", multiSelect: true },
          { field: "tranche", label: "Tranche", options: tranchesOpcoes ?? [], multiSelect: true },
          { field: "analise_obra", label: "Analise", multiSelect: true },
          { field: "cadastro_enbpar", label: "EnbPar", multiSelect: true },
          { field: "etapa", label: "Etapa", multiSelect: true },
          { field: "ods", label: "ODS", type: "text" },
          { field: "status_ods", label: "Status ODS", multiSelect: true },
        ]}
        filterValues={filters}
        onFilterChange={(f, v) => { setFilters((p) => ({ ...p, [f]: v })); setPage(1); }}
        sortField={sortField}
        sortDir={sortDir}
        onSortChange={(f, d) => { setSortField(f); setSortDir(d); }}
        onClear={() => { setSearch(""); setFilters({}); setPage(1); }}
        onRowClick={(o) => navigate(`/obras/${o.id_obra}`)}
        rowKey={(o) => o.id_obra}
        columns={[
          { header: "", className: "w-8", cell: (o) => (
            <div onClick={(e) => e.stopPropagation()}>
              <Checkbox checked={!!selecionadas[String(o.id_obra)]} disabled={!o.num_obra} onCheckedChange={(v) => alternar(o, !!v)} aria-label={`Selecionar obra ${o.num_obra ?? ""}`} />
            </div>
          )},
          { header: "Num Obra", sortField: "num_obra", className: "text-xs", cell: (o) => <span className="font-mono text-xs">{o.num_obra ?? "-"}</span> },
          { header: "Status", sortField: "status", className: "text-xs", cell: (o) => <Badge variant="outline" className="text-xs">{o.status ?? "-"}</Badge> },
          { header: "SIGCO", sortField: "sigco", className: "text-xs", cell: (o) => <span className="text-xs">{o.sigco ?? "-"}</span> },
          { header: "Analise", sortField: "analise_obra", className: "text-xs", cell: (o) => <span className="text-xs">{o.analise_obra ?? "-"}</span> },
          { header: "EnbPar", sortField: "cadastro_enbpar", className: "text-xs", cell: (o) => <span className="text-xs">{o.cadastro_enbpar ?? "-"}</span> },
          { header: "Etapa", sortField: "etapa", className: "text-xs", cell: (o) => <span className="text-xs">{o.etapa ?? "-"}</span> },
          { header: "Regulada", className: "text-xs", cell: (o) => <span className="text-xs">{rotuloRegulada((o as Obra & { regulada?: unknown }).regulada)}</span> },
          { header: "ODS", sortField: "ods", className: "text-xs", cell: (o) => <span className="text-xs">{(o as Obra & { ods?: string | null }).ods ?? "-"}</span> },
          { header: "Status ODS", sortField: "status_ods", className: "text-xs", cell: (o) => <span className="text-xs">{(o as Obra & { status_ods?: string | null }).status_ods ?? "-"}</span> },
          { header: "OSs", className: "text-xs text-center", cell: (o) => (
            <div className="text-center">
              <Badge variant={(counts?.[o.id_obra] ?? 0) > 0 ? "default" : "outline"} className="text-xs">
                {counts?.[o.id_obra] ?? 0}
              </Badge>
            </div>
          )},
        ]}
      />
      <EnviarOsObrasDialog
        open={enviarOpen}
        onOpenChange={setEnviarOpen}
        tipoEnvioInicial="obra"
        selectedItems={Object.values(selecionadas).map((numobra) => ({ numos: 0, numobra }))}
        onClearSelection={() => setSelecionadas({})}
      />
    </>
  );
}
