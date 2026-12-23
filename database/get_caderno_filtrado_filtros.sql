-- Atualiza a função existente: filtros e dados da análise no XLSX do Caderno.
-- Apenas leitura; não altera registros, colunas ou políticas.
-- Mantém get_caderno_filtrado original e respeita as permissões das tabelas.
BEGIN;
CREATE OR REPLACE FUNCTION public.get_caderno_filtrado_filtros(
  p_search      text    DEFAULT NULL,
  p_num_obra    text    DEFAULT NULL,
  p_status      text[]  DEFAULT NULL,
  p_regional    text[]  DEFAULT NULL,
  p_tranche     text[]  DEFAULT NULL,
  p_tipo_carta  text[]  DEFAULT NULL,
  p_pendencias  text[]  DEFAULT NULL,
  p_page        int     DEFAULT 1,
  p_page_size   int     DEFAULT 150,
  p_localidade  text[]  DEFAULT NULL,
  p_controle_os text[]  DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_busca     text := NULLIF(trim(p_search), '');
  v_digitos   text := NULLIF(ltrim(regexp_replace(coalesce(p_search, ''), '\D', '', 'g'), '0'), '');
  v_obra      text := NULLIF(ltrim(trim(coalesce(p_num_obra, '')), '0'), '');
  v_resultado json;
BEGIN
  WITH base AS (
    SELECT
      c.id_os AS id, c.num_os AS numos, o.num_obra AS numobra,
      l.nome_lcd AS nomelcd, l.regional,
      cli.nome AS nomecli, cli.cpf AS numcpf, cli.dt_nasc AS dth_nascimento, cli.email,
      cli.telefone[1] AS numtel, cli.telefone[2] AS numtel2,
      c.status, c.controle_os, c.origem, c.prazo, c.complemento, c.dsclgr_os,
      c.datasol, c.dataprev, c.datatertrab, c.data_carta, c.motivo_improcedencia,
      c.pendencia_obra, c.criterio, c.tipo_carta_enviada, c.base_5311, c.tranche,
      c.responsavel, c.prioridade, c.observacao, c.empreiteira, c.bloco_cliente,
      c.created_at, c.updated_at, c.deleted_at,
      a.id_os AS a_id, a.validacao_municipio, a.validacao_cpf, a.enquadramento_beneficiario,
      a.coordenadas_conferidas, a.comunidade_validada, a.nome_consumidor_validado, a.casa,
      a.numero_uc, a.nome_unidade_consumidora, a.coordenada_x_solicitacao, a.coordenada_y_solicitacao
    FROM caderno c
    LEFT JOIN cliente cli   ON cli.id_cliente = c.id_cliente
    LEFT JOIN obra o        ON o.id_obra = c.id_obra
    LEFT JOIN localidade l  ON l.id_loc = c.id_loc
    LEFT JOIN analise_os a  ON a.id_os = c.id_os AND a.analise_atual AND a.deleted_at IS NULL
    WHERE c.deleted_at IS NULL
  ),
  filtrado AS (
    SELECT * FROM base b
    WHERE (v_busca IS NULL
           OR b.numos::text LIKE '%' || v_busca || '%'
           OR b.nomecli ILIKE '%' || v_busca || '%'
           OR (v_digitos IS NOT NULL AND ltrim(regexp_replace(coalesce(b.numcpf, ''), '\D', '', 'g'), '0') LIKE '%' || v_digitos || '%')
           OR (v_digitos IS NOT NULL AND b.numos::text LIKE '%' || v_digitos || '%'))
      AND (v_obra IS NULL OR ltrim(coalesce(b.numobra, ''), '0') ILIKE '%' || v_obra || '%')
      AND (p_status     IS NULL OR cardinality(p_status) = 0     OR coalesce(b.status, '') = ANY(p_status))
      AND (p_regional   IS NULL OR cardinality(p_regional) = 0   OR coalesce(b.regional, '') = ANY(p_regional))
      AND (p_controle_os IS NULL OR cardinality(p_controle_os) = 0 OR coalesce(b.controle_os, '') = ANY(p_controle_os))
      AND (p_localidade IS NULL OR cardinality(p_localidade) = 0 OR coalesce(b.nomelcd, '') = ANY(p_localidade))
      AND (p_tranche    IS NULL OR cardinality(p_tranche) = 0    OR coalesce(b.tranche, '') = ANY(p_tranche))
      AND (p_tipo_carta IS NULL OR cardinality(p_tipo_carta) = 0 OR coalesce(b.tipo_carta_enviada, '') = ANY(p_tipo_carta))
      AND (p_pendencias IS NULL OR cardinality(p_pendencias) = 0 OR b.a_id IS NULL
           OR ('municipio'     = ANY(p_pendencias) AND b.validacao_municipio IS NULL)
           OR ('cpf'           = ANY(p_pendencias) AND b.validacao_cpf IS NULL)
           OR ('enquadramento' = ANY(p_pendencias) AND (coalesce(b.enquadramento_beneficiario, '') = '' OR lower(b.enquadramento_beneficiario) LIKE 'pendente%'))
           OR ('coordenadas'   = ANY(p_pendencias) AND b.coordenadas_conferidas IS NULL)
           OR ('comunidade'    = ANY(p_pendencias) AND b.comunidade_validada IS NULL)
           OR ('consumidor'    = ANY(p_pendencias) AND b.nome_consumidor_validado IS NULL)
           OR ('casa'          = ANY(p_pendencias) AND coalesce(b.casa, '') = ''))
  ),
  pagina AS (
    SELECT * FROM filtrado
    ORDER BY created_at DESC, numos DESC
    LIMIT greatest(p_page_size, 1) OFFSET (greatest(p_page, 1) - 1) * greatest(p_page_size, 1)
  )
  SELECT json_build_object(
    'total', (SELECT count(*) FROM filtrado),
    'rows', coalesce((SELECT json_agg(to_jsonb(p) - 'a_id' - 'validacao_municipio' - 'validacao_cpf'
                       - 'enquadramento_beneficiario' - 'coordenadas_conferidas' - 'comunidade_validada'
                       - 'nome_consumidor_validado' - 'casa') FROM pagina p), '[]'::json),
    'opcoes', json_build_object(
      'status',      (SELECT coalesce(json_agg(DISTINCT status) FILTER (WHERE status <> ''), '[]') FROM base),
      'regional',    (SELECT coalesce(json_agg(DISTINCT regional) FILTER (WHERE regional <> ''), '[]') FROM base),
      'controle_os', (SELECT coalesce(json_agg(v ORDER BY v), '[]'::json) FROM (SELECT DISTINCT controle_os AS v FROM base WHERE controle_os IS NOT NULL AND controle_os <> '') controles),
      'localidade',  (SELECT coalesce(json_agg(v ORDER BY v), '[]'::json) FROM (SELECT DISTINCT nomelcd AS v FROM base WHERE nomelcd IS NOT NULL AND nomelcd <> '') localidades),
      'tranche',     (SELECT coalesce(json_agg(DISTINCT tranche) FILTER (WHERE tranche <> ''), '[]') FROM base),
      'tipo_carta',  (SELECT coalesce(json_agg(DISTINCT tipo_carta_enviada) FILTER (WHERE tipo_carta_enviada <> ''), '[]') FROM base),
      'responsavel', (SELECT coalesce(json_agg(DISTINCT responsavel) FILTER (WHERE responsavel <> ''), '[]') FROM base),
      'criterio',    (SELECT coalesce(json_agg(DISTINCT criterio) FILTER (WHERE criterio <> ''), '[]') FROM base)
    )
  ) INTO v_resultado;
  RETURN v_resultado;
END;
$$;

REVOKE ALL ON FUNCTION public.get_caderno_filtrado_filtros(text, text, text[], text[], text[], text[], text[], int, int, text[], text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_caderno_filtrado_filtros(text, text, text[], text[], text[], text[], text[], int, int, text[], text[]) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
