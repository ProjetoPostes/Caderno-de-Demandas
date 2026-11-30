/** Números de obra listados em "**Obras para tratativa:**". */
export const extractNumObras = (descricao: string): string[] => {
  const match = descricao.match(/\*{0,2}Obras? para tratativa:\*{0,2}\s*([^\n]+)/i);
  if (!match) return [];
  return match[1].split(",").map((n) => n.trim()).filter(Boolean);
};
