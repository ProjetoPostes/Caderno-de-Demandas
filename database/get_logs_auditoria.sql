-- Logs de Auditoria já com o registro identificado (número da obra ou da OS) e o nome de quem alterou.
-- Só administradores. SECURITY INVOKER: a leitura continua sujeita às políticas das tabelas.
-- O gatilho de auditoria e o record_id não mudam; a tradução é feita só na leitura,
-- por isso vale para logs antigos e novos.

CREATE OR REPLACE FUNCTION public.get_logs_auditoria()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_resultado jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Sem permissão para consultar os logs de auditoria.' USING ERRCODE = '42501';
  END IF;

  WITH logs AS (
    SELECT al.*
    FROM public.audit_logs al
    ORDER BY al.created_at DESC, al.id DESC
    LIMIT 1000
  ),
  -- Logs de análise gravados com o identificador da análise em vez do identificador da OS.
  analises AS (
    SELECT a.id_analise::text AS chave, min(a.id_os::text) AS id_os
    FROM public.analise_os a
    WHERE a.id_analise::text IN (SELECT l.record_id FROM logs l WHERE l.table_name = 'analise_os')
    GROUP BY a.id_analise::text
  ),
  chaves AS (
    SELECT
      l.id,
      CASE
        WHEN l.table_name = 'analise_os'
          THEN COALESCE(an.id_os, l.new_data ->> 'id_os', l.old_data ->> 'id_os', l.record_id)
        WHEN l.table_name = 'caderno'
          THEN COALESCE(l.new_data ->> 'id_os', l.old_data ->> 'id_os', l.record_id)
      END AS chave_os,
      CASE
        WHEN l.table_name = 'obra'
          THEN COALESCE(l.record_id, l.new_data ->> 'id_obra', l.old_data ->> 'id_obra')
        -- Logs antigos do caderno guardavam o identificador da obra.
        WHEN l.table_name = 'caderno' THEN l.record_id
      END AS chave_obra
    FROM logs l
    LEFT JOIN analises an ON l.table_name = 'analise_os' AND an.chave = l.record_id
  ),
  oss AS (
    SELECT c.id_os::text AS chave, min(c.num_os)::text AS num_os
    FROM public.caderno c
    WHERE c.id_os::text IN (SELECT k.chave_os FROM chaves k WHERE k.chave_os IS NOT NULL)
    GROUP BY c.id_os::text
  ),
  obras AS (
    SELECT o.id_obra::text AS chave, min(o.num_obra::text) AS num_obra
    FROM public.obra o
    WHERE o.id_obra::text IN (SELECT k.chave_obra FROM chaves k WHERE k.chave_obra IS NOT NULL)
    GROUP BY o.id_obra::text
  ),
  nomes AS (
    SELECT p.user_id, min(COALESCE(p.full_name, p.username)) AS nome
    FROM public.profiles p
    WHERE p.user_id IN (SELECT l.user_id FROM logs l)
    GROUP BY p.user_id
  ),
  identificados AS (
    SELECT
      l.*,
      n.nome,
      CASE
        WHEN l.table_name IN ('caderno', 'analise_os')
          THEN COALESCE(os.num_os, l.new_data ->> 'num_os', l.old_data ->> 'num_os')
      END AS numero_os,
      CASE
        WHEN l.table_name IN ('caderno', 'obra')
          THEN COALESCE(
            ob.num_obra,
            CASE WHEN l.table_name = 'obra' THEN COALESCE(l.new_data ->> 'num_obra', l.old_data ->> 'num_obra') END
          )
      END AS numero_obra
    FROM logs l
    LEFT JOIN chaves k ON k.id = l.id
    LEFT JOIN oss os ON os.chave = k.chave_os
    LEFT JOIN obras ob ON ob.chave = k.chave_obra
    LEFT JOIN nomes n ON n.user_id = l.user_id
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', i.id,
        'user_id', i.user_id,
        'usuario_nome', COALESCE(i.nome, 'Usuário desconhecido'),
        'action', i.action,
        'table_name', i.table_name,
        'record_id', i.record_id,
        'registro_tipo', CASE
          WHEN i.numero_os IS NOT NULL THEN 'os'
          WHEN i.numero_obra IS NOT NULL THEN 'obra'
        END,
        'registro_numero', COALESCE(i.numero_os, i.numero_obra),
        'old_data', i.old_data,
        'new_data', i.new_data,
        'created_at', i.created_at,
        'ip_address', i.ip_address
      )
      ORDER BY i.created_at DESC, i.id DESC
    ),
    '[]'::jsonb
  )
  INTO v_resultado
  FROM identificados i;

  RETURN v_resultado;
END;
$$;

REVOKE ALL ON FUNCTION public.get_logs_auditoria() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_logs_auditoria() TO authenticated;

NOTIFY pgrst, 'reload schema';
