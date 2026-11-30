import { useRef, useState } from "react";
import { Leaf, Monitor, Moon, MoonStar, Sun, Waves, Palette, Snowflake, Flower2, Trees, ShieldCheck, Heart } from "lucide-react";
import { AppearanceDialog } from "@/components/AppearanceDialog";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { CHAVE_TEMAS_EXTRAS, ehTemaExtra, registrarClique } from "@/lib/temasExtras";

export function ThemeToggle() {
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const { setTheme, theme, resolvedTheme } = useTheme();
  const [extras, setExtras] = useState(() => {
    try { return localStorage.getItem(CHAVE_TEMAS_EXTRAS) === "1"; } catch { return false; }
  });
  const cliques = useRef<number[]>([]);
  const extrasVisiveis = extras || ehTemaExtra(theme);

  const definirExtras = (ativo: boolean) => {
    setExtras(ativo);
    try { ativo ? localStorage.setItem(CHAVE_TEMAS_EXTRAS, "1") : localStorage.removeItem(CHAVE_TEMAS_EXTRAS); } catch { /* ignora */ }
  };

  const cliquePersonalizar = (e: Event) => {
    const r = registrarClique(cliques.current, Date.now());
    cliques.current = r.cliques;
    if (r.desbloqueia && !extrasVisiveis) {
      e.preventDefault();
      definirExtras(true);
      return;
    }
    if (r.cliques.length > 1 || r.desbloqueia) { e.preventDefault(); return; }
    // primeiro clique: aguarda possível sequência antes de abrir o diálogo
    e.preventDefault();
    window.setTimeout(() => {
      if (cliques.current.length === 1) { cliques.current = []; setAppearanceOpen(true); }
    }, 450);
  };

  const ocultarExtras = () => {
    if (ehTemaExtra(theme)) setTheme("light");
    definirExtras(false);
  };

  const ThemeIcon = theme === "floresta" ? Heart : theme === "botanico" ? Trees : theme === "lavanda" ? Flower2 : theme === "artico" ? Snowflake : theme === "oceano" ? Waves : theme === "holst" ? MoonStar : resolvedTheme === "dark" ? Moon : Sun;

  return (
    <>
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" title="Alternar tema">
          <ThemeIcon className="h-5 w-5" />
          <span className="sr-only">Alternar tema</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
          <DropdownMenuRadioItem value="light" className="gap-2">
            <Sun className="h-4 w-4" /> Claro
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark" className="gap-2">
            <Moon className="h-4 w-4" /> Escuro
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="oceano" className="gap-2">
            <Waves className="h-4 w-4" /> Oceano
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="artico" className="gap-2">
            <Snowflake className="h-4 w-4" /> Ártico
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system" className="gap-2">
            <Monitor className="h-4 w-4" /> Sistema
          </DropdownMenuRadioItem>
          {extrasVisiveis && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuRadioItem value="lavanda" className="gap-2">
                <Flower2 className="h-4 w-4" /> Lavanda
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="holst" className="gap-2">
                <MoonStar className="h-4 w-4" /> Purple Rain
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="floresta" className="gap-2">
                <Heart className="h-4 w-4" /> Floresta
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="botanico" className="gap-2">
                <Trees className="h-4 w-4" /> Botanico
              </DropdownMenuRadioItem>
            </>
          )}
        </DropdownMenuRadioGroup>
        {extrasVisiveis && (
          <DropdownMenuItem className="gap-2" onSelect={ocultarExtras}>
            <ShieldCheck className="h-4 w-4" /> Ocultar temas extras
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem className="gap-2" onSelect={cliquePersonalizar}>
          <Palette className="h-4 w-4" /> Personalizar cores
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <AppearanceDialog open={appearanceOpen} onOpenChange={setAppearanceOpen} />
    </>
  );
}
