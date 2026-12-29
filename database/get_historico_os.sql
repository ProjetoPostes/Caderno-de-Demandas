-- Histórico de alterações de uma OS (caderno e analise_os) lido a partir de public.audit_logs.
-- SECURITY DEFINER com verificação explícita de login e perfil, pois audit_logs restringe SELECT direto.

CREATE OR REPLACE FUNCTION public.get_historico_os(p_id_os text)
RETURNS TABLE(
  id uuid,
  action text,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz,
  usuario_nome text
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
    RAISE EXCEPTION 'Sem permissão para consultar o histórico desta OS.' USING ERRCODE = '42501';
  END IF;

  IF p_id_os IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    al.id,
    al.action,
    al.old_data - 'updated_by' AS old_data,
    al.new_data - 'updated_by' AS new_data,
    al.created_at,
    COALESCE(p.full_name, p.username, 'Usuário do Sistema') AS usuario_nome
  FROM public.audit_logs al
  LEFT JOIN public.profiles p ON p.user_id = al.user_id
  WHERE (
    (
      al.table_name = 'caderno'
      AND (
        al.record_id = p_id_os
        OR al.record_id IN (
          SELECT c.num_os::text FROM public.caderno c WHERE c.id_os::text = p_id_os
        )
        OR al.new_data ->> 'id_os' = p_id_os
        OR al.old_data ->> 'id_os' = p_id_os
      )
    ) OR (
      al.table_name = 'analise_os'
      AND (
        al.record_id = p_id_os
        OR al.record_id IN (
          SELECT a.id_analise::text FROM public.analise_os a WHERE a.id_os::text = p_id_os
        )
        OR al.new_data ->> 'id_os' = p_id_os
        OR al.old_data ->> 'id_os' = p_id_os
      )
    )
  )
  AND NOT (
    al.action = 'UPDATE'
    AND COALESCE(al.old_data - 'updated_by', '{}'::jsonb)
      = COALESCE(al.new_data - 'updated_by', '{}'::jsonb)
  )
  ORDER BY al.created_at DESC
  LIMIT 50;
END;
$$;

REVOKE ALL ON FUNCTION public.get_historico_os(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_historico_os(text) TO authenticated;

NOTIFY pgrst, 'reload schema';