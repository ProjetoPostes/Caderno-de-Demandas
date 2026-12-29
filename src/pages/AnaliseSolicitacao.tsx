import { erroResultadoEnbpar, RESULTADO_ENBPAR } from "@/lib/validacaoEnbparTxt";
import { PresencaAvatares } from "@/components/PresencaAvatares";
import { HistoricoOsButton } from "@/components/HistoricoOsButton";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Download, ExternalLink, Globe, Loader2, MapPin, Save, XCircle, MinusCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { CopyableInput } from "@/components/CopyableInput";
import { supabase } from "@/integrations/supabase/client";
import { maskCpf } from "@/lib/cpfMask";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { registrosComCoordenadas, type RegistroPrioritarioCoord } from "@/lib/coordenadasPrioritario";
import { rotaObra } from "@/lib/rotas";
import { fmtCoord } from "@/lib/coords";
import { MapaPreviaCoordenada } from "@/components/MapaPreviaCoordenada";
import { converterCoordenadas, distanciaMetros, distanciaUcUtm, entradaLocalizacao, localizarCoordenadas, validarTipoCoordenada } from "@/lib/analiseCoordenadas";
import { erroLocal, mensagemErroSegura } from "@/lib/mensagemErro";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRole } from "@/hooks/useUserRole";
import { useQueryClient } from "@tanstack/react-query";
import { avaliarTranche, podeAlterarTranche, TRANCHE_OPCOES, type ResultadoTranche } from "@/lib/validacaoTranche";
import type { Json } from "@/integrations/supabase/schema";
import {
  useAnaliseAtual,
  useAnalistas,
  useCriteriosDaAnalise,
  useOsResumo,
  useSalvarAnalise,
} from "@/hooks/useAnaliseOs";

const NULO = "__nulo__";

type TriState = "conforme" | "nao_conforme" | null;
type Resultado = "Cadastrar EnbPar" | "aprovado" | "reprovado" | "Pronto para cadastro" | "pendente_complementacao" | null;

interface FormState {
  nome_municipio_validado: string;
  num_padrao: string;
  num_kit: string;
  validacao_municipio: TriState;
  observacao_municipio: string;
  validacao_cpf: TriState;
  cpf_validado: string;
  validacao_nome: boolean | null;
  nome_validado: string;
  casa: string;
  configuracao_moradia: string;
  enquadramento_beneficiario: string;
  enquadramento_confirmado: boolean | null;
  observacao_beneficiario: string;
  coordenada_x_solicitacao: string;
  coordenada_y_solicitacao: string;
  coordenada_x_utm: string;
  coordenada_y_utm: string;
  tipo_coordenada: string;
  fuso_utm: string;
  hemisferio_utm: string;
  distancia_prevista_m: string;
  coordenadas_conferidas: boolean | null;
  observacao_coordenadas: string;
  txt_gerado: string;
  orcamento_estimado: string;
  tipo_atendimento: string;
  observacao_tecnica: string;
  tipo_comunidade: string;
  nome_comunidade: string;
  comunidade_validada: boolean | null;
  observacao_comunidade: string;
  nome_unidade_consumidora: string;
  nome_consumidor_validado: boolean | null;
  numero_uc: string;
  data_ligacao: string;
  latitude_uc: string;
  longitude_uc: string;
  distancia_cadastro_ligacao_m: string;
  critica_distancia: string;
  observacao_unidade_consumidora: string;
  resultado_analise: Resultado;
  observacoes_finais: string;
  analista_responsavel_id: string;
  data_analise: string;
}

const emptyForm = (): FormState => ({
  nome_municipio_validado: "",
  num_padrao: "",
  num_kit: "",
  validacao_municipio: null,
  observacao_municipio: "",
  validacao_cpf: null,
  cpf_validado: "",
  validacao_nome: null,
  nome_validado: "",
  casa: "",
  configuracao_moradia: "",
  enquadramento_beneficiario: "",
  enquadramento_confirmado: null,
  observacao_beneficiario: "",
  coordenada_x_solicitacao: "",
  coordenada_y_solicitacao: "",
  coordenada_x_utm: "",
  coordenada_y_utm: "",
  tipo_coordenada: "",
  fuso_utm: "",
  hemisferio_utm: "",
  distancia_prevista_m: "",
  coordenadas_conferidas: null,
  observacao_coordenadas: "",
  txt_gerado: "",
  orcamento_estimado: "",
  tipo_atendimento: "",
  observacao_tecnica: "",
  tipo_comunidade: "",
  nome_comunidade: "",
  comunidade_validada: null,
  observacao_comunidade: "",
  nome_unidade_consumidora: "",
  nome_consumidor_validado: null,
  numero_uc: "",
  data_ligacao: "",
  latitude_uc: "",
  longitude_uc: "",
  distancia_cadastro_ligacao_m: "",
  critica_distancia: "",
  observacao_unidade_consumidora: "",
  resultado_analise: null,
  observacoes_finais: "",
  analista_responsavel_id: "",
  data_analise: new Date().toISOString().slice(0, 10),
});

const txt = (v: string | null | undefined) => (v == null ? "" : String(v));
const num = (v: number | null | undefined) => (v == null ? "" : String(v).replace(".", ","));

function parseNumero(value: string): number | null {
  const raw = value.trim();
  if (!raw) return null;
  const normalized = raw.replace(/\s/g, "").replace(",", ".");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseMoeda(value: string): number | null {
  const raw = value.trim();
  if (!raw) return null;
  const cleaned = raw.replace(/[^\d,.-]/g, "");
  const normalized = cleaned.includes(",")
    ? cleaned.replace(/\./g, "").replace(",", ".")
    : cleaned;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatMoeda(value: number | null | undefined): string {
  if (value == null) return "";
  return value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function classificarDistancia(distancia: number | null): string {
  if (distancia === null || distancia < 0) return "";
  if (distancia <= 60) return "Até 60 metros";
  if (distancia <= 100) return "De 60 a 100 metros";
  if (distancia <= 500) return "De 100 a 500 metros";
  if (distancia <= 1000) return "De 500 metros a 1 km";
  if (distancia <= 2000) return "De 1 a 2 km";
  return "Mais de 2 km";
}

const nullIfEmpty = (v: string): string | null => (v.trim() === "" ? null : v.trim());

const CASA_OPCOES = ["Sim", "Nao"];
const CONFIG_MORADIA_OPCOES = ["Sim", "Nao"];
const simNao = (v: string): string => {
  const n = v.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (n === "sim") return "Sim";
  if (n === "nao") return "Nao";
  return "";
};
const ENQUADRAMENTO_OPCOES = [
  "Assentamento",
  "Ater",
  "CádÚnico",
  "Crédito Fundiário",
  "Espaço coletivo",
  "Igreja",
  "Indígena",
  "Pendente de análise",
  "Pronaf",
  "Quilombola",
  "Não possui critério",
];

interface CampoObrigatorio {
  id: string;
  label: string;
  ok: boolean;
}

export default function AnaliseSolicitacao() {
  const { idOs } = useParams<{ idOs: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const os = useOsResumo(idOs);

  const cpfCliente = (os.data?.cpf ?? "").replace(/\D/g, "");
  const [coordPrioritario, setCoordPrioritario] = useState<{ latitude: unknown; longitude: unknown } | null | undefined>(undefined);
  useEffect(() => {
    if (!cpfCliente) { setCoordPrioritario(null); return; }
    let ativo = true;
    supabase.from("prioritario").select("latitude_enbpar, longitude_enbpar").eq("cpf_corrigido", cpfCliente).limit(1)
      .then(({ data }) => { const r = (data as { latitude_enbpar: unknown; longitude_enbpar: unknown }[] | null)?.[0]; if (ativo) setCoordPrioritario(r ? { latitude: r.latitude_enbpar, longitude: r.longitude_enbpar } : null); });
    return () => { ativo = false; };
  }, [cpfCliente]);
  const [opcoesCoordPrio, setOpcoesCoordPrio] = useState<RegistroPrioritarioCoord[] | null>(null);
  const [buscandoCoordPrio, setBuscandoCoordPrio] = useState(false);
  const aplicarCoordPrio = (r: RegistroPrioritarioCoord) => {
    setForm((f) => ({ ...f, tipo_coordenada: "graus_decimais", coordenada_x_solicitacao: r.latitude, coordenada_y_solicitacao: r.longitude }));
    setDirty(true);
    setOpcoesCoordPrio(null);
    toast.success("Coordenadas preenchidas a partir do Prioritário. Revise antes de salvar.");
  };
  const importarCoordPrio = async () => {
    if (!cpfCliente) { toast.warning("Cliente sem CPF para buscar no Prioritário."); return; }
    setBuscandoCoordPrio(true);
    const { data, error } = await supabase.from("prioritario").select("*").eq("cpf_corrigido", cpfCliente);
    setBuscandoCoordPrio(false);
    if (error) { toast.error("Não foi possível consultar o Prioritário."); return; }
    const regs = registrosComCoordenadas((data ?? []) as Record<string, unknown>[]);
    if (regs.length === 0) toast.warning("Não há coordenadas preenchidas no Prioritário para este cliente.");
    else if (regs.length === 1) aplicarCoordPrio(regs[0]);
    else setOpcoesCoordPrio(regs);
  };
  const calcularDistanciaUc = () => {
    try {
      const lat = parseNumero(form.latitude_uc);
      const lon = parseNumero(form.longitude_uc);
      if (lat === null || lon === null || !Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error("Preencha a latitude e a longitude da UC.");
      const osX = parseNumero(form.coordenada_x_solicitacao);
      const osY = parseNumero(form.coordenada_y_solicitacao);
      if (osX === null || osY === null || !Number.isFinite(osX) || !Number.isFinite(osY) || Math.abs(osX) > 90 || Math.abs(osY) > 180) throw new Error("Preencha as coordenadas da OS (graus decimais).");
      const d = distanciaUcUtm(lat, lon, osX, osY);
      set("distancia_cadastro_ligacao_m", String(Math.round(d * 100) / 100).replace(".", ","));
      toast.success("Distância calculada.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível calcular a distância.");
    }
  };
  const [distanciaPrioritario, setDistanciaPrioritario] = useState<string | null>(null);
  const calcularDistanciaPrioritario = () => {
    try {
      const lat = Number(fmtCoord(coordPrioritario?.latitude as string));
      const lon = Number(fmtCoord(coordPrioritario?.longitude as string));
      if (!coordPrioritario || !Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error("Cliente sem coordenadas no Prioritário.");
      const p = localizarCoordenadas(entradaLocalizacao(form));
      const d = distanciaMetros(p.latitude, p.longitude, lat, lon);
      setDistanciaPrioritario(d >= 1000 ? `${(d / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} km` : `${Math.round(d)} m`);
    } catch (e) {
      setDistanciaPrioritario(null);
      toast.error(e instanceof Error ? e.message : "Não foi possível calcular a distância.");
    }
  };
  const analise = useAnaliseAtual(idOs);
  const criteriosAnalise = useCriteriosDaAnalise(analise.data?.id_analise);
  const analistas = useAnalistas();
  const salvar = useSalvarAnalise();
  const { roles } = useUserRole();
  const podeEditarTranche = podeAlterarTranche(roles);
  const queryClient = useQueryClient();
  const [trancheEdit, setTrancheEdit] = useState<string | null | undefined>(undefined);
  const [validacaoTranche, setValidacaoTranche] = useState<ResultadoTranche | null>(null);
  const [validandoTranche, setValidandoTranche] = useState(false);
  
  // undefined = não alterada
  // null = usuário selecionou Sem tranche
  // string = usuário selecionou uma tranche
  const trancheAtual = trancheEdit !== undefined
    ? trancheEdit
    : (os.data?.tranche ?? null);
  
  const trancheAlterada =
    trancheEdit !== undefined &&
    trancheEdit !== (os.data?.tranche ?? null);

  

useEffect(() => {
  if (
    !trancheAlterada ||
    trancheEdit === undefined ||
    !os.data
  ) {
    setValidacaoTranche(null);
    return;
  }

  // Selecionar Sem tranche significa desvincular a OS.
  // Não consultar registros vazios no Prioritário.
  if (trancheEdit === null) {
    setValidacaoTranche({
      status: "ok",
      bloqueia: false,
      mensagem: "A OS será desvinculada do Prioritário.",
    });
    setValidandoTranche(false);
    return;
  }

  let ativo = true;
  setValidandoTranche(true);

  (async () => {
    try {
      const prio = cpfCliente
        ? await supabase
            .from("prioritario")
            .select("tranche")
            .eq("cpf_corrigido", cpfCliente)
        : { data: [], error: null };

      if (prio.error) throw prio.error;

      let outras = 0;

      if (os.data.id_cliente != null) {
        const r = await supabase
          .from("caderno")
          .select("id_os", { count: "exact", head: true })
          .eq("id_cliente", os.data.id_cliente)
          .eq("tranche", trancheEdit)
          .neq("id_os", os.data.id_os);

        if (r.error) throw r.error;
        outras = r.count ?? 0;
      }

      const tranches = (
        (prio.data as { tranche: string | null }[] | null) ?? []
      ).map((x) => x.tranche);

      if (ativo) {
        setValidacaoTranche(
          avaliarTranche(trancheEdit, tranches, outras)
        );
      }
    } catch (e) {
      console.error("validação da tranche falhou:", e);

      if (ativo) {
        setValidacaoTranche({
          status: "divergente",
          bloqueia: true,
          mensagem:
            "Não foi possível validar a tranche no Prioritário. Tente novamente.",
        });
      }
    } finally {
      if (ativo) setValidandoTranche(false);
    }
  })();

  return () => {
    ativo = false;
  };
}, [trancheEdit, trancheAlterada, cpfCliente, os.data]);



  const [form, setForm] = useState<FormState>(emptyForm);
  const [selecionados, setSelecionados] = useState<number[]>([]);
  const [dirty, setDirty] = useState(false);
  const [sairOpen, setSairOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [consultandoMunicipio, setConsultandoMunicipio] = useState(false);
  const [erroCoordenadas, setErroCoordenadas] = useState<string | null>(null);

  const validarCoordenadasObrigatorias = () => {
    const erro = validarTipoCoordenada(form);
    setErroCoordenadas(erro);
    if (erro) {
      toast.error(erro);
      document.getElementById("campo-tipo_coordenada")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    return !erro;
  };

  const abrirCoordenadas = (destino: "earth" | "maps") => {
    try {
      const ponto = localizarCoordenadas(entradaLocalizacao(form));
      setErroCoordenadas(null);
      window.open(destino === "earth" ? ponto.earthUrl : ponto.mapsUrl, "_blank", "noopener,noreferrer");
    } catch (e) {
      const mensagem = e instanceof Error ? e.message : "Coordenadas inválidas.";
      setErroCoordenadas(mensagem);
      toast.error(mensagem);
    }
  };

  const consultarMunicipio = async () => {
    let ponto;
    try {
      ponto = localizarCoordenadas(entradaLocalizacao(form));
      setErroCoordenadas(null);
    } catch (e) {
      const mensagem = e instanceof Error ? e.message : "Coordenadas inválidas.";
      setErroCoordenadas(mensagem);
      toast.error(mensagem);
      return;
    }
    setConsultandoMunicipio(true);
    try {
      const { data: municipio, error } = await supabase.rpc("consultar_municipio_coordenada", {
        p_latitude: ponto.latitude,
        p_longitude: ponto.longitude,
      });
      if (error) throw error;
      const nome =
        typeof municipio === "string"
          ? municipio
          : municipio && typeof municipio === "object"
            ? String((municipio as Record<string, unknown>).nome ?? (municipio as Record<string, unknown>).municipio ?? "")
            : "";
      if (!nome) {
        toast.warning("Nenhum município encontrado para essas coordenadas.");
        return;
      }
      set("nome_municipio_validado", nome);
      toast.success(`Município identificado: ${nome}`);
    } catch (e) {
      toast.error(mensagemErroSegura(e, "Não foi possível consultar o município."));
    } finally {
      setConsultandoMunicipio(false);
    }
  };
  const hidratado = useRef(false);
  const criteriosHidratados = useRef(false);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  // Hidrata o formulário com a análise existente (ou nova em branco)
  useEffect(() => {
    if (hidratado.current || analise.isLoading || !idOs) return;
    const a = analise.data;
    hidratado.current = true;
    if (!a) {
      setForm({ ...emptyForm(), analista_responsavel_id: user?.id ?? "" });
      return;
    }
    setForm({
      nome_municipio_validado: txt(a.nome_municipio_validado),
      num_padrao: a.num_padrao != null ? String(a.num_padrao) : "",
      num_kit: a.num_kit != null ? String(a.num_kit) : "",
      validacao_municipio: (a.validacao_municipio as TriState) ?? null,
      observacao_municipio: txt(a.observacao_municipio),
      validacao_cpf: (a.validacao_cpf as TriState) ?? null,
      cpf_validado: txt(a.cpf_validado),
      validacao_nome: a.validacao_nome,
      nome_validado: txt(a.nome_validado),
      casa: simNao(txt(a.casa)),
      configuracao_moradia: simNao(txt(a.configuracao_moradia)),
      enquadramento_beneficiario: txt(a.enquadramento_beneficiario),
      enquadramento_confirmado: a.enquadramento_confirmado,
      observacao_beneficiario: txt(a.observacao_beneficiario),
      ...(() => {
        const ext = a as unknown as { coordenada_x_utm?: number | null; coordenada_y_utm?: number | null };
        const legadoUtm = a.tipo_coordenada === "utm" && ext.coordenada_x_utm == null && Math.abs(Number(a.coordenada_x_solicitacao ?? 0)) > 180;
        return legadoUtm
          ? { coordenada_x_utm: num(a.coordenada_x_solicitacao), coordenada_y_utm: num(a.coordenada_y_solicitacao), coordenada_x_solicitacao: "", coordenada_y_solicitacao: "" }
          : { coordenada_x_utm: num(ext.coordenada_x_utm), coordenada_y_utm: num(ext.coordenada_y_utm), coordenada_x_solicitacao: num(a.coordenada_x_solicitacao), coordenada_y_solicitacao: num(a.coordenada_y_solicitacao) };
      })(),
      tipo_coordenada: txt(a.tipo_coordenada),
      fuso_utm: a.fuso_utm == null ? "" : String(a.fuso_utm),
      hemisferio_utm: txt(a.hemisferio_utm),
      distancia_prevista_m: num(a.distancia_prevista_m),
      coordenadas_conferidas: a.coordenadas_conferidas,
      observacao_coordenadas: txt(a.observacao_coordenadas),
      txt_gerado: txt((a as unknown as Record<string, unknown>).txt_gerado as string | null),
      orcamento_estimado: formatMoeda(a.orcamento_estimado),
      tipo_atendimento: txt(a.tipo_atendimento),
      observacao_tecnica: txt(a.observacao_tecnica),
      tipo_comunidade: txt(a.tipo_comunidade),
      nome_comunidade: txt(a.nome_comunidade),
      comunidade_validada: a.comunidade_validada,
      observacao_comunidade: txt(a.observacao_comunidade),
      nome_unidade_consumidora: txt(a.nome_unidade_consumidora),
      nome_consumidor_validado: a.nome_consumidor_validado,
      numero_uc: txt(a.numero_uc),
      data_ligacao: txt(a.data_ligacao),
      latitude_uc: num(a.latitude_uc),
      longitude_uc: num(a.longitude_uc),
      distancia_cadastro_ligacao_m: num(a.distancia_cadastro_ligacao_m),
      critica_distancia: txt(a.critica_distancia),
      observacao_unidade_consumidora: txt(a.observacao_unidade_consumidora),
      resultado_analise: (a.resultado_analise as Resultado) ?? null,
      observacoes_finais: txt(a.observacoes_finais),
      analista_responsavel_id: txt(a.analista_responsavel_id) || (user?.id ?? ""),
      data_analise: txt(a.data_analise) || new Date().toISOString().slice(0, 10),
    });
  }, [analise.data, analise.isLoading, idOs, user?.id]);

  useEffect(() => {
    if (criteriosHidratados.current) return;
    if (!analise.data?.id_analise) return;
    if (criteriosAnalise.data === undefined) return;
    criteriosHidratados.current = true;
    setSelecionados(criteriosAnalise.data);
  }, [analise.data?.id_analise, criteriosAnalise.data]);

  // Conversor: calcula o par complementar ao que o analista digitou.
  useEffect(() => {
    setForm((prev) => {
      const calc = converterCoordenadas(prev);
      if (!calc) return prev;
      const mudou = (Object.keys(calc) as (keyof typeof calc)[]).some((k) => prev[k] !== calc[k]);
      return mudou ? { ...prev, ...calc } : prev;
    });
  }, [form.tipo_coordenada, form.coordenada_x_solicitacao, form.coordenada_y_solicitacao, form.coordenada_x_utm, form.coordenada_y_utm, form.fuso_utm, form.hemisferio_utm]);

  // Classificação automática e sem lacunas da distância calculada.
  useEffect(() => {
    const classificacao = classificarDistancia(parseNumero(form.distancia_prevista_m));
    setForm((prev) => {
      if (prev.critica_distancia === classificacao) return prev;
      return { ...prev, critica_distancia: classificacao };
    });
  }, [form.distancia_prevista_m]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (!dirty) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const indicadores = [
    { label: "Município", valor: form.validacao_municipio === "conforme" ? true : form.validacao_municipio === "nao_conforme" ? false : null },
    { label: "CPF", valor: form.validacao_cpf === "conforme" ? true : form.validacao_cpf === "nao_conforme" ? false : null },
    { label: "Enquadramento", valor: form.enquadramento_confirmado },
    { label: "Coordenadas", valor: form.coordenadas_conferidas },
    { label: "Comunidade", valor: form.comunidade_validada },
    { label: "Consumidor", valor: form.nome_consumidor_validado },
  ];

  const obrigatorios: CampoObrigatorio[] = [
    { id: "campo-validacao_municipio", label: "Validação do município", ok: form.validacao_municipio !== null },
    { id: "campo-validacao_cpf", label: "Validação do CPF", ok: form.validacao_cpf !== null },
    { id: "campo-enquadramento_confirmado", label: "Enquadramento confirmado", ok: form.enquadramento_confirmado !== null },
    { id: "campo-coordenadas_conferidas", label: "Coordenadas conferidas", ok: form.coordenadas_conferidas !== null },
    { id: "campo-comunidade_validada", label: "Comunidade validada", ok: form.comunidade_validada !== null },
    { id: "campo-resultado_analise", label: "Resultado da análise", ok: form.resultado_analise !== null },
    { id: "campo-analista", label: "Analista responsável", ok: form.analista_responsavel_id.trim() !== "" },
    { id: "campo-data_analise", label: "Data da análise", ok: form.data_analise.trim() !== "" },
  ];

  const montarDados = (): Record<string, Json> => ({
    num_padrao: parseNumero(form.num_padrao),
    num_kit: parseNumero(form.num_kit),
    validacao_municipio: form.validacao_municipio,
    nome_municipio_validado: nullIfEmpty(form.nome_municipio_validado),
    observacao_municipio: nullIfEmpty(form.observacao_municipio),
    validacao_cpf: form.validacao_cpf,
    cpf_validado: nullIfEmpty(form.cpf_validado),
    validacao_nome: form.validacao_nome,
    nome_validado: nullIfEmpty(form.nome_validado),
    casa: nullIfEmpty(form.casa),
    configuracao_moradia: nullIfEmpty(form.configuracao_moradia),
    enquadramento_beneficiario: nullIfEmpty(form.enquadramento_beneficiario),
    enquadramento_confirmado: form.enquadramento_confirmado,
    observacao_beneficiario: nullIfEmpty(form.observacao_beneficiario),
    coordenada_x_solicitacao: parseNumero(form.coordenada_x_solicitacao),
    coordenada_y_solicitacao: parseNumero(form.coordenada_y_solicitacao),
    tipo_coordenada: nullIfEmpty(form.tipo_coordenada),
    coordenada_x_utm: parseNumero(form.coordenada_x_utm),
    coordenada_y_utm: parseNumero(form.coordenada_y_utm),
    fuso_utm: parseNumero(form.fuso_utm),
    hemisferio_utm: nullIfEmpty(form.hemisferio_utm),
    distancia_prevista_m: parseNumero(form.distancia_prevista_m),
    coordenadas_conferidas: form.coordenadas_conferidas,
    observacao_coordenadas: nullIfEmpty(form.observacao_coordenadas),
    txt_gerado: nullIfEmpty(form.txt_gerado),
    orcamento_estimado: parseMoeda(form.orcamento_estimado),
    tipo_atendimento: nullIfEmpty(form.tipo_atendimento),
    observacao_tecnica: nullIfEmpty(form.observacao_tecnica),
    tipo_comunidade: nullIfEmpty(form.tipo_comunidade),
    nome_comunidade: nullIfEmpty(form.nome_comunidade),
    comunidade_validada: form.comunidade_validada,
    observacao_comunidade: nullIfEmpty(form.observacao_comunidade),
    nome_unidade_consumidora: nullIfEmpty(form.nome_unidade_consumidora),
    nome_consumidor_validado: form.nome_consumidor_validado,
    numero_uc: nullIfEmpty(form.numero_uc),
    data_ligacao: nullIfEmpty(form.data_ligacao),
    latitude_uc: parseNumero(form.latitude_uc),
    longitude_uc: parseNumero(form.longitude_uc),
    distancia_cadastro_ligacao_m: parseNumero(form.distancia_cadastro_ligacao_m),
    critica_distancia: nullIfEmpty(form.critica_distancia),
    observacao_unidade_consumidora: nullIfEmpty(form.observacao_unidade_consumidora),
    resultado_analise: form.resultado_analise,
    observacoes_finais: nullIfEmpty(form.observacoes_finais),
    analista_responsavel_id: nullIfEmpty(form.analista_responsavel_id),
    data_analise: nullIfEmpty(form.data_analise),
  });

  const executarSalvamento = async (concluir: boolean) => {
    if (!idOs || salvar.isPending) return;
    const erroEnbpar = erroResultadoEnbpar(
      form.resultado_analise,
      trancheAtual
    );
    if (erroEnbpar) { toast.error(erroEnbpar); return; }
    if (!validarCoordenadasObrigatorias()) return;
    if (trancheAlterada) {
      if (validandoTranche || !validacaoTranche) { toast.error("Aguarde a validação da tranche."); return; }
      if (validacaoTranche.bloqueia) { toast.error(validacaoTranche.mensagem); return; }
    }
    try {
      await salvar.mutateAsync({
        idOs,
        dados: montarDados(),
        criterios: selecionados,
        concluir,
      });
      if (trancheAlterada && podeEditarTranche) {
        const { data: osAlteradas, error: errTranche } = await supabase
          .from("caderno")
          .update({ tranche: trancheEdit })
          .eq("id_os", idOs)
          .select("id_os");
      
        if (errTranche) throw errTranche;
        // Alteração barrada pelas permissões do banco não devolve erro, só nenhuma linha.
        if (!osAlteradas?.length) throw erroLocal("A análise foi salva, mas a tranche não foi alterada: seu perfil não tem permissão para alterar esta OS no banco.");
      
        setTrancheEdit(undefined);
      
        await queryClient.invalidateQueries({
          queryKey: ["analise-os-resumo", idOs],
        });
      }
      setDirty(false);
      hidratado.current = false;
      criteriosHidratados.current = false;
      await Promise.all([analise.refetch(), criteriosAnalise.refetch()]);
      toast.success(concluir ? "Análise concluída com sucesso!" : "Rascunho salvo com sucesso!");
    } catch (err) {
      const mensagem = mensagemErroSegura(err, "Não foi possível salvar a análise.");
      console.error("salvar_analise_os falhou:", err);
      toast.error(mensagem);
    }
  };

  const handleConcluir = () => {
    const erroEnbpar = erroResultadoEnbpar(
      form.resultado_analise,
      trancheAtual
    );
    if (erroEnbpar) { toast.error(erroEnbpar); return; }
    if (!validarCoordenadasObrigatorias()) return;
    const pendentes = obrigatorios.filter((c) => !c.ok);
    if (pendentes.length > 0) {
      toast.error(`Preencha antes de concluir: ${pendentes.map((p) => p.label).join(", ")}`);
      document.getElementById(pendentes[0].id)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setConfirmOpen(true);
  };

  if (os.isLoading || analise.isLoading) {
    return (
      <div className="container mx-auto max-w-[1600px] p-4 space-y-4">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-24 w-full" />
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  if (os.isError || !os.data) {
    return (
      <div className="container mx-auto max-w-3xl p-6 space-y-4">
        <h1 className="text-xl font-semibold">Análise da Solicitação</h1>
        <p className="text-sm text-muted-foreground">
          {mensagemErroSegura(os.error, "Não foi possível carregar a OS.")}
        </p>
        <Button variant="outline" onClick={() => navigate(-1)}>
          <ArrowLeft className="mr-2 h-4 w-4" />Voltar
        </Button>
      </div>
    );
  }

  const dados = os.data;

  const handleVoltar = () => {
    if (dirty || trancheAlterada) setSairOpen(true);
    else navigate(-1);
  };

  const renderBotoesAcao = (compacto: boolean) => (
    <>
      <Button variant="outline" size={compacto ? "sm" : "default"} onClick={handleVoltar} disabled={salvar.isPending}>
        <ArrowLeft className="mr-2 h-4 w-4" />Voltar
      </Button>
      <Button variant="secondary" size={compacto ? "sm" : "default"} onClick={() => executarSalvamento(false)} disabled={salvar.isPending}>
        {salvar.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
        Salvar Rascunho
      </Button>
      <Button size={compacto ? "sm" : "default"} onClick={handleConcluir} disabled={salvar.isPending}>
        {salvar.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
        Concluir Análise
      </Button>
    </>
  );

  return (
    <div className="container mx-auto max-w-[1600px] p-4 space-y-4 text-sm">
      <div className="sticky top-0 z-20 -mx-4 -mt-4 border-b bg-background px-4 pb-3 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Análise da Solicitação</h1>
            <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
              <PresencaAvatares canal={`presenca:os:${idOs}`} editando={dirty} />
              OS {dados.num_os} · {dados.nome ?? "Beneficiário não informado"} · {dados.nome_lcd ?? "Localidade não informada"}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={analise.data?.analise_concluida ? "default" : "secondary"}>
              {analise.data?.status_analise ?? "rascunho"}
            </Badge>
            {dirty && <Badge variant="outline">Alterações não salvas</Badge>}
            <HistoricoOsButton idOs={dados.id_os} numOs={dados.num_os} />
            <span className="mx-1 hidden h-6 w-px bg-border sm:block" />
            {renderBotoesAcao(true)}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Identificação da Solicitação */}
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-sm">Identificação da Solicitação</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Nº OS</Label><CopyableInput value={String(dados.num_os)} /></div>
              <div><Label>Status da OS</Label><CopyableInput value={dados.status} /></div>
              <div><Label>Data da solicitação</Label><CopyableInput value={dados.datasol} /></div>
              <div>
                <Label>Tranche</Label>
              
                {podeEditarTranche ? (
                  <Select
                    value={trancheAtual ?? NULO}
                    onValueChange={(v) => {
                      setTrancheEdit(v === NULO ? null : v);
                      setDirty(true);
                    }}
                  >
                    <SelectTrigger aria-label="Tranche">
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                  
                    <SelectContent>
                      <SelectItem value={NULO}>Sem tranche</SelectItem>
                      {TRANCHE_OPCOES.filter(
                        (t): t is string => t !== null
                      ).map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <CopyableInput value={dados.tranche ?? "Sem tranche"} />
                )}
              
                {trancheAlterada && (
                  <p
                    className={`mt-1 text-xs ${
                      validandoTranche
                        ? "text-muted-foreground"
                        : validacaoTranche?.bloqueia
                          ? "text-destructive"
                          : validacaoTranche?.status === "sem_prioritario"
                            ? "text-amber-600"
                            : "text-green-700"
                    }`}
                  >
                    {validandoTranche
                      ? "Validando no Prioritário..."
                      : validacaoTranche?.mensagem}
                  </p>
                )}
              </div>

              <div><Label>Localidade</Label><CopyableInput value={dados.nome_lcd} /></div>
              <div><Label>Código IBGE</Label><CopyableInput value={dados.codigo_ibge_municipio} /></div>
              <div><Label>UF</Label><CopyableInput value={dados.uf} /></div>
              <div><Label>Regional</Label><CopyableInput value={dados.regional} /></div>
              <div className="col-span-2"><Label>Endereço OS</Label><CopyableInput value={dados.dsclgr_os} /></div>
              <div className="col-span-2"><Label>Complemento</Label><CopyableInput value={dados.complemento} /></div>
            </div>
          </CardContent>
        </Card>

        {/* Identificação do Beneficiário */}
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-sm">Identificação do Beneficiário</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Nome</Label><CopyableInput value={dados.nome} /></div>
              <div><Label>CPF</Label><CopyableInput value={maskCpf(dados.cpf)} /></div>
              <div><Label>Data de nascimento</Label><CopyableInput value={dados.dt_nasc} /></div>
            </div>
            <Separator />
            <div className="grid grid-cols-2 gap-3">
              <div id="campo-validacao_cpf">
                <Label>Validação do CPF</Label>
                <Select
                  value={form.validacao_cpf ?? NULO}
                  onValueChange={(v) => set("validacao_cpf", v === NULO ? null : (v as TriState))}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NULO}>Não informado</SelectItem>
                    <SelectItem value="conforme">Conforme</SelectItem>
                    <SelectItem value="nao_conforme">Não conforme</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="cpf-validado">CPF validado</Label>
                <Input id="cpf-validado" value={form.cpf_validado} onChange={(e) => set("cpf_validado", e.target.value)} />
              </div>
              <div>
                <Label>Validação do nome</Label>
                <Select
                  value={form.validacao_nome === null ? NULO : String(form.validacao_nome)}
                  onValueChange={(v) => set("validacao_nome", v === NULO ? null : v === "true")}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NULO}>Não informado</SelectItem>
                    <SelectItem value="true">Sim</SelectItem>
                    <SelectItem value="false">Não</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="nome-validado">Nome validado</Label>
                <Input id="nome-validado" value={form.nome_validado} onChange={(e) => set("nome_validado", e.target.value)} />
              </div>
            </div>
            <Separator />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Casa</Label>
                <Select value={form.casa || NULO} onValueChange={(v) => set("casa", v === NULO ? "" : v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NULO}>Não informado</SelectItem>
                    {CASA_OPCOES.map((o) => (<SelectItem key={o} value={o}>{o === "Sim" ? "Sim" : "Não"}</SelectItem>))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Configuração de moradia</Label>
                <Select value={form.configuracao_moradia || NULO} onValueChange={(v) => set("configuracao_moradia", v === NULO ? "" : v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NULO}>Não informado</SelectItem>
                    {CONFIG_MORADIA_OPCOES.map((o) => (<SelectItem key={o} value={o}>{o === "Sim" ? "Sim" : "Não"}</SelectItem>))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Enquadramento do beneficiário</Label>
                <Select value={form.enquadramento_beneficiario || NULO} onValueChange={(v) => set("enquadramento_beneficiario", v === NULO ? "" : v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NULO}>Não informado</SelectItem>
                    {form.enquadramento_beneficiario && !ENQUADRAMENTO_OPCOES.includes(form.enquadramento_beneficiario) && (
                      <SelectItem value={form.enquadramento_beneficiario}>{form.enquadramento_beneficiario}</SelectItem>
                    )}
                    {ENQUADRAMENTO_OPCOES.map((o) => (<SelectItem key={o} value={o}>{o}</SelectItem>))}
                  </SelectContent>
                </Select>
              </div>
              <div id="campo-enquadramento_confirmado">
                <Label>Enquadramento confirmado</Label>
                <Select
                  value={form.enquadramento_confirmado === null ? NULO : String(form.enquadramento_confirmado)}
                  onValueChange={(v) => set("enquadramento_confirmado", v === NULO ? null : v === "true")}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NULO}>Não informado</SelectItem>
                    <SelectItem value="true">Sim</SelectItem>
                    <SelectItem value="false">Não</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Observação do beneficiário</Label>
              <Textarea value={form.observacao_beneficiario} onChange={(e) => set("observacao_beneficiario", e.target.value)} rows={2} />
            </div>
          </CardContent>
        </Card>

        {/* Informações Geográficas */}
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-sm">Informações Geográficas</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div id="campo-tipo_coordenada">
                <Label htmlFor="tipo-coordenada">Tipo de coordenada *</Label>
                <Select value={form.tipo_coordenada || NULO} onValueChange={(v) => set("tipo_coordenada", v === NULO ? "" : v)}>
                  <SelectTrigger id="tipo-coordenada" aria-required="true" aria-invalid={!!erroCoordenadas && !form.tipo_coordenada}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NULO}>Não informado</SelectItem>
                    <SelectItem value="utm">UTM</SelectItem>
                    <SelectItem value="graus_decimais">Graus decimais</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div id="campo-coordenadas_conferidas">
                <Label>Coordenadas conferidas</Label>
                <Select
                  value={form.coordenadas_conferidas === null ? NULO : String(form.coordenadas_conferidas)}
                  onValueChange={(v) => set("coordenadas_conferidas", v === NULO ? null : v === "true")}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NULO}>Não informado</SelectItem>
                    <SelectItem value="true">Sim</SelectItem>
                    <SelectItem value="false">Não</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {(() => {
                const utm = form.tipo_coordenada === "utm";
                const graus = form.tipo_coordenada === "graus_decimais";
                const calc = "bg-muted/50";
                const linhaGraus = (
                  <>
                    <div><Label htmlFor="coordenada-x">Coordenada X{graus ? "" : " (graus decimais)"}</Label><Input id="coordenada-x" readOnly={utm} className={utm ? calc : undefined} value={form.coordenada_x_solicitacao} onChange={(e) => set("coordenada_x_solicitacao", e.target.value)} inputMode="decimal" /></div>
                    <div><Label htmlFor="coordenada-y">Coordenada Y{graus ? "" : " (graus decimais)"}</Label><Input id="coordenada-y" readOnly={utm} className={utm ? calc : undefined} value={form.coordenada_y_solicitacao} onChange={(e) => set("coordenada_y_solicitacao", e.target.value)} inputMode="decimal" /></div>
                  </>
                );
                const linhaUtm = (
                  <>
                    <div><Label htmlFor="coordenada-x-utm">Coordenada X (UTM)</Label><Input id="coordenada-x-utm" readOnly={!utm} className={!utm ? calc : undefined} value={form.coordenada_x_utm} onChange={(e) => set("coordenada_x_utm", e.target.value)} inputMode="decimal" /></div>
                    <div><Label htmlFor="coordenada-y-utm">Coordenada Y (UTM)</Label><Input id="coordenada-y-utm" readOnly={!utm} className={!utm ? calc : undefined} value={form.coordenada_y_utm} onChange={(e) => set("coordenada_y_utm", e.target.value)} inputMode="decimal" /></div>
                  </>
                );
                const linhaFuso = (
                  <>
                    <div><Label htmlFor="fuso-utm">Fuso UTM{utm ? " *" : ""}</Label><Input id="fuso-utm" readOnly={!utm} className={!utm ? calc : undefined} type="number" min={1} max={60} step={1} value={form.fuso_utm} onChange={(e) => set("fuso_utm", e.target.value)} inputMode="numeric" /></div>
                    <div>
                      <Label htmlFor="hemisferio-utm">Hemisfério UTM{utm ? " *" : ""}</Label>
                      <Select disabled={!utm} value={form.hemisferio_utm || NULO} onValueChange={(v) => set("hemisferio_utm", v === NULO ? "" : v)}>
                        <SelectTrigger id="hemisferio-utm"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NULO}>Não informado</SelectItem>
                          <SelectItem value="N">N</SelectItem>
                          <SelectItem value="S">S</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </>
                );
                return utm ? <>{linhaUtm}{linhaFuso}{linhaGraus}</> : <>{linhaGraus}{linhaUtm}{linhaFuso}</>;
              })()}
              <div className="col-span-2 -mt-1">
                <Button type="button" variant="secondary" size="sm" className="h-7 text-xs" onClick={importarCoordPrio} disabled={buscandoCoordPrio}>
                  {buscandoCoordPrio ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Download className="mr-1.5 h-3.5 w-3.5" />}Usar coordenadas do Prioritário
                </Button>
                <Dialog open={!!opcoesCoordPrio} onOpenChange={(o) => !o && setOpcoesCoordPrio(null)}>
                  <DialogContent className="max-w-lg">
                    <DialogHeader>
                      <DialogTitle>Escolha a coordenada</DialogTitle>
                      <DialogDescription>Este cliente aparece mais de uma vez no Prioritário. Qual coordenada deseja usar?</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-2 max-h-[60vh] overflow-y-auto">
                      {opcoesCoordPrio?.map((r) => (
                        <button key={r.id} type="button" onClick={() => aplicarCoordPrio(r)} className="w-full rounded-md border p-3 text-left text-xs hover:bg-muted">
                          <div className="font-medium">{r.tranche ?? "Sem tranche"}{r.municipio ? ` · ${r.municipio}` : ""}</div>
                          {r.endereco && <div className="text-muted-foreground">{r.endereco}</div>}
                          <div className="mt-1 font-mono">{r.latitude}, {r.longitude}</div>
                        </button>
                      ))}
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
              <div className="col-span-2 flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => abrirCoordenadas("earth")}>
                  <Globe className="mr-2 h-4 w-4" />Abrir no Google Earth
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => abrirCoordenadas("maps")}>
                  <MapPin className="mr-2 h-4 w-4" />Abrir no Google Maps
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={consultarMunicipio}
                  disabled={consultandoMunicipio}
                >
                  {consultandoMunicipio ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <MapPin className="mr-2 h-4 w-4" />}
                  Consultar município
                </Button>
              </div>
              {erroCoordenadas && <p role="alert" className="col-span-2 text-sm text-destructive">{erroCoordenadas}</p>}
              <div className="col-span-2">
                <Label>Prévia no mapa</Label>
                <MapaPreviaCoordenada
                  onSelecionar={({ lat, lon }) => setForm((prev) => {
                    const graus = { coordenada_x_solicitacao: lat.toFixed(6), coordenada_y_solicitacao: lon.toFixed(6) };
                    const utm = converterCoordenadas({ ...prev, ...graus, tipo_coordenada: "graus_decimais" }) ?? {};
                    return { ...prev, ...graus, ...utm };
                  })}
                  ponto={form.coordenada_x_solicitacao && form.coordenada_y_solicitacao ? { lat: Number(String(form.coordenada_x_solicitacao).replace(",", ".")), lon: Number(String(form.coordenada_y_solicitacao).replace(",", ".")) } : null}
                  prioritario={coordPrioritario && coordPrioritario.latitude != null && coordPrioritario.longitude != null ? { lat: Number(String(coordPrioritario.latitude).replace(",", ".")), lon: Number(String(coordPrioritario.longitude).replace(",", ".")) } : null}
                />
              </div>
              <div id="campo-validacao_municipio">
                <Label>Validação do município</Label>
                <Select
                  value={form.validacao_municipio ?? NULO}
                  onValueChange={(v) => set("validacao_municipio", v === NULO ? null : (v as TriState))}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NULO}>Não informado</SelectItem>
                    <SelectItem value="conforme">Conforme</SelectItem>
                    <SelectItem value="nao_conforme">Não conforme</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Municipio Validado</Label><Input value={form.nome_municipio_validado} onChange={(e) => set("nome_municipio_validado", e.target.value)} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Distância prevista (m)</Label><CopyableInput value={form.distancia_prevista_m} /></div>
              <div>
                <Label>Coordenadas do Prioritário</Label>
                <CopyableInput value={coordPrioritario === undefined ? "Carregando..." : coordPrioritario && coordPrioritario.latitude != null && coordPrioritario.longitude != null ? `${fmtCoord(coordPrioritario.latitude as string)},${fmtCoord(coordPrioritario.longitude as string)}` : "Não encontrado"} />
              </div>
              <div className="col-span-2 flex flex-wrap items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={calcularDistanciaPrioritario}>
                  <MapPin className="h-4 w-4 mr-1" />Ver distância até o Prioritário
                </Button>
                {distanciaPrioritario && <Badge variant="secondary">Distância: {distanciaPrioritario}</Badge>}
              </div>
              <div>
                <Label>TXT gerado</Label>
                <Select value={form.txt_gerado || NULO} onValueChange={(v) => set("txt_gerado", v === NULO ? "" : v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NULO}>Não informado</SelectItem>
                    <SelectItem value="Sim">Sim</SelectItem>
                    <SelectItem value="Não">Não</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Observação das coordenadas</Label>
              <Textarea value={form.observacao_coordenadas} onChange={(e) => set("observacao_coordenadas", e.target.value)} rows={2} />
            </div>
            <div>
              <Label>Observação do município</Label>
              <Textarea value={form.observacao_municipio} onChange={(e) => set("observacao_municipio", e.target.value)} rows={2} />
            </div>
          </CardContent>
        </Card>

        {/* Informações Técnicas */}
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-sm">Informações Técnicas</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Orçamento estimado (R$)</Label><Input value={form.orcamento_estimado} onChange={(e) => set("orcamento_estimado", e.target.value)} inputMode="decimal" placeholder="0,00" /></div>
              <div>
                <Label>Nº Obra</Label>
                {rotaObra(dados.id_obra) ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full justify-between font-mono"
                    title="Abrir a tela desta obra"
                    onClick={() => {
                      const rota = rotaObra(dados.id_obra);
                      if (rota) navigate(rota);
                    }}
                  >
                    <span className="truncate">{dados.num_obra ?? dados.id_obra}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </Button>
                ) : (
                  <CopyableInput value={dados.num_obra} />
                )}
              </div>
              <div><Label>Tipo de atendimento</Label><CopyableInput value={form.tipo_atendimento} /></div>
              <div><Label>Tranche</Label><CopyableInput value={trancheAtual ?? "Sem tranche"} /></div>
            </div>
            
            <div>
              <Label>Observação técnica</Label>
              <Textarea value={form.observacao_tecnica} onChange={(e) => set("observacao_tecnica", e.target.value)} rows={2} />
            </div>
            <Separator />
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Tipo de comunidade</Label><Input value={form.tipo_comunidade} onChange={(e) => set("tipo_comunidade", e.target.value)} /></div>
              <div><Label>Nome da comunidade</Label><Input value={form.nome_comunidade} onChange={(e) => set("nome_comunidade", e.target.value)} /></div>
              <div id="campo-comunidade_validada">
                <Label>Comunidade validada</Label>
                <Select
                  value={form.comunidade_validada === null ? NULO : String(form.comunidade_validada)}
                  onValueChange={(v) => set("comunidade_validada", v === NULO ? null : v === "true")}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NULO}>Não informado</SelectItem>
                    <SelectItem value="true">Sim</SelectItem>
                    <SelectItem value="false">Não</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Observação da comunidade</Label>
              <Textarea value={form.observacao_comunidade} onChange={(e) => set("observacao_comunidade", e.target.value)} rows={2} />
            </div>
          </CardContent>
        </Card>

        {/* Dados da Unidade Consumidora */}
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-sm">Dados da Unidade Consumidora</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Nome da unidade consumidora</Label><CopyableInput value={form.nome_unidade_consumidora} /></div>
              <div id="campo-nome_consumidor_validado">
                <Label>Nome do consumidor validado</Label>
                <Select
                  value={form.nome_consumidor_validado === null ? NULO : String(form.nome_consumidor_validado)}
                  onValueChange={(v) => set("nome_consumidor_validado", v === NULO ? null : v === "true")}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NULO}>Não informado</SelectItem>
                    <SelectItem value="true">Sim</SelectItem>
                    <SelectItem value="false">Não</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Número da UC</Label><CopyableInput value={form.numero_uc} /></div>
              <div><Label>Data de ligação</Label><CopyableInput value={form.data_ligacao} /></div>
              <div><Label>Latitude da UC (X UTM 22S)</Label><Input value={form.latitude_uc} onChange={(e) => set("latitude_uc", e.target.value)} inputMode="decimal" placeholder="Ex.: 816948" /></div>
              <div><Label>Longitude da UC (Y UTM 22S)</Label><Input value={form.longitude_uc} onChange={(e) => set("longitude_uc", e.target.value)} inputMode="decimal" placeholder="Ex.: 9356800" /></div>
              <div><Label>Distância cadastro/ligação (m)</Label><Input value={form.distancia_cadastro_ligacao_m} onChange={(e) => set("distancia_cadastro_ligacao_m", e.target.value)} inputMode="decimal" />
                <Button type="button" variant="outline" size="sm" className="mt-2" onClick={calcularDistanciaUc}><MapPin className="h-4 w-4 mr-1" />Calcular distância da UC</Button>
              </div>
              <div><Label>Crítica de distância</Label><CopyableInput value={form.critica_distancia} /></div>
              <div><Label htmlFor="num_padrao">Padrão</Label><Input id="num_padrao" value={form.num_padrao} onChange={(e) => {const apenasNumeros = e.target.value.replace(/\D/g, "");set("num_padrao", apenasNumeros);}} inputMode="numeric"placeholder="0"/></div>
              <div><Label htmlFor="num_kit">Kit</Label><Input id="num_kit" value={form.num_kit} onChange={(e) => {const apenasNumeros = e.target.value.replace(/\D/g, ""); set("num_kit", apenasNumeros);}} inputMode="numeric" placeholder="0"/></div>
            </div>
            <div>
              <Label>Observação da unidade consumidora</Label>
              <Textarea value={form.observacao_unidade_consumidora} onChange={(e) => set("observacao_unidade_consumidora", e.target.value)} rows={2} />
            </div>
          </CardContent>
        </Card>

        {/* Resultado da Análise */}
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-sm">Resultado da Análise</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div id="campo-resultado_analise">
              <Label>Resultado</Label>
              <Select
                value={form.resultado_analise ?? NULO}
                onValueChange={(v) => set("resultado_analise", v === NULO ? null : (v as Resultado))}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NULO}>Não informado</SelectItem>
                  <SelectItem value={RESULTADO_ENBPAR}>Cadastrar EnbPar</SelectItem>
                  <SelectItem value="aprovado">Aprovado</SelectItem>
                  <SelectItem value="reprovado">Reprovado</SelectItem>
                  <SelectItem value="pendente_complementacao">Pendente de complementação</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Observações finais</Label>
              <Textarea value={form.observacoes_finais} onChange={(e) => set("observacoes_finais", e.target.value)} rows={3} />
            </div>
          </CardContent>
        </Card>

        {/* Responsáveis */}
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-sm">Responsáveis</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div id="campo-analista">
              <Label>Analista responsável</Label>
              <Select
                value={form.analista_responsavel_id || NULO}
                onValueChange={(v) => set("analista_responsavel_id", v === NULO ? "" : v)}
              >
                <SelectTrigger><SelectValue placeholder="Selecione o analista" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NULO}>Não informado</SelectItem>
                  {(analistas.data ?? []).map((p) => (
                    <SelectItem key={p.user_id} value={p.user_id}>
                      {p.full_name || p.username || p.user_id}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div id="campo-data_analise">
              <Label>Data da análise</Label>
              <Input type="date" value={form.data_analise} onChange={(e) => set("data_analise", e.target.value)} />
            </div>
            <div>
              <Label>Status da análise</Label>
              <CopyableInput value={analise.data?.status_analise ?? "rascunho"} />
            </div>
          </CardContent>
        </Card>

        {/* Status da Validação */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3"><CardTitle className="text-sm">Status da Validação</CardTitle></CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {indicadores.map((ind) => (
              <div
                key={ind.label}
                className={`flex items-center gap-2 rounded-md border p-2 ${
                  ind.valor === true
                    ? "border-green-500/40 bg-green-500/10 text-green-700 dark:text-green-400"
                    : ind.valor === false
                      ? "border-destructive/40 bg-destructive/10 text-destructive"
                      : "border-border bg-muted/40 text-muted-foreground"
                }`}
              >
                {ind.valor === true ? <CheckCircle2 className="h-4 w-4" /> : ind.valor === false ? <XCircle className="h-4 w-4" /> : <MinusCircle className="h-4 w-4" />}
                <span>{ind.label}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap justify-end gap-2 pb-8">{renderBotoesAcao(false)}</div>

      <AlertDialog open={sairOpen} onOpenChange={setSairOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sair sem salvar?</AlertDialogTitle>
            <AlertDialogDescription>
              Há alterações não salvas nesta análise. Se sair agora, elas serão perdidas.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Permanecer na tela</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => { setDirty(false); setSairOpen(false); navigate(-1); }}
            >
              Sair sem salvar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Concluir análise da OS {dados.num_os}?</AlertDialogTitle>
            <AlertDialogDescription>
              A análise será registrada como concluída. Confirme se todas as informações estão corretas.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setConfirmOpen(false);
                void executarSalvamento(true);
              }}
            >
              Concluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>

      </AlertDialog>
    </div>
  );
}
