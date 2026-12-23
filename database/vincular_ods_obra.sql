-- vincular_ods_obra: grava o vínculo em ods e copia ODS / Status ODS para a obra
-- na mesma transação. Se qualquer etapa falhar, nada é gravado.
BEGIN;

CREATE OR REPLACE FUNCTION public.vincular_ods_obra(p_id_obra bigint, p_num_ods text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $function$
DECLARE
  v_num text := NULLIF(trim(p_num_ods), '');
  v_ods record;
  v_qtd integer;
BEGIN
  IF v_num IS NULL THEN
    RAISE EXCEPTION 'Digite o número da ODS.';
  END IF;

  SELECT count(*) INTO v_qtd FROM public.ods WHERE num_ods::text = v_num;
  IF v_qtd = 0 THEN
    RAISE EXCEPTION 'A ODS % não foi encontrada na base de ODS.', v_num;
  ELSIF v_qtd > 1 THEN
    RAISE EXCEPTION 'A ODS % aparece mais de uma vez na base de ODS. Corrija o cadastro antes de vincular.', v_num;
  END IF;

  -- Trava o registro para que duas pessoas não vinculem a mesma ODS ao mesmo tempo
  SELECT id_obra, num_ods, status_ods INTO v_ods
  FROM public.ods WHERE num_ods::text = v_num
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Você não tem permissão para vincular esta ODS.' USING ERRCODE = '42501';
  END IF;

  IF v_ods.id_obra IS NOT NULL AND v_ods.id_obra <> p_id_obra THEN
    RAISE EXCEPTION 'A ODS % já está vinculada à obra %. Desvincule-a da outra obra antes de usá-la aqui.', v_num, v_ods.id_obra;
  END IF;

  IF v_ods.id_obra IS NULL THEN
    UPDATE public.ods SET id_obra = p_id_obra WHERE num_ods::text = v_num;
    GET DIAGNOSTICS v_qtd = ROW_COUNT;
    IF v_qtd = 0 THEN
      RAISE EXCEPTION 'Você não tem permissão para vincular esta ODS.' USING ERRCODE = '42501';
    END IF;
  END IF;

  UPDATE public.obra SET ods = v_ods.num_ods, status_ods = v_ods.status_ods WHERE id_obra = p_id_obra;
  GET DIAGNOSTICS v_qtd = ROW_COUNT;
  IF v_qtd = 0 THEN
    RAISE EXCEPTION 'Obra não encontrada ou sem permissão para alterá-la. O vínculo não foi gravado.' USING ERRCODE = '42501';
  END IF;

  RETURN jsonb_build_object('num_ods', v_ods.num_ods, 'status_ods', v_ods.status_ods);
END;
$function$;

REVOKE ALL ON FUNCTION public.vincular_ods_obra(bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.vincular_ods_obra(bigint, text) TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
