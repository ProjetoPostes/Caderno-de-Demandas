<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Operational detail views must derive display-only aggregates from existing Supabase records and must not persist placeholders, because the external schema is authoritative.
- OS analysis coordinate navigation and municipality lookup share a validated coordinate resolver using proj4 with WGS84 for UTM conversion; this prevents sending meter coordinates as latitude/longitude.
- `useObras` must delegate filtering, sorting and pagination to the existing `get_obras_filtradas` RPC; OS counts remain independent so selecting a tranche does not reduce a work's active OS total.
- Multi-value table filters expand into one scalar RPC call per value combination and merge the results, because `get_obras_filtradas` accepts a single value per field; keep the one-value path direct and cap the number of combinations.
- Work summary cards share the list's RPC parameter builder and aggregate its complete filtered result, reading missing financial fields from existing work records; this keeps totals independent of the visible page without changing the external schema.
- Priority modal correction fields use transient React state only; coordinate editability is centralized in a tested helper to enforce editing only when validation is false.
- Operational column selectors use shared read-only, deterministically paginated distinct-value queries independent of the current page; preserve raw values for filtering, while work listing and counts retain their existing RPC contracts.
- Column filters explicitly marked as text must not participate in distinct-value queries; presence selectors use null/empty predicates instead of loading individual names to keep category queries small.
- Priority work filters resolve clients from active linked OS records before pagination, with CPF fallback only for missing client IDs; this preserves complete results without modifying the external schema.
- Work validation submissions use the explicit field whitelist in `src/lib/validacaoObra.ts` so display-only source fields cannot leak into updates.
- ODS fields in work validation use transient form state without extending the save whitelist, keeping interface-only edits separate from the existing update contract.
- Work quantitative catalogs and saved items use the shared `buscarTodos` reader with deterministic ordering to avoid truncation by the external API row limit.
- Additional themes inherit neutral base surfaces and override only semantic accent tokens and shared card/selection data-slot accents; light custom themes must not activate Tailwind dark variants or Sonner dark mode, and must not add per-user database preferences, so palette changes remain isolated from layout and base appearance.
- Surface color customization is theme-scoped browser presentation state via AppearanceProvider; pair overrides with tested WCAG AA foreground selection and keep contrast regression tests against global theme tokens to prevent unreadable colors.
- Sidebar imagery is a decorative theme-gated child inside the shared sidebar, with CSS-token overlay and contrast checks; this preserves desktop, collapsed and mobile navigation without duplicating layout or changing authentication.
- Bundle the sidebar's user-requested project-local image through a Vite source import so external deployments do not depend on Lovable's internal asset-serving route.
- MainHub icons share the HubIcon asset registry so category and shortcut drawings stay consistent while preserving user-provided artwork.
- Tranche changes in OS analysis are validated by the tested pure helper `src/lib/validacaoTranche.ts` against Prioritário rows and the client's other OSs, and written to `caderno` only after a successful analysis save; keeps the quota rule testable and the save RPC unchanged.
- Work change history reads the `get_historico_obra` RPC and diffs entries with `src/lib/historicoAlteracoes.ts`, which accepts both legacy full snapshots and compact audit diffs.
- Demand completion sets the linked works' `responsavel` from work numbers parsed by `src/lib/demandaObras.ts`; keeps parsing testable without the Supabase client.
- Hidden extra themes (Lavanda, Floresta) are gated by browser-local unlock state in `src/lib/temasExtras.ts`; presentation-only, no per-user DB preference.
- Demand deadline banner counts via tested pure helper `src/lib/alertaPrazoDemandas.ts` from existing `useDemandas` data; dismissal is session-only, no schema change.
- ODS linking in work validation uses tested helper `src/lib/vinculoOds.ts` and writes `ods.id_obra` plus `obra.ods/status_ods` immediately on Vincular; keeps the conflict rule testable and the save whitelist unchanged.
- Minhas Demandas is a status Kanban using native HTML5 drag; drop rules live in tested `src/lib/quadroDemandas.ts` and every drop goes through the existing status confirmation, so completing still updates the work's responsável.
- Importing OS coordinates from Prioritário uses tested `src/lib/coordenadasPrioritario.ts` (plain latitude/longitude, any validation state); fills the form only and never sets 'Coordenadas conferidas'.
- The ODS screen (`src/pages/OdsPage.tsx`, `src/hooks/useOds.ts`) queries `public.ods` directly and its summary cards aggregate the full filtered result via tested `src/lib/resumoOds.ts`; the table has no filter RPC, so status/direcionamento options are read as distinct values.
- Work-number and CPF search/filter inputs are normalized by tested `src/lib/normalizacaoBusca.ts` (strip leading zeros on numeric work numbers; CPF ignores punctuation and leading zeros via variants); DB stores work numbers without leading zeros.
- Analysis-screen presence uses volatile Realtime Presence (`usePresenca`), alert-only.
- Works XLSX export maps filtered RPC rows through tested `src/lib/obrasExportacao.ts` (`obraParaPlanilha`, `id_obra` as the first column) and downloads every filtered work via `listarTodasObrasFiltradas`, never just the visible page.
- OS analysis: `coordenada_x/y_solicitacao` = decimal degrees, `coordenada_x/y_utm` = UTM; the untyped pair is computed on screen by tested `converterCoordenadas`.
- OS map: Leaflet + keyless Esri satellite tiles.
- Prioritários list, XLSX and cards read one selection from `get_prioritarios_filtrados` (params built by tested `parametrosPrioritarios`); the direct-table query and old KPI RPCs are only a fallback while that function is missing, so matching rules change in both.
- `salvar_analise_os` receives the full analysis payload in one call; `useSalvarAnalise` rereads only the fields older function versions ignore and patches differences, never clearing a field that was not sent.
- SQL for functions deployed by the owner lives in `database/` and is checked against a throwaway local Postgres before delivery, because the external database cannot be reached from the repo.
