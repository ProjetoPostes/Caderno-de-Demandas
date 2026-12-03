import { cn } from "@/lib/utils";
import { useMemo, useState } from "react";
import { ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { alternarValorDoFiltro, valoresDoFiltro, type ValorFiltro } from "@/lib/filtrosMulti";
import type { OpcaoColuna } from "@/lib/valoresColuna";

interface Props {
  label: string;
  opcoes: OpcaoColuna[];
  valor?: ValorFiltro;
  onChange: (valores: string[]) => void;
  carregando?: boolean;
  className?: string;
}

/** Filtro de coluna com mais de uma opção marcada ao mesmo tempo. */
export function MultiSelectFilter({ label, opcoes, valor, onChange, carregando, className }: Props) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const selecionados = valoresDoFiltro(valor);

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return termo ? opcoes.filter((o) => o.label.toLowerCase().includes(termo)) : opcoes;
  }, [opcoes, busca]);

  const rotulo = selecionados.length === 0
    ? label
    : selecionados.length === 1
      ? (opcoes.find((o) => o.value === selecionados[0])?.label ?? selecionados[0])
      : `${label}: ${selecionados.length} selecionados`;

  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn("h-8 w-full justify-between gap-1 px-2 text-xs font-normal", className)}
          aria-label={label}
        >
          <span className={selecionados.length === 0 ? "truncate text-muted-foreground" : "truncate"}>
            {rotulo}
          </span>
          <ChevronsUpDown className="h-3 w-3 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0" align="start">
        <div className="flex items-center justify-between gap-2 border-b px-2 py-1.5">
          <span className="truncate text-xs font-medium">{label}</span>
          {selecionados.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs"
              onClick={() => onChange([])}
            >
              Limpar
            </Button>
          )}
        </div>
        {opcoes.length > 6 && (
          <div className="border-b p-2">
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar opção..."
              className="h-7 text-xs"
              aria-label={`Buscar opção em ${label}`}
            />
          </div>
        )}
        <ScrollArea className="max-h-60">
          <div className="p-1">
            {carregando && <p className="px-2 py-1 text-xs text-muted-foreground">Carregando opções...</p>}
            {!carregando && visiveis.length === 0 && (
              <p className="px-2 py-1 text-xs text-muted-foreground">Nenhuma opção encontrada</p>
            )}
            {visiveis.map((opcao) => {
              const marcado = selecionados.includes(opcao.value);
              return (
                <label
                  key={opcao.value}
                  className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs hover:bg-accent"
                >
                  <Checkbox
                    checked={marcado}
                    onCheckedChange={() => onChange(alternarValorDoFiltro(selecionados, opcao.value))}
                    aria-label={`${label}: ${opcao.label}`}
                  />
                  <span className="truncate">{opcao.label}</span>
                </label>
              );
            })}
          </div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
