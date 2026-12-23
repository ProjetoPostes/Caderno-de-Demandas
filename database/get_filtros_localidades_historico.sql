-- Opções dos filtros das telas Localidades e Histórico OS, calculadas no banco.
-- Somente leitura: devolvem os valores distintos (sem nulos e sem vazios) de cada coluna.
-- SECURITY INVOKER: valem as regras de acesso (RLS) de quem está logado.

CREATE OR REPLACE FUNCTION public.get_filtros_localidades()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'cod_lcd',  COALESCE((SELECT jsonb_agg(v ORDER BY v) FROM (SELECT DISTINCT l.cod_lcd::text  AS v FROM public.localidade l WHERE l.cod_lcd  IS NOT NULL AND l.cod_lcd::text  <> '') t), '[]'::jsonb),
    'nome_lcd', COALESCE((SELECT jsonb_agg(v ORDER BY v) FROM (SELECT DISTINCT l.nome_lcd::text AS v FROM public.localidade l WHERE l.nome_lcd IS NOT NULL AND l.nome_lcd::text <> '') t), '[]'::jsonb),
    'regional', COALESCE((SELECT jsonb_agg(v ORDER BY v) FROM (SELECT DISTINCT l.regional::text AS v FROM public.localidade l WHERE l.regional IS NOT NULL AND l.regional::text <> '') t), '[]'::jsonb)
  );
$$;

CREATE OR REPLACE FUNCTION public.get_filtros_historico_os()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'campo',     COALESCE((SELECT jsonb_agg(v ORDER BY v) FROM (SELECT DISTINCT h.campo::text     AS v FROM public.historico_os h WHERE h.campo     IS NOT NULL AND h.campo::text     <> '') t), '[]'::jsonb),
    'valor_new', COALESCE((SELECT jsonb_agg(v ORDER BY v) FROM (SELECT DISTINCT h.valor_new::text AS v FROM public.historico_os h WHERE h.valor_new IS NOT NULL AND h.valor_new::text <> '') t), '[]'::jsonb)
  );
$$;

REVOKE ALL ON FUNCTION public.get_filtros_localidades() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_filtros_historico_os() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_filtros_localidades() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_filtros_historico_os() TO authenticated;

NOTIFY pgrst, 'reload schema';
