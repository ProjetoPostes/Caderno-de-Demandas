# Library rules

- EnbPar result validation and TXT parsing use `validacaoEnbparTxt`; TXT membership reads all active linked OS analyses independently of the list RPC, rechecks replacements before save, and downloads only persisted content.
- Saving a new UCs TXT requires confirmation, then sets obra.check_txt and analise_os.txt_gerado = "Sim" for current analyses whose UC is in the TXT (`analisesComUcNoTxt`); the OS list reads txt_gerado separately from the list RPC.
- Caderno filters map to `get_caderno_filtrado` via `cadernoFiltro`; local filtering over `get_caderno_full` is only a fallback while the RPC is missing.
- Caderno XLSX exports append `cadernoExportacao` columns from active, non-deleted analyses keyed by OS ID; fetch only exported IDs in bounded batches to preserve filters and avoid full-table scans.
