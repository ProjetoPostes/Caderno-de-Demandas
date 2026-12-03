import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, CalendarClock, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useDemandas } from "@/hooks/useDemandas";
import { contarPrazos } from "@/lib/alertaPrazoDemandas";

const CHAVE_DISPENSA = "demandas:alerta-dispensado";
const CHAVE_TOAST = "demandas:alerta-toast";

export function AlertaPrazoDemandas() {
  const { user } = useAuth();
  const { data } = useDemandas();
  const navigate = useNavigate();
  const { vencidas, hoje } = user ? contarPrazos(data, user.id) : { vencidas: 0, hoje: 0 };
  const assinatura = `${vencidas}-${hoje}`;
  const [dispensado, setDispensado] = useState(() => sessionStorage.getItem(CHAVE_DISPENSA));

  useEffect(() => {
    if (vencidas + hoje === 0 || sessionStorage.getItem(CHAVE_TOAST)) return;
    sessionStorage.setItem(CHAVE_TOAST, "1");
    toast.warning("Você tem demandas com prazo expirando", {
      description: `${vencidas} vencida(s) e ${hoje} vencendo hoje.`,
    });
  }, [vencidas, hoje]);

  if (vencidas + hoje === 0 || dispensado === assinatura) return null;

  const critico = vencidas > 0;
  const Icone = critico ? AlertTriangle : CalendarClock;
  const partes = [
    vencidas > 0 && `${vencidas} demanda${vencidas > 1 ? "s" : ""} com prazo vencido`,
    hoje > 0 && `${hoje} vence${hoje > 1 ? "m" : ""} hoje`,
  ].filter(Boolean).join(" e ");

  return (
    <div
      role="alert"
      className={`flex items-center gap-3 border-b px-4 py-2 text-sm sticky top-14 z-10 ${
        critico
          ? "bg-destructive/10 border-destructive/30 text-destructive"
          : "bg-amber-100 border-amber-300 text-amber-900"
      }`}
    >
      <Icone className="h-4 w-4 shrink-0" />
      <span className="flex-1 font-medium">Atenção: você tem {partes}.</span>
      <Button size="sm" variant={critico ? "destructive" : "outline"} className="h-7"
        onClick={() => navigate("/tratativas/minhas-demandas")}>
        Ver minhas demandas
      </Button>
      <Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Dispensar aviso"
        onClick={() => { sessionStorage.setItem(CHAVE_DISPENSA, assinatura); setDispensado(assinatura); }}>
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}
