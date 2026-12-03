import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ClipboardCheck, ListChecks, CheckCircle2, Layers, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SimpleTablePage, type SortDir } from "@/components/tables/SimpleTablePage";
import { useDebounce } from "@/hooks/useDebounce";
import { useOdsLista, useOpcoesOds, useResumoOds, type Ods } from "@/hooks/useOds";
import type { ValorFiltro } from "@/lib/filtrosMulti";

const PAGE_SIZE = 20;
const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const numero = (v: number | null | undefined) => (v == null ? "-" : Number(v).toLocaleString("pt-BR"));

export default function OdsPage({ standalone = false }: { standalone?: boolean }) {
  const salvo = useMemo(() => { try { return JSON.parse(sessionStorage.getItem("ods:estado") ?? "{}"); } catch { return {}; } }, []);
  const [search, setSearch] = useState<string>(salvo.search ?? "");
  const [filters, setFilters] = useState<Record<string, ValorFiltro>>(salvo.filters ?? {});
  const [sortField, setSortField] = useState<string>(salvo.sortField ?? "num_ods");
  const [sortDir, setSortDir] = useState<SortDir>(salvo.sortDir ?? "asc");
  const [page, setPage] = useState<number>(salvo.page ?? 1);
  useEffect(() => {
    sessionStorage.setItem("ods:estado", JSON.stringify({ search, filters, sortField, sortDir, page }));
  }, [search, filters, sortField, sortDir, page]);
  const busca = useDebounce(search, 350);
  const filtros = useDebounce(filters, 350);
  const navigate = useNavigate();

  const { data: opcoes } = useOpcoesOds();
  const lista = useOdsLista({ search: busca, filters: filtros, page, pageSize: PAGE_SIZE, sortField, sortDir });
  const resumo = useResumoOds({ search: busca, filters: filtros });
  const atualizando = search !== busca || filters !== filtros || resumo.isFetching;

  const cards = [
    { titulo: "Total de ODS", valor: resumo.data?.totalOds, Icone: ClipboardCheck },
    { titulo: "Qtd. Previsto", valor: resumo.data?.qtdPrevisto, Icone: ListChecks },
    { titulo: "Qtd. Realizado", valor: resumo.data?.qtdRealizado, Icone: CheckCircle2 },
    { titulo: "Padrões Tranche", valor: resumo.data?.padroesTranche, Icone: Layers },
  ];

  return (
    <SimpleTablePage<Ods>
      standalone={standalone}
      title="ODS"
      subtitle="Tabela de ODS"
      icon={<ClipboardCheck className="h-4 w-4" />}
      isLoading={lista.isLoading}
      rows={lista.data?.rows ?? []}
      total={lista.data?.total ?? 0}
      totalNosFiltros="ODS"
      summary={
        <div className="space-y-2">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-busy={atualizando}>
            {cards.map(({ titulo, valor, Icone }) => (
              <Card key={titulo}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
                    <span>{titulo}</span><Icone className="h-4 w-4 shrink-0" />
                  </div>
                  <div className="mt-2 flex min-h-8 items-center text-xl font-semibold tabular-nums">
                    {atualizando ? <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-label="Atualizando totais" /> : resumo.isError ? "—" : valor != null ? valor.toLocaleString("pt-BR") : "—"}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          {(resumo.isError || lista.isError) && !atualizando && <div role="alert" className="flex items-center gap-2 text-sm text-destructive">
            Não foi possível carregar as ODS.
            <Button variant="outline" size="sm" onClick={() => { resumo.refetch(); lista.refetch(); }}>Tentar novamente</Button>
          </div>}
        </div>
      }
      page={page}
      pageSize={PAGE_SIZE}
      onPageChange={setPage}
      search={search}
      onSearchChange={(v) => { setSearch(v); setPage(1); }}
      searchPlaceholder="Buscar por número da ODS, direcionamento ou observação..."
      columnFilters={[
        { field: "num_ods", label: "Num ODS", type: "text" },
        { field: "status_ods", label: "Status ODS", options: opcoes?.status ?? [], multiSelect: true },
        { field: "vinculo", label: "Obra vinculada", options: ["Vinculadas", "Livres"] },
        { field: "direcionamento", label: "Direcionamento", options: opcoes?.direcionamento ?? [], multiSelect: true },
      ]}
      filterValues={filters}
      onFilterChange={(f, v) => { setFilters((p) => ({ ...p, [f]: v })); setPage(1); }}
      sortField={sortField}
      sortDir={sortDir}
      onSortChange={(f, d) => { setSortField(f); setSortDir(d); }}
      onClear={() => { setSearch(""); setFilters({}); setPage(1); }}
      onRowClick={(o) => navigate(`/ods/${o.id_ods}`)}
      rowKey={(o) => o.id_ods}
      columns={[
        { header: "Num ODS", sortField: "num_ods", className: "text-xs", cell: (o) => <span className="font-mono text-xs">{o.num_ods}</span> },
        { header: "Status ODS", sortField: "status_ods", className: "text-xs", cell: (o) => <Badge variant="outline" className="text-xs">{o.status_ods ?? "-"}</Badge> },
        { header: "Obra vinculada", sortField: "id_obra", className: "text-xs", cell: (o) => o.id_obra ? (
          <Link to={`/obras/${o.id_obra}`} onClick={(e) => e.stopPropagation()} className="font-mono text-xs text-primary underline-offset-2 hover:underline">
            {o.obra?.num_obra ?? `#${o.id_obra}`}
          </Link>
        ) : <span className="text-xs text-muted-foreground">-</span> },
        { header: "Padrões Tranche", sortField: "padroes_tranche", className: "text-xs text-right", cell: (o) => <div className="text-right tabular-nums">{numero(o.padroes_tranche)}</div> },
        { header: "Qtd Prev", sortField: "qtd_previsto", className: "text-xs text-right", cell: (o) => <div className="text-right tabular-nums">{numero(o.qtd_previsto)}</div> },
        { header: "Qtd Real", sortField: "qtd_realizado", className: "text-xs text-right", cell: (o) => <div className="text-right tabular-nums">{numero(o.qtd_realizado)}</div> },
        { header: "Valor Previsto", sortField: "valor_previsto", className: "text-xs text-right", cell: (o) => <div className="text-right tabular-nums">{o.valor_previsto == null ? "-" : moeda.format(o.valor_previsto)}</div> },
        { header: "Valor Realizado", sortField: "valor_realizado", className: "text-xs text-right", cell: (o) => <div className="text-right tabular-nums">{o.valor_realizado == null ? "-" : moeda.format(o.valor_realizado)}</div> },
      ]}
    />
  );
}
