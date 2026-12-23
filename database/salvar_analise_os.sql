-- salvar_analise_os: grava também cpf_validado, validacao_nome, nome_validado,
-- latitude_uc e longitude_uc na mesma transação do restante da análise.
-- Roda com as permissões de quem está logado e acusa erro quando a alteração é
-- bloqueada, em vez de devolver sucesso sem gravar.
-- Se alguma coluna não existir em analise_os, nada é alterado.
BEGIN;

DO $$
DECLARE
  v_faltando text;
BEGIN
  SELECT string_agg(c, ', ') INTO v_faltando
  FROM unnest(ARRAY['cpf_validado', 'validacao_nome', 'nome_validado', 'latitude_uc', 'longitude_uc']) AS c
  WHERE NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'analise_os' AND column_name = c
  );
  IF v_faltando IS NOT NULL THEN
    RAISE EXCEPTION 'Colunas ausentes em analise_os: %. A função não foi alterada.', v_faltando;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.salvar_analise_os(p_id_os uuid, p_dados jsonb, p_criterios bigint[] DEFAULT '{}'::bigint[], p_concluir boolean DEFAULT false)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY INVOKER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id_analise uuid;
  v_user_id uuid := auth.uid();
  v_criterio_id bigint;
  v_analista_id uuid;
  v_linhas integer;
BEGIN
  -- Extrair analista_responsavel_id validando se é UUID legítimo
  IF (p_dados->>'analista_responsavel_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    v_analista_id := (p_dados->>'analista_responsavel_id')::uuid;
  ELSE
    v_analista_id := v_user_id;
  END IF;

  -- 1. Verificar se já existe uma análise para esta OS
  SELECT id_analise INTO v_id_analise
  FROM public.analise_os
  WHERE id_os = p_id_os
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_id_analise IS NOT NULL THEN
    -- MANTÉM O MESMO ID: apenas atualiza os dados existentes
    UPDATE public.analise_os
    SET
      status_analise = CASE WHEN p_concluir THEN 'concluida' ELSE 'rascunho' END,
      analise_concluida = p_concluir,
      analise_atual = true,
      num_padrao = nullif(p_dados->>'num_padrao', '')::integer,
      num_kit = nullif(p_dados->>'num_kit', '')::integer,
      txt_gerado = nullif(p_dados->>'txt_gerado', ''),
      validacao_municipio = nullif(p_dados->>'validacao_municipio', ''),
      nome_municipio_validado = nullif(p_dados->>'nome_municipio_validado', ''),
      observacao_municipio = nullif(p_dados->>'observacao_municipio', ''),
      validacao_cpf = nullif(p_dados->>'validacao_cpf', ''),
      casa = nullif(p_dados->>'casa', ''),
      configuracao_moradia = nullif(p_dados->>'configuracao_moradia', ''),
      enquadramento_beneficiario = nullif(p_dados->>'enquadramento_beneficiario', ''),
      enquadramento_confirmado = nullif(p_dados->>'enquadramento_confirmado', '')::boolean,
      observacao_beneficiario = nullif(p_dados->>'observacao_beneficiario', ''),
      coordenada_x_solicitacao = nullif(p_dados->>'coordenada_x_solicitacao', '')::numeric,
      coordenada_y_solicitacao = nullif(p_dados->>'coordenada_y_solicitacao', '')::numeric,
      coordenada_x_derivacao = nullif(p_dados->>'coordenada_x_derivacao', '')::numeric,
      coordenada_y_derivacao = nullif(p_dados->>'coordenada_y_derivacao', '')::numeric,
            coordenada_x_utm = nullif(p_dados->>'coordenada_x_utm', '')::numeric,
      coordenada_y_utm = nullif(p_dados->>'coordenada_y_utm', '')::numeric,
      tipo_coordenada = nullif(p_dados->>'tipo_coordenada', ''),
      fuso_utm = nullif(p_dados->>'fuso_utm', '')::integer,
      hemisferio_utm = nullif(p_dados->>'hemisferio_utm', ''),
      distancia_prevista_m = nullif(p_dados->>'distancia_prevista_m', '')::numeric,
      coordenadas_conferidas = nullif(p_dados->>'coordenadas_conferidas', '')::boolean,
      observacao_coordenadas = nullif(p_dados->>'observacao_coordenadas', ''),
      orcamento_estimado = nullif(p_dados->>'orcamento_estimado', '')::numeric,
      numero_odi = nullif(p_dados->>'numero_odi', ''),
      tipo_atendimento = nullif(p_dados->>'tipo_atendimento', ''),
      observacao_tecnica = nullif(p_dados->>'observacao_tecnica', ''),
      tipo_comunidade = nullif(p_dados->>'tipo_comunidade', ''),
      nome_comunidade = nullif(p_dados->>'nome_comunidade', ''),
      comunidade_validada = nullif(p_dados->>'comunidade_validada', '')::boolean,
      observacao_comunidade = nullif(p_dados->>'observacao_comunidade', ''),
      nome_unidade_consumidora = nullif(p_dados->>'nome_unidade_consumidora', ''),
      nome_consumidor_validado = nullif(p_dados->>'nome_consumidor_validado', '')::boolean,
      numero_uc = nullif(p_dados->>'numero_uc', ''),
      data_ligacao = nullif(p_dados->>'data_ligacao', '')::date,
      distancia_cadastro_ligacao_m = nullif(p_dados->>'distancia_cadastro_ligacao_m', '')::numeric,
      critica_distancia = nullif(p_dados->>'critica_distancia', ''),
      observacao_unidade_consumidora = nullif(p_dados->>'observacao_unidade_consumidora', ''),
      resultado_analise = nullif(p_dados->>'resultado_analise', ''),
      observacoes_finais = nullif(p_dados->>'observacoes_finais', ''),
      cpf_validado = CASE WHEN p_dados ? 'cpf_validado' THEN nullif(p_dados->>'cpf_validado', '') ELSE cpf_validado END,
      validacao_nome = CASE WHEN p_dados ? 'validacao_nome' THEN nullif(p_dados->>'validacao_nome', '')::boolean ELSE validacao_nome END,
      nome_validado = CASE WHEN p_dados ? 'nome_validado' THEN nullif(p_dados->>'nome_validado', '') ELSE nome_validado END,
      latitude_uc = CASE WHEN p_dados ? 'latitude_uc' THEN nullif(p_dados->>'latitude_uc', '')::numeric ELSE latitude_uc END,
      longitude_uc = CASE WHEN p_dados ? 'longitude_uc' THEN nullif(p_dados->>'longitude_uc', '')::numeric ELSE longitude_uc END,
      analista_responsavel_id = v_analista_id,
      data_analise = coalesce(nullif(p_dados->>'data_analise', '')::date, current_date),
      updated_at = now(),
      updated_by = coalesce(v_user_id, updated_by)
    WHERE id_analise = v_id_analise;

    -- Sem permissão de alteração o banco não grava nada e não acusa erro: avisa aqui
    GET DIAGNOSTICS v_linhas = ROW_COUNT;
    IF v_linhas = 0 THEN
      RAISE EXCEPTION 'Você não tem permissão para alterar a análise desta OS. Nada foi gravado.' USING ERRCODE = '42501';
    END IF;

    -- Atualizar critérios vinculados ao mesmo id_analise
    DELETE FROM public.analise_criterios WHERE id_analise = v_id_analise;
  ELSE
    -- PRIMEIRA VEZ: cria o registro inicial
    v_id_analise := gen_random_uuid();
    INSERT INTO public.analise_os (
      id_analise, id_os, versao, analise_atual, status_analise, analise_concluida,
      num_padrao, num_kit, txt_gerado,
      validacao_municipio, nome_municipio_validado, observacao_municipio, validacao_cpf, casa, configuracao_moradia,
      enquadramento_beneficiario, enquadramento_confirmado, observacao_beneficiario,
      coordenada_x_solicitacao, coordenada_y_solicitacao, coordenada_x_derivacao, coordenada_y_derivacao,
            coordenada_x_utm, coordenada_y_utm,
      tipo_coordenada, fuso_utm, hemisferio_utm, distancia_prevista_m, coordenadas_conferidas, observacao_coordenadas,
      orcamento_estimado, numero_odi, tipo_atendimento, observacao_tecnica,
      tipo_comunidade, nome_comunidade, comunidade_validada, observacao_comunidade,
      nome_unidade_consumidora, nome_consumidor_validado, numero_uc, data_ligacao,
      distancia_cadastro_ligacao_m, critica_distancia, observacao_unidade_consumidora,
      resultado_analise, observacoes_finais,
      cpf_validado, validacao_nome, nome_validado, latitude_uc, longitude_uc,
      analista_responsavel_id, data_analise,
      created_at, updated_at, created_by, updated_by
    ) VALUES (
      v_id_analise, p_id_os, 1, true,
      CASE WHEN p_concluir THEN 'concluida' ELSE 'rascunho' END, p_concluir,
      nullif(p_dados->>'num_padrao', '')::integer,
      nullif(p_dados->>'num_kit', '')::integer,
      nullif(p_dados->>'txt_gerado', ''),
      nullif(p_dados->>'validacao_municipio', ''),
      nullif(p_dados->>'nome_municipio_validado', ''),
      nullif(p_dados->>'observacao_municipio', ''),
      nullif(p_dados->>'validacao_cpf', ''),
      nullif(p_dados->>'casa', ''),
      nullif(p_dados->>'configuracao_moradia', ''),
      nullif(p_dados->>'enquadramento_beneficiario', ''),
      nullif(p_dados->>'enquadramento_confirmado', '')::boolean,
      nullif(p_dados->>'observacao_beneficiario', ''),
      nullif(p_dados->>'coordenada_x_solicitacao', '')::numeric,
      nullif(p_dados->>'coordenada_y_solicitacao', '')::numeric,
      nullif(p_dados->>'coordenada_x_derivacao', '')::numeric,
      nullif(p_dados->>'coordenada_y_derivacao', '')::numeric,
            nullif(p_dados->>'coordenada_x_utm', '')::numeric,
      nullif(p_dados->>'coordenada_y_utm', '')::numeric,
      nullif(p_dados->>'tipo_coordenada', ''),
      nullif(p_dados->>'fuso_utm', '')::integer,
      nullif(p_dados->>'hemisferio_utm', ''),
      nullif(p_dados->>'distancia_prevista_m', '')::numeric,
      nullif(p_dados->>'coordenadas_conferidas', '')::boolean,
      nullif(p_dados->>'observacao_coordenadas', ''),
      nullif(p_dados->>'orcamento_estimado', '')::numeric,
      nullif(p_dados->>'numero_odi', ''),
      nullif(p_dados->>'tipo_atendimento', ''),
      nullif(p_dados->>'observacao_tecnica', ''),
      nullif(p_dados->>'tipo_comunidade', ''),
      nullif(p_dados->>'nome_comunidade', ''),
      nullif(p_dados->>'comunidade_validada', '')::boolean,
      nullif(p_dados->>'observacao_comunidade', ''),
      nullif(p_dados->>'nome_unidade_consumidora', ''),
      nullif(p_dados->>'nome_consumidor_validado', '')::boolean,
      nullif(p_dados->>'numero_uc', ''),
      nullif(p_dados->>'data_ligacao', '')::date,
      nullif(p_dados->>'distancia_cadastro_ligacao_m', '')::numeric,
      nullif(p_dados->>'critica_distancia', ''),
      nullif(p_dados->>'observacao_unidade_consumidora', ''),
      nullif(p_dados->>'resultado_analise', ''),
      nullif(p_dados->>'observacoes_finais', ''),
      nullif(p_dados->>'cpf_validado', ''),
      nullif(p_dados->>'validacao_nome', '')::boolean,
      nullif(p_dados->>'nome_validado', ''),
      nullif(p_dados->>'latitude_uc', '')::numeric,
      nullif(p_dados->>'longitude_uc', '')::numeric,
      v_analista_id,
      coalesce(nullif(p_dados->>'data_analise', '')::date, current_date),
      now(), now(), v_user_id, v_user_id
    );
  END IF;

  -- Gravar critérios selecionados
  IF p_criterios IS NOT NULL AND array_length(p_criterios, 1) > 0 THEN
    FOREACH v_criterio_id IN ARRAY p_criterios LOOP
      INSERT INTO public.analise_criterios (id_analise, id_criterio, confirmado, created_at, created_by)
      VALUES (v_id_analise, v_criterio_id, true, now(), v_user_id)
      ON CONFLICT DO NOTHING;
    END LOOP;
  END IF;

  RETURN v_id_analise;
END;
$function$;

REVOKE ALL ON FUNCTION public.salvar_analise_os(uuid, jsonb, bigint[], boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.salvar_analise_os(uuid, jsonb, bigint[], boolean) TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
