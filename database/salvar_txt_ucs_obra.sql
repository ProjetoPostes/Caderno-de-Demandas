-- salvar_txt_ucs_obra: confere as UCs do TXT com as OSs da obra, grava o TXT e o
-- Check TXT na obra e marca TXT gerado = 'Sim' nas análises atuais dessas UCs,
-- tudo na mesma transação. Se qualquer etapa falhar, nada é gravado.
BEGIN;

CREATE OR REPLACE FUNCTION public.salvar_txt_ucs_obra(p_id_obra bigint, p_txt text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $function$
DECLARE
  v_ucs text[];
  v_invalidas text;
  v_ausentes text;
  v_tipo text;
  v_qtd integer;
  v_esperadas integer;
BEGIN
  -- Uma UC por linha, ignorando linhas vazias e espaços nas pontas
  SELECT array_agg(uc) INTO v_ucs
  FROM (
    SELECT btrim(linha, E' \t\u00A0\uFEFF') AS uc
    FROM regexp_split_to_table(coalesce(p_txt, ''), E'\r\n|\n|\r') AS linha
  ) l
  WHERE uc <> '';

  IF v_ucs IS NULL THEN
    RAISE EXCEPTION 'O TXT está vazio. Informe uma UC por linha.';
  END IF;

  SELECT string_agg(uc, ', ') INTO v_invalidas FROM unnest(v_ucs) AS uc WHERE uc !~ '^[0-9]+$';
  IF v_invalidas IS NOT NULL THEN
    RAISE EXCEPTION 'Cada linha deve conter apenas o número da UC. Linhas inválidas: %', v_invalidas;
  END IF;

  SELECT string_agg(DISTINCT uc, ', ') INTO v_ausentes
  FROM unnest(v_ucs) AS uc
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.analise_os a
    JOIN public.caderno c ON c.id_os = a.id_os
    WHERE c.id_obra = p_id_obra AND c.deleted_at IS NULL
      AND a.analise_atual = true AND a.deleted_at IS NULL
      AND btrim(a.numero_uc) = uc
  );
  IF v_ausentes IS NOT NULL THEN
    RAISE EXCEPTION 'UCs não encontradas nas OSs desta obra: %', v_ausentes;
  END IF;

  -- check_txt pode ser texto ou verdadeiro/falso, conforme a tabela
  SELECT data_type INTO v_tipo
  FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'obra' AND column_name = 'check_txt';

  EXECUTE format(
    'UPDATE public.obra SET txt_ucs = $1, check_txt = %s WHERE id_obra = $2',
    CASE WHEN v_tipo = 'boolean' THEN 'true' ELSE quote_literal('Sim') END
  ) USING p_txt, p_id_obra;
  GET DIAGNOSTICS v_qtd = ROW_COUNT;
  IF v_qtd = 0 THEN
    RAISE EXCEPTION 'Obra não encontrada ou sem permissão para alterá-la. O TXT não foi gravado.' USING ERRCODE = '42501';
  END IF;

  SELECT count(*) INTO v_esperadas
  FROM public.analise_os a
  JOIN public.caderno c ON c.id_os = a.id_os
  WHERE c.id_obra = p_id_obra AND c.deleted_at IS NULL
    AND a.analise_atual = true AND a.deleted_at IS NULL
    AND btrim(a.numero_uc) = ANY (v_ucs);

  UPDATE public.analise_os a
  SET txt_gerado = 'Sim'
  FROM public.caderno c
  WHERE c.id_os = a.id_os
    AND c.id_obra = p_id_obra AND c.deleted_at IS NULL
    AND a.analise_atual = true AND a.deleted_at IS NULL
    AND btrim(a.numero_uc) = ANY (v_ucs);
  GET DIAGNOSTICS v_qtd = ROW_COUNT;
  IF v_qtd <> v_esperadas THEN
    RAISE EXCEPTION 'Sem permissão para marcar todas as OSs do TXT. Nada foi gravado.' USING ERRCODE = '42501';
  END IF;

  RETURN jsonb_build_object('txt_ucs', p_txt, 'os_marcadas', v_qtd);
END;
$function$;

REVOKE ALL ON FUNCTION public.salvar_txt_ucs_obra(bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.salvar_txt_ucs_obra(bigint, text) TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
