import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ClipboardCheck, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useOdsDetalhe } from "@/hooks/useOds";

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const numero = (v: number | null | undefined) => (v == null ? "-" : Number(v).toLocaleString("pt-BR"));

function Campo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <div className="text-xs text-muted-foreground">{rotulo}</div>
      <div className="text-sm font-medium">{children}</div>
    </div>
  );
}

export default function OdsDetalhe() {
  const { idOds: param } = useParams();
  const idOds = param && /^\d+$/.test(param) ? Number(param) : null;
  const navigate = useNavigate();
  const { data: ods, isLoading, isError, refetch } = useOdsDetalhe(idOds);

  const cabecalho = (
    <header className="sticky top-0 z-10 border-b bg-card px-4 py-3 md:px-8">
      <div className="mx-auto flex max-w-6xl items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)}><ArrowLeft className="mr-1 h-4 w-4" />Voltar</Button>
        <ClipboardCheck className="h-5 w-5" />
        <h1 className="text-lg font-semibold">ODS</h1>
        {ods && <span className="font-mono text-sm text-muted-foreground">{ods.num_ods}</span>}
        {ods?.status_ods && <Badge variant="outline">{ods.status_ods}</Badge>}
      </div>
    </header>
  );

  let conteudo: React.ReactNode;
  if (isLoading) conteudo = <div className="flex justify-center p-10"><Loader2 className="h-6 w-6 animate-spin" aria-label="Carregando" /></div>;
  else if (isError) conteudo = <div role="alert" className="flex items-center gap-2 text-sm text-destructive">Não foi possível carregar a ODS.<Button variant="outline" size="sm" onClick={() => refetch()}>Tentar novamente</Button></div>;
  else if (!ods) conteudo = <p className="text-sm text-muted-foreground">ODS não encontrada.</p>;
  else conteudo = (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Qtd. Previsto", numero(ods.qtd_previsto)],
          ["Qtd. Realizado", numero(ods.qtd_realizado)],
          ["Padrões Tranche", numero(ods.padroes_tranche)],
          ["Valor Realizado", ods.valor_realizado == null ? "-" : moeda.format(ods.valor_realizado)],
        ].map(([t, v]) => (
          <Card key={t}><CardContent className="p-4">
            <div className="text-sm text-muted-foreground">{t}</div>
            <div className="mt-2 text-xl font-semibold tabular-nums">{v}</div>
          </CardContent></Card>
        ))}
      </div>
      <Card>
        <CardHeader><CardTitle className="text-base">Dados da ODS</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Campo rotulo="Num ODS"><span className="font-mono">{ods.num_ods}</span></Campo>
          <Campo rotulo="Status ODS">{ods.status_ods ?? "-"}</Campo>
          <Campo rotulo="Obra vinculada">
            {ods.id_obra ? <Link to={`/obras/${ods.id_obra}`} className="font-mono text-primary hover:underline">{ods.obra?.num_obra ?? `#${ods.id_obra}`}</Link> : "Nenhuma"}
          </Campo>
          <Campo rotulo="Direcionamento">{ods.direcionamento ?? "-"}</Campo>
          <Campo rotulo="Valor previsto">{ods.valor_previsto == null ? "-" : moeda.format(ods.valor_previsto)}</Campo>
          <Campo rotulo="Última alteração">{ods.data_alteracao ? new Date(ods.data_alteracao).toLocaleString("pt-BR") : "-"}</Campo>
          <div className="sm:col-span-2 lg:col-span-3"><Campo rotulo="Observação"><span className="whitespace-pre-wrap font-normal">{ods.observacao || "-"}</span></Campo></div>
        </CardContent>
      </Card>
    </>
  );

  return (
    <div className="min-h-screen bg-background">
      {cabecalho}
      <main className="mx-auto max-w-6xl space-y-6 p-4 md:p-8">{conteudo}</main>
    </div>
  );
}
