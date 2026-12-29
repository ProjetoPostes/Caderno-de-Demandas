-- A tela Histórico OS foi removida: esta função não é mais chamada pelo aplicativo.
-- Apaga somente a função; a tabela historico_os e seus dados não são alterados.

DROP FUNCTION IF EXISTS public.get_filtros_historico_os();

NOTIFY pgrst, 'reload schema';
