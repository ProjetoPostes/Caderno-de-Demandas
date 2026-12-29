-- Retorna apenas nome e referência de foto de quem enviou demandas visíveis ao usuário autenticado.
-- SECURITY DEFINER com verificação explícita de login e cargo aprovado, sem abrir leitura direta de profiles.

CREATE OR REPLACE FUNCTION public.get_remetentes_demandas(p_user_ids uuid[])
RETURNS TABLE(
  user_id uuid,
  nome text,
  avatar_url text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT (
    public.has_role(auth.uid(), 'admin') OR
    public.has_role(auth.uid(), 'operador_chefe') OR
    public.has_role(auth.uid(), 'operador') OR
    public.has_role(auth.uid(), 'consultor')
  ) THEN
    RAISE EXCEPTION 'Sem permissão para consultar remetentes de demandas.' USING ERRCODE = '42501';
  END IF;

  IF p_user_ids IS NULL OR array_length(p_user_ids, 1) IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT DISTINCT
    p.user_id,
    COALESCE(p.full_name, p.username, 'Usuário do Sistema') AS nome,
    p.avatar_url
  FROM public.profiles p
  INNER JOIN public.demandas d ON d.criado_por = p.user_id
  WHERE p.user_id = ANY(p_user_ids)
    AND d.deleted_at IS NULL
    AND (
      d.operador_id = auth.uid()
      OR d.criado_por = auth.uid()
      OR public.has_role(auth.uid(), 'admin')
      OR public.has_role(auth.uid(), 'operador_chefe')
    );
END;
$$;

REVOKE ALL ON FUNCTION public.get_remetentes_demandas(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_remetentes_demandas(uuid[]) TO authenticated;

NOTIFY pgrst, 'reload schema';