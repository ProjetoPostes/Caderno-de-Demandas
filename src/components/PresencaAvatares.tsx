import { Pencil } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { usePresenca } from "@/hooks/usePresenca";
import { useAvatarUrls } from "@/hooks/useAvatarUrl";
import { cn } from "@/lib/utils";

const iniciais = (n: string) => n.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";

export function PresencaAvatares({ canal, editando, className }: { canal: string | null; editando: boolean; className?: string }) {
  const outros = usePresenca(canal, editando);
  const visiveis = outros.slice(0, 4);
  const avatarUrls = useAvatarUrls(visiveis.map((o) => o.avatarUrl));
  if (!outros.length) return null;
  const editores = outros.filter((o) => o.editando);
  return (
    <TooltipProvider delayDuration={150}>
      <div className={cn("flex items-center gap-2", className)} data-testid="presenca-avatares">
        <div className="flex -space-x-2">
          {visiveis.map((o) => (
            <Tooltip key={o.userId}>
              <TooltipTrigger asChild>
                <div className="relative h-7 w-7">
                  <Avatar className="h-7 w-7 border-2 border-background">
                    <AvatarImage src={o.avatarUrl ? avatarUrls[o.avatarUrl] : undefined} alt={o.nome} className="object-cover" />
                    <AvatarFallback className="bg-secondary text-[10px] font-semibold text-secondary-foreground">
                      {iniciais(o.nome)}
                    </AvatarFallback>
                  </Avatar>
                  <span className={cn("absolute -bottom-0.5 -right-0.5 flex h-3 w-3 items-center justify-center rounded-full border border-background", o.editando ? "animate-pulse bg-amber-500" : "bg-emerald-500")}>
                    {o.editando && <Pencil className="h-1.5 w-1.5 text-white" />}
                  </span>
                </div>
              </TooltipTrigger>
              <TooltipContent><p className="font-medium">{o.nome}</p><p className="text-xs text-muted-foreground">{o.editando ? "Alterando dados agora" : "Visualizando agora"}</p></TooltipContent>
            </Tooltip>
          ))}
          {outros.length > 4 && <div className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-background bg-muted text-[10px] font-semibold">+{outros.length - 4}</div>}
        </div>
        {editores.length > 0 && (
          <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs text-amber-800">
            {editores.length === 1 ? `${editores[0].nome.split(" ")[0]} está editando esta tela` : `${editores.length} pessoas estão editando esta tela`}
          </span>
        )}
      </div>
    </TooltipProvider>
  );
}
