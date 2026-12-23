-- get_obras_filtradas + get_resumo_obras: uma única seleção de obras para a lista,
-- a exportação XLSX e os cards da tela de Obras.
-- Cada filtro aceita uma opção (texto) ou várias (lista); várias Tranches vão em p_filters.tranche.
-- Roda com as permissões de quem chama (as regras de acesso das tabelas continuam valendo).
CREATE OR REPLACE FUNCTION public.get_obras_filtradas(
  p_tranche text DEFAULT NULL,
  p_search text DEFAULT NULL,
  p_filters jsonb DEFAULT '{}'::jsonb,
  p_page integer DEFAULT 1,
  p_page_size integer DEFAULT 20,
  p_sort_field text DEFAULT 'num_obra',
  p_sort_dir text DEFAULT 'asc'
)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SECURITY INVOKER
 SET search_path TO 'public'
AS $function$
WITH parametros AS (
  SELECT
    nullif(btrim(p_search), '') AS busca,
    -- Filtros de texto: contêm o trecho digitado
    CASE WHEN jsonb_typeof(s.f -> 'num_obra') = 'string' THEN nullif(btrim(s.f ->> 'num_obra'), '') END AS num_obra,
    CASE WHEN jsonb_typeof(s.f -> 'ods') = 'string' THEN nullif(btrim(s.f ->> 'ods'), '') END AS ods,
    -- Tranches: o parâmetro próprio e/ou a lista em p_filters.tranche
    ARRAY(
      SELECT btrim(x.t)
      FROM (
        SELECT p_tranche AS t
        UNION ALL
        SELECT s.f ->> 'tranche' WHERE jsonb_typeof(s.f -> 'tranche') = 'string'
        UNION ALL
        SELECT jsonb_array_elements_text(
          CASE WHEN jsonb_typeof(s.f -> 'tranche') = 'array' THEN s.f -> 'tranche' ELSE '[]'::jsonb END
        )
      ) x
      WHERE nullif(btrim(x.t), '') IS NOT NULL
    ) AS tranches,
    s.f - 'tranche' - 'num_obra' - 'ods' AS filtros,
    coalesce(nullif(btrim(p_sort_field), ''), 'num_obra') AS ordem,
    lower(coalesce(p_sort_dir, 'asc')) <> 'desc' AS crescente,
    greatest(coalesce(p_page, 1), 1) AS pagina,
    least(greatest(coalesce(p_page_size, 20), 0), 1000) AS tamanho
  FROM (
    SELECT CASE WHEN jsonb_typeof(p_filters) = 'object' THEN p_filters ELSE '{}'::jsonb END AS f
  ) s
),
filtrados AS MATERIALIZED (
  SELECT o.id_obra, o.valor_orcado, o.valor_realizado, to_jsonb(o) AS j
  FROM public.obra o
  CROSS JOIN parametros a
  WHERE o.deleted_at IS NULL
    -- Busca livre: número da obra ou status
    AND (
      a.busca IS NULL
      OR o.num_obra::text ILIKE '%' || a.busca || '%'
      OR o.status::text ILIKE '%' || a.busca || '%'
    )
    -- Tranche: a obra tem alguma OS ativa em uma das tranches escolhidas
    AND (
      cardinality(a.tranches) = 0
      OR EXISTS (
        SELECT 1
        FROM public.caderno c
        WHERE c.deleted_at IS NULL
          AND c.id_obra = o.id_obra
          AND c.tranche = ANY (a.tranches)
      )
    )
    AND (a.num_obra IS NULL OR o.num_obra::text ILIKE '%' || a.num_obra || '%')
    AND (a.ods IS NULL OR o.ods::text ILIKE '%' || a.ods || '%')
    -- Demais filtros de coluna: valor igual a uma das opções escolhidas
    AND NOT EXISTS (
      SELECT 1
      FROM jsonb_each(a.filtros) AS fl(campo, valor)
      CROSS JOIN LATERAL (
        SELECT ARRAY(
          SELECT v
          FROM jsonb_array_elements_text(
            CASE jsonb_typeof(fl.valor)
              WHEN 'array' THEN fl.valor
              WHEN 'string' THEN jsonb_build_array(btrim(fl.valor #>> '{}'))
              ELSE '[]'::jsonb
            END
          ) AS v
          WHERE btrim(v) <> ''
        ) AS valores
      ) l
      WHERE cardinality(l.valores) > 0
        AND NOT coalesce((to_jsonb(o) ->> fl.campo) = ANY (l.valores), false)
    )
),
ordenados AS (
  SELECT
    f.id_obra,
    f.j,
    row_number() OVER (
      ORDER BY
        CASE WHEN a.crescente THEN nullif(f.j -> a.ordem, 'null'::jsonb) END ASC NULLS LAST,
        CASE WHEN NOT a.crescente THEN nullif(f.j -> a.ordem, 'null'::jsonb) END DESC NULLS LAST,
        f.id_obra ASC
    ) AS posicao
  FROM filtrados f
  CROSS JOIN parametros a
),
totais AS (
  SELECT
    count(*) AS obras,
    coalesce(sum(CASE
      WHEN f.valor_orcado IS NULL THEN 0
      WHEN f.valor_orcado::text ~ '^[0-9]+(\.[0-9]+)?$' THEN f.valor_orcado::text::numeric
      ELSE nullif(regexp_replace(replace(f.valor_orcado::text, ',', '.'), '[^0-9.]', '', 'g'), '')::numeric
    END), 0) AS orcado,
    coalesce(sum(CASE
      WHEN f.valor_realizado IS NULL THEN 0
      WHEN f.valor_realizado::text ~ '^[0-9]+(\.[0-9]+)?$' THEN f.valor_realizado::text::numeric
      ELSE nullif(regexp_replace(replace(f.valor_realizado::text, ',', '.'), '[^0-9.]', '', 'g'), '')::numeric
    END), 0) AS realizado
  FROM filtrados f
)
SELECT jsonb_build_object(
  -- Indica ao app que esta versão aceita várias opções por filtro
  'multi', true,
  'total', t.obras,
  'numero_obras', t.obras,
  -- Todas as OSs ativas das obras filtradas, de qualquer tranche
  'total_os', (
    SELECT count(*)
    FROM public.caderno c
    WHERE c.deleted_at IS NULL
      AND c.id_obra IN (SELECT f.id_obra FROM filtrados f)
  ),
  'valor_orcado', t.orcado,
  'valor_realizado', t.realizado,
  'rows', coalesce((
    SELECT jsonb_agg(
      o.j || jsonb_build_object('qtd_os', (
        SELECT count(*) FROM public.caderno c WHERE c.id_obra = o.id_obra AND c.deleted_at IS NULL
      ))
      ORDER BY o.posicao
    )
    FROM ordenados o
    CROSS JOIN parametros a
    WHERE o.posicao > (a.pagina - 1) * a.tamanho
      AND o.posicao <= a.pagina * a.tamanho
  ), '[]'::jsonb)
)
FROM totais t;
$function$;

-- Os cards usam exatamente a mesma seleção da lista, sem trazer as linhas.
CREATE OR REPLACE FUNCTION public.get_resumo_obras(
  p_tranche text DEFAULT NULL,
  p_search text DEFAULT NULL,
  p_filters jsonb DEFAULT '{}'::jsonb
)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SECURITY INVOKER
 SET search_path TO 'public'
AS $function$
  SELECT public.get_obras_filtradas(p_tranche, p_search, p_filters, 1, 0) - 'rows' - 'total';
$function$;

REVOKE ALL ON FUNCTION public.get_obras_filtradas(text, text, jsonb, integer, integer, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_obras_filtradas(text, text, jsonb, integer, integer, text, text) TO authenticated;
REVOKE ALL ON FUNCTION public.get_resumo_obras(text, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_resumo_obras(text, text, jsonb) TO authenticated;

NOTIFY pgrst, 'reload schema';
