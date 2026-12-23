-- concluir_demanda: marca a demanda como concluída, registra a carta no Caderno
-- (apenas em "Envio de carta") e define o responsável das obras como quem concluiu,
-- tudo na mesma transação. Se qualquer etapa falhar, nada é gravado.
BEGIN;

CREATE OR REPLACE FUNCTION public.concluir_demanda(
  p_id text,
  p_num_os bigint[] DEFAULT '{}'::bigint[],
  p_num_obras text[] DEFAULT '{}'::text[],
  p_data_carta date DEFAULT CURRENT_DATE
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $function$
DECLARE
  v_demanda record;
  v_nome text;
  v_qtd integer;
  v_os integer := 0;
  v_obras integer := 0;
BEGIN
  SELECT tipo_demanda, tipo_carta INTO v_demanda
  FROM public.demandas
  WHERE id::text = p_id AND deleted_at IS NULL
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Demanda não encontrada ou sem permissão para concluí-la.' USING ERRCODE = '42501';
  END IF;

  IF v_demanda.tipo_demanda = 'Envio de carta'
     AND NULLIF(v_demanda.tipo_carta, '') IS NOT NULL
     AND coalesce(cardinality(p_num_os), 0) > 0 THEN
    UPDATE public.caderno
    SET tipo_carta_enviada = v_demanda.tipo_carta, data_carta = p_data_carta
    WHERE num_os = ANY (p_num_os);
    GET DIAGNOSTICS v_os = ROW_COUNT;
  END IF;

  UPDATE public.demandas SET status = 'Concluída' WHERE id::text = p_id;
  GET DIAGNOSTICS v_qtd = ROW_COUNT;
  IF v_qtd = 0 THEN
    RAISE EXCEPTION 'Sem permissão para concluir esta demanda.' USING ERRCODE = '42501';
  END IF;

  -- Responsável das obras da demanda passa a ser quem concluiu
  IF coalesce(cardinality(p_num_obras), 0) > 0 AND auth.uid() IS NOT NULL THEN
    SELECT NULLIF(full_name, '') INTO v_nome FROM public.profiles WHERE user_id = auth.uid() LIMIT 1;
    v_nome := coalesce(v_nome, NULLIF(auth.jwt() ->> 'email', ''), auth.uid()::text);
    UPDATE public.obra SET responsavel = v_nome WHERE num_obra::text = ANY (p_num_obras);
    GET DIAGNOSTICS v_obras = ROW_COUNT;
  END IF;

  RETURN jsonb_build_object('os_atualizadas', v_os, 'obras_atualizadas', v_obras);
END;
$function$;

REVOKE ALL ON FUNCTION public.concluir_demanda(text, bigint[], text[], date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.concluir_demanda(text, bigint[], text[], date) TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
