# Hook rules

- Prioritários list, XLSX and cards read one selection only from `get_prioritarios_filtrados` (params from tested `parametrosPrioritarios`); there is no table fallback, so matching rules live in `database/get_prioritarios_filtrados.sql`.
- `salvar_analise_os` gets the full analysis payload in one call; `useSalvarAnalise` rereads only fields older function versions ignore and patches differences, never clearing a field that was not sent.
- SQL for owner-deployed functions lives in `database/` and is checked on a throwaway local Postgres first, because the external database is unreachable from the repo.
- Writes spanning tables (ODS link, work TXT + OS marks, demand completion) go through one `SECURITY INVOKER` RPC that raises when a blocked update touches zero rows; the stepwise client writes are only a fallback while the RPC is missing, so rule changes go in both.
- Column filter options (Obras, Prioritários, Localidades, Histórico OS) and the municipality list come only from their RPCs; Obras rows must bring `qtd_os` and `regulada` from `get_obras_filtradas`. The owner wants a visible error instead of a table fallback on these read paths.
