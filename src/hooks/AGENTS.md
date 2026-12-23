# Hook rules

- Prioritários list, XLSX and cards read one selection from `get_prioritarios_filtrados` (params from tested `parametrosPrioritarios`); the direct-table query and old KPI RPCs are only a fallback while it is missing, so matching rules change in both.
- `salvar_analise_os` gets the full analysis payload in one call; `useSalvarAnalise` rereads only fields older function versions ignore and patches differences, never clearing a field that was not sent.
- SQL for owner-deployed functions lives in `database/` and is checked on a throwaway local Postgres first, because the external database is unreachable from the repo.
- Writes spanning tables (ODS link, work TXT + OS marks, demand completion) go through one `SECURITY INVOKER` RPC that raises when a blocked update touches zero rows; the stepwise client writes are only a fallback while the RPC is missing, so rule changes go in both.
- Filter options for Localidades, Histórico OS and the municipality list come only from their RPCs (`get_filtros_localidades`, `get_filtros_historico_os`, `get_municipios_unicos`); the owner wants a visible error instead of a table-download fallback.
