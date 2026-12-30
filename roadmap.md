# Roadmap

- [x] Oceano e Botânico com paletas aprovadas, selos e colunas com cores distribuídas; contraste e Caderno, Obras e Minhas Demandas conferidos com dados fictícios, em computador e celular.

- [x] Minhas Demandas: rolagem individual por coluna, área compacta de Canceladas e cancelamento nos detalhes com confirmação; 305 testes passaram e fluxo conferido no navegador com dados fictícios. Gravação autenticada real não exercitada por ausência de sessão.

- [x] Nenhuma mensagem crua do banco aparece na tela: todos os avisos de erro passam por mensagemErroSegura (src/lib/mensagemErro.ts).

- [x] Logs de Auditoria mostram o número da obra e da OS, por uma função só para administradores; SQL testado em banco local.
- [ ] Executar get_logs_auditoria.sql no banco externo; até lá a tela de Logs de Auditoria mostra erro. Depende do proprietário.

- [x] Tranche na análise da OS liberada para operador chefe e operador; consultor só visualiza.
- [x] Obras e Prioritários sem consulta alternativa: lista, cards, XLSX e opções de filtro só pelas funções, com erro visível.

- [x] Opções de filtro de Localidades só pela função do banco, sem reserva; SQL testado em banco local.
- [x] Telas de Importação e Histórico OS removidas, com rotas, links, tipos e consultas.
- [ ] Executar remover_filtros_historico_os.sql no banco externo para apagar a função sem uso; depende do proprietário.

- [x] Obras: filtros com várias opções resolvidos no banco em uma consulta (lista, XLSX e cards); SQL testado em banco local e igual ao atual nos casos de uma opção.
- [x] Executar get_obras_filtradas.sql no banco externo; até lá, marcar mais de uma opção em Obras mostra aviso. Depende do proprietário.
- [x] Dados da análise no XLSX do Caderno pela mesma função e sem consulta alternativa (item 4).
- [ ] Executar a atualização get_caderno_filtrado_filtros_exportacao.sql no banco externo; depende do proprietário.

- [x] Vincular ODS, TXT de UCs e Concluir demanda gravados em uma única transação, com reserva em etapas; SQL testado em banco local com consultor e operador.
- [x] salvar_analise_os acusa erro quando a alteração é bloqueada (consultor); testado em banco local.
- [x] Executar gravacoes_em_uma_etapa.sql e o novo salvar_analise_os.sql no banco externo; depende do proprietário.

- [x] Prioritários: lista, XLSX e cards pela mesma função; SQL testado em banco local, 282 testes e compilação OK, tela conferida com dados simulados com e sem a função.
- [x] Análise da OS gravada em uma única chamada, com reserva para a função antiga; SQL testado em banco local.
- [x] Executar salvar_analise_os.sql e get_prioritarios_filtrados.sql no banco externo; depende do proprietário.

- [x] Filtro Controle OS com múltiplas opções no Caderno e XLSX; 271 testes e compilação OK, seleção/limpeza/persistência/download conferidos com dados simulados.
- [ ] Executar get_caderno_filtrado_filtros.sql no banco externo para ativar Controle OS e Localidade; depende do proprietário.

- [x] Filtro multi-seleção de localidade no Caderno e exportação; 270 testes e compilação OK, seleção/persistência/XLSX conferidos no navegador com dados simulados.

- [x] Gerar TXT na obra com seleção de UCs, confirmação, gravação e download; 263 testes e compilação OK, seleção e download exercitados no navegador com dados simulados. Gravação real autenticada não exercitada.

- [x] Incluir os quatro campos da análise da OS nos XLSX do Caderno; testes do mapeamento e lotes passaram, compilação OK. Download autenticado não exercitado.

- [x] Resultado Cadastrar EnbPar com bloqueio de gravação sem tranche e identificação verde.
- [x] Importar TXT de UCs conferindo todas as linhas nas OSs da obra, salvar, baixar e substituir.
- [x] Testes das regras e download TXT conferidos; compilação OK. Salvamento nas telas autenticadas não exercitado por ausência de sessão.
- [x] Exibir e salvar CPF validado, validação do nome e nome validado na análise da OS.
- [x] Adicionar histórico da OS no lado direito do cabeçalho da análise.
- [x] Gravar explicitamente CPF validado, validação do nome e nome validado na análise retornada pelo salvamento.
