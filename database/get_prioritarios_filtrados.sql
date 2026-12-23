-- get_prioritarios_filtrados: uma única seleção para a lista, a exportação XLSX
-- e os cards da tela de Prioritários. Filtra antes de paginar e de contar.
-- Roda com as permissões de quem chama (as regras de acesso das tabelas continuam valendo).
CREATE OR REPLACE FUNCTION public.get_prioritarios_filtrados(
  p_busca text DEFAULT NULL,
  p_busca_cpf text DEFAULT NULL,
  p_cpf text DEFAULT NULL,
  p_num_obra text DEFAULT NULL,
  p_filtros jsonb DEFAULT '{}'::jsonb,
  p_preenchimento jsonb DEFAULT '{}'::jsonb,
  p_ordem text DEFAULT 'nome',
  p_direcao text DEFAULT 'asc',
  p_pagina integer DEFAULT 1,
  p_tamanho integer DEFAULT 20
)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SECURITY INVOKER
 SET search_path TO 'public'
AS $function$
WITH parametros AS (
  SELECT
    nullif(btrim(p_busca), '') AS busca,
    nullif(btrim(p_busca_cpf), '') AS busca_cpf,
    nullif(btrim(p_cpf), '') AS cpf,
    regexp_replace(regexp_replace(coalesce(p_cpf, ''), '\D', '', 'g'), '^0+(?=\d)', '') AS cpf_digitos,
    nullif(btrim(p_num_obra), '') AS num_obra,
    coalesce(p_filtros, '{}'::jsonb) AS filtros,
    coalesce(p_preenchimento, '{}'::jsonb) AS preenchimento,
    coalesce(nullif(btrim(p_ordem), ''), 'nome') AS ordem,
    lower(coalesce(p_direcao, 'asc')) <> 'desc' AS crescente,
    greatest(coalesce(p_pagina, 1), 1) AS pagina,
    least(greatest(coalesce(p_tamanho, 20), 1), 1000) AS tamanho
),
base AS (
  SELECT
    p.id,
    p.id_cliente,
    p.nome,
    p.cpf_corrigido,
    p.observacao,
    -- CPF só com dígitos e sem zeros à esquerda, para comparar com o que foi digitado
    regexp_replace(regexp_replace(coalesce(p.cpf_corrigido, ''), '\D', '', 'g'), '^0+(?=\d)', '') AS cpf_digitos,
    to_jsonb(p) AS j
  FROM public.prioritario p
),
filtrados AS MATERIALIZED (
  SELECT b.id, b.j
  FROM base b
  CROSS JOIN parametros a
  WHERE
    -- Busca livre: nome, CPF (com ou sem pontuação) e observação
    (
      a.busca IS NULL
      OR b.nome ILIKE '%' || a.busca || '%'
      OR b.cpf_corrigido ILIKE '%' || a.busca || '%'
      OR b.observacao ILIKE '%' || a.busca || '%'
      OR (a.busca_cpf IS NOT NULL AND b.cpf_digitos LIKE '%' || a.busca_cpf || '%')
    )
    -- Filtro de CPF: ignora pontuação e zeros à esquerda
    AND (
      a.cpf IS NULL
      OR CASE
           WHEN a.cpf_digitos <> '' THEN b.cpf_digitos <> '' AND b.cpf_digitos = a.cpf_digitos
           ELSE b.cpf_corrigido = a.cpf
         END
    )
    -- Filtro de obra: clientes das OSs ativas da obra; CPF só quando o prioritário não tem cliente vinculado
    AND (
      a.num_obra IS NULL
      OR EXISTS (
        SELECT 1
        FROM public.caderno c
        JOIN public.obra o ON o.id_obra = c.id_obra
        LEFT JOIN public.cliente cl ON cl.id_cliente = c.id_cliente
        CROSS JOIN LATERAL (SELECT regexp_replace(coalesce(cl.cpf, ''), '\D', '', 'g') AS d) dig
        WHERE c.deleted_at IS NULL
          AND o.num_obra::text = a.num_obra
          AND (
            c.id_cliente = b.id_cliente
            OR (
              b.id_cliente IS NULL
              AND nullif(btrim(cl.cpf), '') IS NOT NULL
              AND b.cpf_corrigido IN (
                btrim(cl.cpf),
                CASE WHEN length(dig.d) = 11 THEN dig.d END,
                CASE WHEN length(dig.d) = 11
                  THEN substr(dig.d, 1, 3) || '.' || substr(dig.d, 4, 3) || '.' || substr(dig.d, 7, 3) || '-' || substr(dig.d, 10, 2)
                END
              )
            )
          )
      )
    )
    -- Filtros de coluna: { "campo": { "valores": ["a", "b"], "nulo": true } }
    AND NOT EXISTS (
      SELECT 1
      FROM jsonb_each(a.filtros) AS fl(campo, regra)
      WHERE NOT coalesce(
        (coalesce((fl.regra ->> 'nulo')::boolean, false) AND b.j ->> fl.campo IS NULL)
        OR (b.j ->> fl.campo) = ANY (
          ARRAY(SELECT jsonb_array_elements_text(coalesce(fl.regra -> 'valores', '[]'::jsonb)))
        ),
        false
      )
    )
    -- Preenchimento: { "campo": "vazio" | "preenchido" } (vazio = nulo ou texto vazio)
    AND NOT EXISTS (
      SELECT 1
      FROM jsonb_each_text(a.preenchimento) AS pr(campo, modo)
      WHERE CASE pr.modo
              WHEN 'vazio' THEN nullif(b.j ->> pr.campo, '') IS NOT NULL
              WHEN 'preenchido' THEN nullif(b.j ->> pr.campo, '') IS NULL
              ELSE false
            END
    )
),
ordenados AS (
  SELECT
    f.j,
    row_number() OVER (
      ORDER BY
        CASE WHEN a.crescente THEN nullif(f.j -> a.ordem, 'null'::jsonb) END ASC NULLS LAST,
        CASE WHEN NOT a.crescente THEN nullif(f.j -> a.ordem, 'null'::jsonb) END DESC NULLS FIRST,
        f.id ASC
    ) AS posicao
  FROM filtrados f
  CROSS JOIN parametros a
)
SELECT jsonb_build_object(
  'total', (SELECT count(*) FROM filtrados),
  'com_tranche', (SELECT count(*) FROM filtrados f WHERE f.j ->> 'tranche' IS NOT NULL),
  'check_po', (SELECT count(*) FROM filtrados f WHERE nullif(f.j ->> 'check_po', '') IS NOT NULL),
  'impedimento', (SELECT count(*) FROM filtrados f WHERE nullif(f.j ->> 'motivo_impedimento', '') IS NOT NULL),
  'rows', coalesce((
    SELECT jsonb_agg(o.j ORDER BY o.posicao)
    FROM ordenados o
    CROSS JOIN parametros a
    WHERE o.posicao > (a.pagina - 1) * a.tamanho
      AND o.posicao <= a.pagina * a.tamanho
  ), '[]'::jsonb)
);
$function$;

REVOKE ALL ON FUNCTION public.get_prioritarios_filtrados(text, text, text, text, jsonb, jsonb, text, text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_prioritarios_filtrados(text, text, text, text, jsonb, jsonb, text, text, integer, integer) TO authenticated;

NOTIFY pgrst, 'reload schema';
