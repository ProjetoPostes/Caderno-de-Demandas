import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Building2, Link2, Loader2, Pencil, Save, Trash2, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAnalistas } from "@/hooks/useAnaliseOs";
import { useObraOsList } from "@/hooks/useTabelasOperacionais";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { analisesComUcNoTxt, baixarTxtUcs, conferirTxtUcs, RESULTADO_ENBPAR, ucsDoTxt } from "@/lib/validacaoEnbparTxt";
import { dadosValidacaoObra, quantidadeValidaObra } from "@/lib/validacaoObra";
import { decidirVinculoOds, type RegistroOds } from "@/lib/vinculoOds";
import { erroLocal, mensagemErroSegura } from "@/lib/mensagemErro";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { HistoricoObraButton } from "@/components/HistoricoObraButton";
import { PresencaAvatares } from "@/components/PresencaAvatares";
import {
  useExcluirQuantitativo, useObraDetalhe, useQuantitativosObra, useSalvarQuantitativo,
  useGerarTxtObra, useAnalisesTxtObra, useSalvarValidacaoObra, useTiposQuantitativos, buscarUcsDaObra, buscarAnalisesUcsDaObra, marcarTxtGeradoOs, salvarTxtUcsObra, vincularOdsObra,
} from "@/hooks/useValidacaoObra";
import {
  FileText,
  Zap,
  CheckCircle2,
  XCircle,
  Clock3
} from "lucide-react";

const DESCRICAO_INICIAL = "CONSTRUÇÃO DE 3736M DE REDE MT MONOFÁSICA COM INSTALAÇÃO DE 01 TRANSFORMADOR DE 15 KVA EM RDR 19,9 KW";
const OPCOES_TIPO_ATENDIMENTO = ["Instalação de equipamentos", "Melhoria", "Melhoria / Propriedade rural", "Associações", "Indígenas", "Propriedade Rural", "Propriedade Urbana", "Quilombolas", "Torre de Telecomunicações"];
const OPCOES_ANALISE_OBRA = ["Análise", "Divergência", "Pronto para cadastro", "Não cadastrar", "Sim", "Não"];
const OPCOES_CADASTRO_ENBPAR = ["Cadastrado", "Não cadastrado", "Pendente"];
const NULO = "__nulo__";


const brl = (v: number | null | undefined) =>
  v === null || v === undefined ? "—" : Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const formatarData = (v: string | null | undefined) => {
  if (!v) return "—";
  const d = new Date(`${v.slice(0, 10)}T00:00:00`);
  return Number.isNaN(d.getTime()) ? v : d.toLocaleDateString("pt-BR");
};
const rotuloResultado = (r: string | null) => (r === RESULTADO_ENBPAR ? RESULTADO_ENBPAR : r === "aprovado" ? "Aprovado" : r === "reprovado" ? "Não aprovado" : "Pendente");
const varianteResultado = (r: string | null): "default" | "destructive" | "secondary" =>
  r === "aprovado" ? "default" : r === "reprovado" ? "destructive" : "secondary";
const comAtual = (lista: string[], atual: string | null) => (atual && !lista.includes(atual) ? [...lista, atual] : lista);



function Dropdown({ label, value, options, onChange }: { label: string; value: string | null; options: string[]; onChange: (v: string | null) => void }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      <Select value={value ?? NULO} onValueChange={(v) => onChange(v === NULO ? null : v)}>
        <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value={NULO}>Não informado</SelectItem>
          {comAtual(options, value).map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

export default function ValidacaoObra() {
  const { idObra: idParam } = useParams();
  const idObra = idParam ? Number(idParam) : null;
  const navigate = useNavigate();
  const { data: usuarios = [], isLoading: loadingUsuarios, isError: erroUsuarios, refetch: recarregarUsuarios } = useAnalistas();
  const responsaveis = useMemo(() => Array.from(new Set(usuarios.map((usuario) => (usuario.full_name || usuario.username || "").trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b, "pt-BR")), [usuarios]);

  const { data: obra, isLoading } = useObraDetalhe(idObra);
  const { data: osList, isLoading: loadingOs } = useObraOsList(idObra);
  const primeiraOs = osList?.[0];

  const [form, setForm] = useState({ tipo_atendimento: null as string | null, analise_obra: null as string | null, cadastro_enbpar: null as string | null, check_txt: null as string | null, txt_ucs: null as string | null, ods: "", status_ods: "", responsavel: null as string | null, obs: "" });
  const preservarFormTxt = useRef(false);
  const [formInicial, setFormInicial] = useState<string>("");
  useEffect(() => {
    if (!obra) return;
    const ct = obra.check_txt;
    const inicial = {
      tipo_atendimento: obra.tipo_atendimento ?? null,
      analise_obra: obra.analise_obra ?? null,
      cadastro_enbpar: obra.cadastro_enbpar ?? null,
      check_txt: ct === null || ct === undefined ? null : ct === true || ct === "Sim" || ct === "true" ? "Sim" : "Não",
      txt_ucs: obra.txt_ucs ?? null,
      ods: obra.ods ?? "",
      status_ods: obra.status_ods ?? "",
      responsavel: obra.responsavel ?? null,
      obs: obra.obs ?? "",
    };
    if (preservarFormTxt.current) {
      preservarFormTxt.current = false;
      setForm(p => ({ ...p, txt_ucs: inicial.txt_ucs, check_txt: inicial.check_txt }));
    } else setForm(inicial);
    setFormInicial(JSON.stringify(inicial));
  }, [obra]);

  const [modalTxt, setModalTxt] = useState(false);
  const [confirmarGeracao, setConfirmarGeracao] = useState(false);
  const [selecionadasTxt, setSelecionadasTxt] = useState<number[]>([]);
  const [erroGeracao, setErroGeracao] = useState<string | null>(null);
  const { data: analisesTxt = [], isFetching: loadingTxt, isError: erroListaTxt, refetch: recarregarTxt } = useAnalisesTxtObra(idObra, modalTxt);
  const gerarTxt = useGerarTxtObra(idObra ?? 0);
  const elegiveisTxt = analisesTxt.filter(a => /^\d+$/.test(a.numero_uc?.trim() ?? ""));
  const escolhidasTxt = elegiveisTxt.filter(a => selecionadasTxt.includes(a.id_analise));
  const quantidadeUcsTxt = new Set(escolhidasTxt.map(a => a.numero_uc!.trim())).size;
  const abrirGeradorTxt = () => {
    setSelecionadasTxt([]);
    setErroGeracao(null);
    setConfirmarGeracao(false);
    setModalTxt(true);
  };
  const confirmarEGerarTxt = async () => {
    try {
      setErroGeracao(null);
      const salvo = await gerarTxt.mutateAsync(escolhidasTxt);
      preservarFormTxt.current = true;
      queryClient.setQueryData(["obra-detalhe", idObra], (atual: typeof obra) => atual ? { ...atual, txt_ucs: salvo, check_txt: "Sim" } : atual);
      setForm(p => ({ ...p, txt_ucs: salvo, check_txt: "Sim" }));
      setMensagemTxt(`${ucsDoTxt(salvo).length} UCs no TXT salvo.`);
      setErroTxt(false);
      setConfirmarGeracao(false);
      setModalTxt(false);
      baixarTxtUcs(salvo, obra?.num_obra ?? String(idObra));
      toast.success("TXT salvo e baixado. Check TXT da obra e das OSs correspondentes marcados como Sim.");
    } catch (e) {
      setErroGeracao(mensagemErroSegura(e, "Não foi possível gerar o TXT."));
      setConfirmarGeracao(false);
    }
  };

  const arquivoTxt = useRef<HTMLInputElement>(null);
  const [conferindoTxt, setConferindoTxt] = useState(false);
  const [mensagemTxt, setMensagemTxt] = useState<string | null>(null);
  const [erroTxt, setErroTxt] = useState(false);
  const importarTxt = async (arquivo?: File) => {
    if (!arquivo || !idObra || conferindoTxt) return;
    setConferindoTxt(true);
    try {
      if (!/\.txt$/i.test(arquivo.name)) throw erroLocal("Selecione um arquivo .txt.");
      const conteudo = await arquivo.text();
      const resultado = conferirTxtUcs(conteudo, await buscarUcsDaObra(idObra));
      setMensagemTxt(resultado.mensagem);
      setErroTxt(!resultado.ok);
      if (!resultado.ok) return;
      setForm(p => ({ ...p, txt_ucs: conteudo, check_txt: "Sim" }));
      toast.success("TXT conferido. Clique em Salvar para gravar na obra.");
    } catch (e) {
      setErroTxt(true);
      setMensagemTxt(mensagemErroSegura(e, "Não foi possível importar o arquivo."));
    } finally {
      setConferindoTxt(false);
      if (arquivoTxt.current) arquivoTxt.current.value = "";
    }
  };

  const queryClient = useQueryClient();
  const [editandoOds, setEditandoOds] = useState(false);
  const [vinculandoOds, setVinculandoOds] = useState(false);
  const [erroOds, setErroOds] = useState<string | null>(null);
  const cancelarOds = () => {
    setEditandoOds(false);
    setErroOds(null);
    setForm((p) => ({ ...p, ods: obra?.ods ?? "", status_ods: obra?.status_ods ?? "" }));
  };
  const vincularOds = async () => {
    if (!idObra) return;
    setVinculandoOds(true);
    setErroOds(null);
    try {
      const num = form.ods.trim();
      const { data, error } = num
        ? await (supabase.from as any)("ods").select("id_ods, id_obra, num_ods, status_ods").eq("num_ods", num).maybeSingle()
        : { data: null, error: null };
      if (error) throw error;
      const decisao = decidirVinculoOds(num, data as RegistroOds | null, idObra);
      if (!decisao.ok || !decisao.registro) { setErroOds(decisao.mensagem ?? "ODS inválida."); return; }
      let reg = decisao.registro;
      // Vínculo e cópia para a obra gravados juntos pelo banco.
      const unico = await vincularOdsObra(idObra, reg.num_ods);
      if (unico) reg = { ...reg, ...unico };
      else {
        // Compatibilidade enquanto a função não existe no banco: grava em etapas.
        if (reg.id_obra !== idObra) {
          const { error: e1 } = await (supabase.from as any)("ods").update({ id_obra: idObra }).eq("id_ods", reg.id_ods);
          if (e1) throw e1;
        }
        const { error: e2 } = await (supabase.from as any)("obra").update({ ods: reg.num_ods, status_ods: reg.status_ods }).eq("id_obra", idObra);
        if (e2) throw e2;
      }
      setForm((p) => ({ ...p, ods: reg.num_ods, status_ods: reg.status_ods ?? "" }));
      setEditandoOds(false);
      queryClient.invalidateQueries();
      toast.success(`ODS ${reg.num_ods} vinculada à obra`);
    } catch (e) {
      console.error(e);
      if ((e as { code?: string }).code === "23505") { setErroOds("Esta obra já tem outra ODS vigente vinculada. Desvincule a atual antes de vincular uma nova."); return; }
      setErroOds(mensagemErroSegura(e, "Não foi possível vincular a ODS."));
    } finally {
      setVinculandoOds(false);
    }
  };

  const salvarValidacao = useSalvarValidacaoObra(idObra ?? 0);
  const [confirmarTxt, setConfirmarTxt] = useState(false);
  const txtNovo = form.txt_ucs !== null && form.txt_ucs !== (obra?.txt_ucs ?? null);
  const handleSalvarValidacao = async (confirmado = false) => {
    if (conferindoTxt || salvarValidacao.isPending) return;
    if (txtNovo && !confirmado) { setConfirmarTxt(true); return; }
    setConfirmarTxt(false);
    setConferindoTxt(true);
    try {
      let idsTxt: (number | string)[] = [];
      if (txtNovo) {
        const analises = await buscarAnalisesUcsDaObra(idObra!);
        const resultado = conferirTxtUcs(form.txt_ucs!, analises.map(a => a.numero_uc));
        if (!resultado.ok) {
          setMensagemTxt(resultado.mensagem);
          setErroTxt(true);
          toast.error("As UCs do TXT não conferem mais com as OSs da obra. Revise o arquivo.");
          return;
        }
        idsTxt = analisesComUcNoTxt(form.txt_ucs!, analises);
      }
      const campos = txtNovo ? { ...form, check_txt: "Sim" } : form;
      // TXT e marcação das OSs gravados juntos pelo banco, antes dos demais campos da validação.
      const unico = txtNovo ? await salvarTxtUcsObra(idObra!, form.txt_ucs!) : null;
      await salvarValidacao.mutateAsync({ ...dadosValidacaoObra(campos), data_analise: new Date().toISOString() });
      if (idsTxt.length) {
        // Compatibilidade enquanto a função não existe no banco: marca as OSs depois de salvar.
        if (!unico) await marcarTxtGeradoOs(idsTxt);
        setForm(p => ({ ...p, check_txt: "Sim" }));
        queryClient.invalidateQueries({ queryKey: ["obra-os-list", idObra] });
        toast.success(`Validação salva. TXT gerado marcado como Sim em ${idsTxt.length} OS(s).`);
      } else toast.success("Validação da obra salva");
    } catch (e) {
      console.error(e);
      toast.error(mensagemErroSegura(e, "Não foi possível salvar a validação da obra."));
    } finally {
      setConferindoTxt(false);
    }
  };

  // Quantitativos
  const { data: tipos = [], isLoading: loadingTipos, isError: erroTipos, refetch: recarregarTipos } = useTiposQuantitativos();
  const { data: itens = [], isLoading: loadingItens } = useQuantitativosObra(idObra);
    // Total acumulado em todas as OSs vinculadas à obra
  const totaisOs = useMemo(() => {
    if (!osList) return { padrao: 0, kit: 0, tranche: 0, aprovadas: 0, reprovadas: 0, pendentes: 0 };
    return osList.reduce(
      (acc, os) => {
        const resultado = os.resultado_analise;
        return {
          padrao: acc.padrao + (Number(os.num_padrao) || 0),
          kit: acc.kit + (Number(os.num_kit) || 0),
          tranche: acc.tranche + (Number(os.tranche) || 0),
          aprovadas: acc.aprovadas + (resultado === "aprovado" ? 1 : 0),
          reprovadas: acc.reprovadas + (resultado === "reprovado" ? 1 : 0),
          pendentes: acc.pendentes + (resultado !== "aprovado" && resultado !== "reprovado" ? 1 : 0),
        };
      },
      { padrao: 0, kit: 0, tranche: 0, aprovadas: 0, reprovadas: 0, pendentes: 0 }
    );
  }, [osList]);
  
  // Total já registrado na tabela de quantitativos da obra
  const totaisQuantitativosObra = useMemo(() => {
    let padrao = 0;
    let kit = 0;
  
    itens.forEach((it) => {
      const nome = it.tipo?.nome?.toLowerCase() ?? "";
      const qtd = Number(it.quantidade) || 0;
  
      if (nome.includes("padrão") || nome.includes("padrao")) padrao += qtd;
      if (nome.includes("kit")) kit += qtd;
    });
    
    return { padrao, kit };
  }, [itens]);
  
  const salvarItem = useSalvarQuantitativo(idObra ?? 0);
  const excluirItem = useExcluirQuantitativo(idObra ?? 0);
  const [categoria, setCategoria] = useState<string>("");
  const [tipoId, setTipoId] = useState<string>("");
  const [quantidade, setQuantidade] = useState("");
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const categorias = useMemo(() => Array.from(new Set(tipos.map((t) => t.categoria ?? "Sem categoria"))).sort(), [tipos]);
  const tiposFiltrados = tipos.filter((t) => (t.categoria ?? "Sem categoria") === categoria);

  const limparItem = () => { setCategoria(""); setTipoId(""); setQuantidade(""); setEditandoId(null); };
  const handleSalvarItem = async () => {
    const q = quantidadeValidaObra(tipoId, quantidade);
    if (q === null) { toast.error("Selecione o item e informe uma quantidade válida"); return; }
    try {
      await salvarItem.mutateAsync({ id: editandoId ?? undefined, tipo_quantitativo_id: tipoId, quantidade: q });
      toast.success(editandoId ? "Item alterado" : "Item adicionado");
      limparItem();
    } catch (e) {
      console.error(e);
      toast.error(mensagemErroSegura(e, "Não foi possível salvar o item."));
    }
  };
  const editar = (id: string) => {
    const it = itens.find((i) => i.id === id);
    if (!it) return;
    const t = tipos.find((x) => x.id === it.tipo_quantitativo_id);
    setCategoria(t?.categoria ?? "Sem categoria");
    setTipoId(String(it.tipo_quantitativo_id));
    setQuantidade(String(it.quantidade).replace(".", ","));
    setEditandoId(id);
  };
  const excluir = async (id: string) => {
    if (!confirm("Excluir este item?")) return;
    try { await excluirItem.mutateAsync(id); toast.success("Item excluído"); if (editandoId === id) limparItem(); }
    catch (e) { console.error(e); toast.error(mensagemErroSegura(e, "Não foi possível excluir o item.")); }
  };

  if (isLoading) return <div className="flex h-screen items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  if (!obra) return <div className="p-8 text-sm text-muted-foreground">Obra não encontrada. <Button variant="link" onClick={() => navigate(-1)}>Voltar</Button></div>;

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b bg-card px-4 py-3 md:px-8">
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate(-1)}><ArrowLeft className="mr-1 h-4 w-4" />Voltar</Button>
          <Building2 className="h-5 w-5" />
          <h1 className="text-lg font-semibold">Validação da Obra</h1>
          <span className="font-mono text-sm text-muted-foreground">{obra.num_obra}</span>
          <PresencaAvatares className="ml-auto" canal={`presenca:obra:${obra.id_obra}`} editando={!!formInicial && JSON.stringify(form) !== formInicial} />
          <HistoricoObraButton idObra={obra.id_obra} />
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 p-4 md:p-8">
        <section className="grid gap-x-8 gap-y-3 rounded-md border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
          {[["Nº Obra", obra.num_obra], ["Tranche", primeiraOs?.tranche], ["Nome envolvido", primeiraOs?.cliente?.nome], ["Município", primeiraOs?.localidade?.municipio ?? obra.nome_lcd]].map(([l, v]) => (
            <div key={l as string}>
              <p className="text-xs font-medium uppercase text-label-foreground">{l}</p>
              <p className="mt-1 text-sm font-semibold">{v ?? "—"}</p>
            </div>
          ))}
        </section>

        <section>
          <h3 className="mb-3 text-xs font-semibold uppercase text-muted-foreground">Informações da obra</h3>
          <div className="grid overflow-hidden rounded-md border sm:grid-cols-2 lg:grid-cols-5">
            {[["Status", obra.status ?? "Indefinido"], ["Data Início", formatarData(primeiraOs?.datasol)], ["Data de Fim", formatarData(primeiraOs?.datatertrab)], ["Valor orçado", brl(obra.valor_orcado)], ["Valor realizado", brl(obra.valor_realizado)]].map(([l, v], i) => (
              <div key={l} className={`bg-muted/30 p-3 ${i > 0 ? "border-t sm:border-l sm:border-t-0" : ""}`}>
                <p className="text-xs font-medium text-label-foreground">{l}</p>
                <p className="mt-1 text-sm font-semibold">{v}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Descrição da obra</h3>
          <div className="rounded-md border bg-muted/20 p-3 text-sm leading-relaxed">{DESCRICAO_INICIAL}</div>
        </section>

        <section className="rounded-md border bg-card p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase text-muted-foreground">Validação da obra</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="obra-ods" className="text-xs">ODS</Label>
              <Input id="obra-ods" className="h-9 text-sm" disabled={!editandoOds || vinculandoOds} autoFocus={editandoOds} value={form.ods} onChange={(event) => { setErroOds(null); setForm((p) => ({ ...p, ods: event.target.value })); }} onKeyDown={(e) => { if (e.key === "Enter" && editandoOds) vincularOds(); }} />
              {erroOds && <p role="alert" className="text-xs text-destructive">{erroOds}</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="obra-status-ods" className="text-xs">Status ODS</Label>
              <div className="flex gap-2">
                <Input id="obra-status-ods" className="h-9 text-sm" disabled value={form.status_ods} />
                {editandoOds ? (
                  <>
                    <Button type="button" size="sm" className="h-9" onClick={vincularOds} disabled={vinculandoOds}>
                      {vinculandoOds ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Link2 className="mr-1 h-3.5 w-3.5" />}Vincular
                    </Button>
                    <Button type="button" size="sm" variant="ghost" className="h-9" onClick={cancelarOds} disabled={vinculandoOds}>Cancelar</Button>
                  </>
                ) : (
                  <Button type="button" size="sm" variant="outline" className="h-9" onClick={() => setEditandoOds(true)}>
                    <Pencil className="mr-1 h-3.5 w-3.5" />Editar
                  </Button>
                )}
              </div>
            </div>
            <Dropdown label="Tipo de atendimento" value={form.tipo_atendimento} options={OPCOES_TIPO_ATENDIMENTO} onChange={(v) => setForm((p) => ({ ...p, tipo_atendimento: v }))} />
            <Dropdown label="Análise da obra" value={form.analise_obra} options={OPCOES_ANALISE_OBRA} onChange={(v) => setForm((p) => ({ ...p, analise_obra: v }))} />
            <Dropdown label="Cadastro ENBPar" value={form.cadastro_enbpar} options={OPCOES_CADASTRO_ENBPAR} onChange={(v) => setForm((p) => ({ ...p, cadastro_enbpar: v }))} />
            <Dropdown label="Check TXT" value={form.check_txt} options={["Sim", "Não"]} onChange={(v) => setForm((p) => ({ ...p, check_txt: v }))} />
            <div className="space-y-2 rounded-md border p-3">
              <Label className="text-xs">TXT de UCs da obra</Label>
              <p className="text-xs text-muted-foreground">Uma UC por linha. Todas devem constar nas OSs desta obra.</p>
              <input ref={arquivoTxt} type="file" accept=".txt,text/plain" aria-label="Arquivo TXT de UCs" className="hidden" onChange={e => void importarTxt(e.target.files?.[0])} />
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" disabled={conferindoTxt || salvarValidacao.isPending || gerarTxt.isPending} onClick={abrirGeradorTxt}><FileText className="mr-1 h-4 w-4" />Gerar TXT</Button>
                <Button type="button" variant="outline" size="sm" disabled={conferindoTxt || salvarValidacao.isPending || gerarTxt.isPending} onClick={() => arquivoTxt.current?.click()}>
                  {conferindoTxt ? "Conferindo UCs..." : obra.txt_ucs || form.txt_ucs ? "Substituir TXT" : "Importar TXT de UCs"}
                </Button>
                {obra.txt_ucs && <Button type="button" variant="outline" size="sm" onClick={() => baixarTxtUcs(obra.txt_ucs!, obra.num_obra ?? String(idObra))}>Baixar TXT</Button>}
              </div>
              {obra.txt_ucs && <p className="text-xs text-muted-foreground">{ucsDoTxt(obra.txt_ucs).length} UCs no TXT salvo.</p>}
              {form.txt_ucs !== (obra.txt_ucs ?? null) && <p className="text-xs text-muted-foreground">Novo TXT conferido, aguardando salvar. O download mantém o arquivo salvo até a substituição.</p>}
              {mensagemTxt && <p role={erroTxt ? "alert" : "status"} className={`max-h-32 overflow-auto break-words text-xs ${erroTxt ? "text-destructive" : "text-[hsl(var(--success))]"}`}>{mensagemTxt}</p>}
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Data da análise</Label>
              <Input readOnly className="h-9 bg-muted/40 text-sm" value={obra.data_analise ? new Date(obra.data_analise).toLocaleString("pt-BR") : "Preenchida ao salvar"} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="obra-responsavel" className="text-xs">Responsável</Label>
              <Select value={form.responsavel ?? NULO} onValueChange={(value) => setForm((p) => ({ ...p, responsavel: value === NULO ? null : value }))} disabled={loadingUsuarios}>
                <SelectTrigger id="obra-responsavel" className="h-9 text-sm"><SelectValue placeholder={loadingUsuarios ? "Carregando usuários..." : "Selecione"} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NULO}>Sem responsável</SelectItem>
                  {comAtual(responsaveis, form.responsavel).map((nome) => <SelectItem key={nome} value={nome}>{nome}</SelectItem>)}
                </SelectContent>
              </Select>
              {erroUsuarios && <div role="alert" className="text-xs text-destructive">Não foi possível carregar os usuários.<Button variant="link" size="sm" onClick={() => recarregarUsuarios()}>Tentar novamente</Button></div>}
            </div>
          </div>
          <div className="mt-4 space-y-1">
            <Label htmlFor="obra-obs" className="text-xs">Observação</Label>
            <Textarea id="obra-obs" rows={3} className="text-sm" value={form.obs} onChange={(event) => setForm((p) => ({ ...p, obs: event.target.value }))} />
          </div>
          <div className="mt-4 flex justify-end">
            <AlertDialog open={confirmarTxt} onOpenChange={setConfirmarTxt}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Confirmar TXT de UCs</AlertDialogTitle>
                  <AlertDialogDescription>
                    O TXT com {form.txt_ucs ? ucsDoTxt(form.txt_ucs).length : 0} UC(s) será gravado na obra{obra?.txt_ucs ? ", substituindo o atual" : ""}. O Check TXT da obra e o TXT gerado das OSs dessas UCs serão marcados como Sim.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={() => handleSalvarValidacao(true)}>Confirmar e salvar</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            <Button onClick={() => handleSalvarValidacao()} disabled={salvarValidacao.isPending || conferindoTxt}>
              {salvarValidacao.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Salvar validação
            </Button>
          </div>
        </section>

        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="p-3 rounded-md border bg-card">
            <p className="text-xs font-medium text-label-foreground">Padrões</p>
            <p className="text-sm font-semibold">
              Na Obra: <span className="font-mono">{totaisQuantitativosObra.padrao}</span>
            </p>
          </div>
        
          <div className="p-3 rounded-md border bg-card">
            <p className="text-xs font-medium text-label-foreground">Kits</p>
            <p className="text-sm font-semibold">
              Na Obra: <span className="font-mono">{totaisQuantitativosObra.kit}</span>
            </p>
          </div>
        </div>


        <section className="rounded-md border bg-card p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase text-muted-foreground">Quantitativos da obra</h3>
          {erroTipos && <div className="mb-3 flex items-center gap-2 text-sm text-destructive" role="alert">Não foi possível carregar os itens.<Button variant="outline" size="sm" onClick={() => recarregarTipos()}>Tentar novamente</Button></div>}
          <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_140px_auto]">
            <div className="space-y-1">
              <Label className="text-xs">Categoria</Label>
              <Select value={categoria} onValueChange={(v) => { setCategoria(v); setTipoId(""); }} disabled={loadingTipos || erroTipos}>
                <SelectTrigger className="h-9 text-sm"><SelectValue placeholder={loadingTipos ? "Carregando..." : "Selecione"} /></SelectTrigger>
                <SelectContent>{categorias.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Item</Label>
              <Select value={tipoId} onValueChange={setTipoId} disabled={!categoria}>
                <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>{tiposFiltrados.map((t) => <SelectItem key={t.id} value={String(t.id)}>{t.nome}{t.unidade ? ` (${t.unidade})` : ""}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Quantidade</Label>
              <Input className="h-9 text-sm" inputMode="decimal" value={quantidade} onChange={(e) => setQuantidade(e.target.value)} />
            </div>
            <div className="flex gap-2">
              <Button onClick={handleSalvarItem} disabled={salvarItem.isPending}><Save className="mr-1 h-4 w-4" />{editandoId ? "Alterar" : "Salvar"}</Button>
              {editandoId && <Button variant="outline" onClick={limparItem}><X className="h-4 w-4" /></Button>}
            </div>
          </div>
          <div className="mt-4 overflow-hidden rounded-md border">
            <Table>
              <TableHeader><TableRow className="bg-muted/40">
                <TableHead className="text-xs uppercase">Categoria</TableHead>
                <TableHead className="text-xs uppercase">Item</TableHead>
                <TableHead className="text-xs uppercase">Quantidade</TableHead>
                <TableHead className="w-24 text-xs uppercase">Ações</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {loadingItens ? (
                  <TableRow><TableCell colSpan={4} className="py-6 text-center"><Loader2 className="mx-auto h-4 w-4 animate-spin" /></TableCell></TableRow>
                ) : itens.length === 0 ? (
                  <TableRow><TableCell colSpan={4} className="py-6 text-center text-xs text-muted-foreground">Nenhum item adicionado</TableCell></TableRow>
                ) : itens.map((it) => (
                  <TableRow key={it.id} className={editandoId === it.id ? "bg-muted/40" : ""}>
                    <TableCell className="text-sm">{it.tipo?.categoria ?? "—"}</TableCell>
                    <TableCell className="text-sm">{it.tipo?.nome ?? `#${it.tipo_quantitativo_id}`}</TableCell>
                    <TableCell className="text-sm">{Number(it.quantidade).toLocaleString("pt-BR")} {it.tipo?.unidade ?? ""}</TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => editar(it.id)} aria-label="Alterar"><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => excluir(it.id)} aria-label="Excluir"><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>

        
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        
          {/* Total de OSs */}
          <Card className="relative overflow-hidden shadow-sm hover:shadow-md transition-shadow">
            <CardHeader className="pb-1 pt-4 px-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xs text-muted-foreground font-medium">
                  Total de OSs
                </CardTitle>
                <div className="rounded-full bg-blue-100 p-2 text-blue-600">
                  <FileText className="h-4 w-4" />
                </div>
              </div>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div className="text-3xl font-bold text-slate-800 dark:text-foreground">
                {osList?.length ?? 0}
              </div>
            </CardContent>
            <div className="absolute bottom-0 left-0 h-1 w-full bg-blue-500" />
          </Card>
        
          {/* Em Tranche */}
          <Card className="relative overflow-hidden shadow-sm hover:shadow-md transition-shadow">
            <CardHeader className="pb-1 pt-4 px-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xs text-muted-foreground font-medium">
                  Em Tranche
                </CardTitle>
                <div className="rounded-full bg-indigo-100 p-2 text-indigo-600">
                  <Zap className="h-4 w-4" />
                </div>
              </div>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div className="text-3xl font-bold text-primary">
                {totaisOs.tranche}
              </div>
            </CardContent>
            <div className="absolute bottom-0 left-0 h-1 w-full bg-indigo-500" />
          </Card>
        
          {/* Aprovadas */}
          <Card className="relative overflow-hidden shadow-sm hover:shadow-md transition-shadow">
            <CardHeader className="pb-1 pt-4 px-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xs text-muted-foreground font-medium">
                  Aprovadas
                </CardTitle>
                <div className="rounded-full bg-emerald-100 p-2 text-emerald-600">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
              </div>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div className="text-3xl font-bold text-emerald-600">
                {totaisOs.aprovadas}
              </div>
            </CardContent>
            <div className="absolute bottom-0 left-0 h-1 w-full bg-emerald-500" />
          </Card>
        
          {/* Reprovadas */}
          <Card className="relative overflow-hidden shadow-sm hover:shadow-md transition-shadow">
            <CardHeader className="pb-1 pt-4 px-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xs text-muted-foreground font-medium">
                  Reprovadas
                </CardTitle>
                <div className="rounded-full bg-red-100 p-2 text-red-600">
                  <XCircle className="h-4 w-4" />
                </div>
              </div>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div className="text-3xl font-bold text-destructive">
                {totaisOs.reprovadas}
              </div>
            </CardContent>
            <div className="absolute bottom-0 left-0 h-1 w-full bg-red-500" />
          </Card>
        
          {/* Pendentes */}
          <Card className="relative overflow-hidden shadow-sm hover:shadow-md transition-shadow">
            <CardHeader className="pb-1 pt-4 px-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xs text-muted-foreground font-medium">
                  Pendentes
                </CardTitle>
                <div className="rounded-full bg-amber-100 p-2 text-amber-600">
                  <Clock3 className="h-4 w-4" />
                </div>
              </div>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div className="text-3xl font-bold text-amber-500">
                {totaisOs.pendentes}
              </div>
            </CardContent>
            <div className="absolute bottom-0 left-0 h-1 w-full bg-amber-500" />
          </Card>
        
        </div>
        
        <section>
          
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase text-muted-foreground"><Users className="h-4 w-4" /> Clientes</h3>
            <span className="text-xs text-muted-foreground">{loadingOs ? "Carregando..." : `${osList?.length ?? 0} vinculado(s) · clique para abrir a análise`}</span>
          </div>
          <div className="overflow-hidden rounded-md border bg-card">
            <Table>
              <TableHeader><TableRow className="bg-muted/40">
                <TableHead className="text-xs uppercase">Cliente</TableHead>
                <TableHead className="text-xs uppercase">OS</TableHead>
                <TableHead className="text-xs uppercase">Tranche</TableHead>
                <TableHead className="text-xs uppercase">Check TXT</TableHead>
                <TableHead className="w-48 text-xs uppercase">Status validação</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {(osList ?? []).length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="py-8 text-center text-xs text-muted-foreground">Nenhum cliente vinculado</TableCell></TableRow>
                ) : (osList ?? []).map((os) => (
                  <TableRow key={os.id_os} className="cursor-pointer hover:bg-muted/50" onClick={() => navigate(`/analise/${os.id_os}`)}>
                    <TableCell className="text-sm font-medium">{os.cliente?.nome ?? "Cliente não informado"}</TableCell>
                    <TableCell className="font-mono text-xs">{os.num_os}</TableCell>
                    <TableCell className="font-mono text-xs">{os.tranche}</TableCell>
                    <TableCell>{os.txt_gerado ? <Badge variant={os.txt_gerado === "Sim" ? "default" : "secondary"}>{os.txt_gerado}</Badge> : <span className="text-xs text-muted-foreground">—</span>}</TableCell>
                    <TableCell><Badge className={os.resultado_analise === RESULTADO_ENBPAR ? "bg-emerald-700 text-white" : undefined} variant={varianteResultado(os.resultado_analise)}>{rotuloResultado(os.resultado_analise)}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      </main>
      <Dialog open={modalTxt} onOpenChange={aberto => { if (!gerarTxt.isPending) setModalTxt(aberto); }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Gerar TXT de UCs da obra</DialogTitle>
            <DialogDescription>Selecione as UCs das OSs desta obra. O arquivo terá uma UC por linha, sem repetições.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button variant="outline" size="sm" disabled={loadingTxt || erroListaTxt || loadingOs || !elegiveisTxt.length || gerarTxt.isPending} onClick={() => setSelecionadasTxt(escolhidasTxt.length === elegiveisTxt.length ? [] : elegiveisTxt.map(a => a.id_analise))}>
              {elegiveisTxt.length > 0 && escolhidasTxt.length === elegiveisTxt.length ? "Desmarcar todos" : "Marcar todos"}
            </Button>
            <span className="text-sm text-muted-foreground">{quantidadeUcsTxt} UC(s) selecionada(s)</span>
          </div>
          {loadingTxt || loadingOs ? <p role="status">Carregando OSs e UCs...</p> : erroListaTxt ? <div role="alert">Não foi possível carregar as UCs. <Button variant="link" onClick={() => void recarregarTxt()}>Tentar novamente</Button></div> : (
            <div className="max-h-[50vh] overflow-auto rounded-md border">
              <Table>
                <TableHeader><TableRow><TableHead>Selecionar</TableHead><TableHead>UC</TableHead><TableHead>Nome</TableHead><TableHead>CPF</TableHead><TableHead>Status da validação</TableHead></TableRow></TableHeader>
                <TableBody>
                  {analisesTxt.length === 0 ? <TableRow><TableCell colSpan={5} className="text-center">Nenhuma análise de OS encontrada nesta obra.</TableCell></TableRow> : analisesTxt.map(a => {
                    const os = osList?.find(o => o.id_os === a.id_os);
                    const valida = /^\d+$/.test(a.numero_uc?.trim() ?? "");
                    return <TableRow key={a.id_analise}>
                      <TableCell><Checkbox aria-label={`Selecionar UC ${a.numero_uc ?? "não informada"} da OS ${os?.num_os ?? a.id_os}`} disabled={!valida || gerarTxt.isPending} checked={selecionadasTxt.includes(a.id_analise)} onCheckedChange={marcado => setSelecionadasTxt(ids => marcado === true ? [...new Set([...ids, a.id_analise])] : ids.filter(id => id !== a.id_analise))} /></TableCell>
                      <TableCell className="font-mono">{valida ? a.numero_uc : "UC não informada ou inválida"}</TableCell>
                      <TableCell>{os?.cliente?.nome ?? "Não informado"}</TableCell>
                      <TableCell>{os?.cliente?.cpf ?? "Não informado"}</TableCell>
                      <TableCell><Badge className={a.resultado_analise === RESULTADO_ENBPAR ? "bg-emerald-700 text-white" : undefined} variant={varianteResultado(a.resultado_analise)}>{rotuloResultado(a.resultado_analise)}</Badge></TableCell>
                    </TableRow>;
                  })}
                </TableBody>
              </Table>
            </div>
          )}
          <p className="text-xs text-muted-foreground">OSs sem UC válida não podem ser selecionadas. Outros campos da obra não serão salvos por este botão.</p>
          {erroGeracao && <p role="alert" className="text-sm text-destructive">{erroGeracao}</p>}
          <DialogFooter>
            <Button variant="outline" disabled={gerarTxt.isPending} onClick={() => setModalTxt(false)}>Cancelar</Button>
            <Button disabled={loadingTxt || loadingOs || erroListaTxt || !quantidadeUcsTxt || gerarTxt.isPending} onClick={() => setConfirmarGeracao(true)}>Gerar e salvar TXT</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog open={confirmarGeracao} onOpenChange={aberto => { if (!gerarTxt.isPending) setConfirmarGeracao(aberto); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar geração do TXT</AlertDialogTitle>
            <AlertDialogDescription>O TXT com {quantidadeUcsTxt} UC(s) será salvo na obra{obra?.txt_ucs ? ", substituindo o TXT atual" : ""}. O Check TXT da obra e o TXT gerado das OSs correspondentes serão marcados como Sim. O arquivo será baixado após a gravação.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={gerarTxt.isPending}>Voltar</AlertDialogCancel>
            <AlertDialogAction disabled={gerarTxt.isPending} onClick={e => { e.preventDefault(); void confirmarEGerarTxt(); }}>{gerarTxt.isPending ? "Salvando TXT..." : "Confirmar e baixar"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
