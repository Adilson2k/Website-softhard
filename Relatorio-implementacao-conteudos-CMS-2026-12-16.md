# Relatório diário: Remoto
Data: 16/12/2026
Nome: Adilson Soares
Função: Programador Fullstack
Projeto: Website Softhard

## 1. O que foi feito
- Foi integrada a medição GA4 no website, usando o Measurement ID `G-84D9H84QDV`, com registo de visualizações de páginas da SPA, cliques em telefone/email, visualizações de artigos e projectos, e conversões de leads e candidaturas após submissão aceite pela API.
- Foi implementado no CMS um painel de resumo de Analytics com utilizadores activos, sessões, leads, candidaturas e origens de tráfego.
- Foi criada na API uma rota administrativa para consultar métricas agregadas da propriedade GA4 `16551947116`, com cache em memória de cinco minutos e acesso protegido.
- Foi implementada no CMS a gestão dos conteúdos da página inicial: slides do hero, destaques, secção de apresentação da Softhard e textos do OPS.
- Foram adicionados editores para os conteúdos das páginas “Sobre” e “Productos”.
- Foi criada uma fonte partilhada com os conteúdos padrão e os tipos das páginas institucionais.
- Foi implementada na API a leitura e validação dos conteúdos, incluindo endpoints administrativos protegidos e disponibilização dos dados públicos com cache.
- Foi adicionada ao site a integração dos novos conteúdos, mantendo os valores padrão como fallback caso a API esteja indisponível.
- Foi implementado o suporte para optimização e carregamento de imagens nos editores e um script para importar conteúdos iniciais para o Firestore sem substituir documentos existentes.
- Foram actualizadas as documentações da API e do projecto.
- As validações concluídas passaram: builds da API, do website e do CMS; verificações de tipos do CMS e do script de importação.

## 2. O que falta
- Aguardar a criação do dataset/tabelas do export diário e conceder à service account da API `roles/bigquery.dataViewer` no dataset `analytics_16551947116`.
- Após o dataset aparecer, validar as métricas reais no CMS; o export diário pode demorar até 24 horas.
- Após configurar as credenciais, fazer deploy e validar a recepção de eventos no GA4 (DebugView/Realtime), incluindo as conversões.
- Rever a política de privacidade e o consentimento aplicável ao tracking.
- Confirmar o ambiente/projecto Firebase que deve receber os conteúdos iniciais.
- Após a confirmação, executar `npm run seed:site-content --workspace=api` e verificar os dados no Firestore.
- Validar a edição no CMS e a apresentação pública com a API e o Firebase configurados.
- Fazer deploy das alterações após autorização.
- Analisar outros conteúdos ainda fixos no site, incluindo textos das páginas Serviços, Portfólio, Notícias, Talentos e Contactos, além de metadados SEO.

## 3. Bloqueios
- A interface do GA4 rejeitou o endereço da service account como não sendo uma Conta Google. O domínio actualmente usado é um subdomínio de teste da Vercel e não há uma conta Workspace/Cloud Identity; por isso, a delegação de domínio não é uma opção neste momento.
- A autenticação OAuth foi bloqueada porque a aplicação External não está verificada; não foi gerado nem guardado refresh token. O caminho foi alterado para exportação diária do GA4 ao BigQuery.
- A associação GA4–BigQuery foi criada no projecto `gen-lang-client-0765616253`, localização EU, sem exportação Streaming. A exportação pode demorar até 24 horas e o sandbox gratuito tem limites de armazenamento e retenção.
- A service account da API já tem `roles/bigquery.jobUser` no projecto BigQuery. O dataset `analytics_16551947116` ainda não aparece, por isso o acesso `roles/bigquery.dataViewer` e a validação de dados ficam pendentes.
- A importação inicial e os testes integrados em produção dependem da confirmação do ambiente Firebase correcto.
- O código da integração BigQuery foi enviado no commit `64248e9` e o deploy da API terminou com sucesso. A ligação ainda não tem tabelas exportadas.
- O build do CMS concluiu com sucesso, mas apresentou um aviso de bundle acima de 500 kB. O aviso não impediu a geração do build.

## 4. Resumo da situação atual
- O tracking GA4 e o painel de métricas do CMS estão implementados. A API consulta a exportação BigQuery usando a service account Firebase; o projecto está configurado, o deploy concluiu e a função `BigQuery Job User` foi atribuída. A validação de dados reais depende do dataset/tabelas aparecerem e da função `BigQuery Data Viewer` no dataset.
- A gestão de conteúdos da página inicial, “Sobre” e “Productos” está implementada no código e integrada entre CMS, API e website.
- Os conteúdos padrão continuam disponíveis como fallback, mas ainda não foram carregados no Firestore.
- O build da API passou; até haver tabelas diárias no BigQuery e acesso de leitura ao dataset, o endpoint Analytics não consegue devolver métricas reais.
- O deploy da API foi concluído. A validação integrada aguarda a primeira exportação diária e a permissão de leitura no dataset.

## 5. Observações adicionais
- O site só inicializa o tracking GA4 em produção. As conversões de leads e candidaturas são contabilizadas quando a API confirma a criação com resposta `201`; submissões descartadas pelo honeypot não são contadas como conversões.
- A rota de Analytics consulta os últimos 30 dias completos no BigQuery, com cache de cinco minutos. O caminho BigQuery não requer uma credencial OAuth de utilizador nem acesso directo da service account à propriedade GA4; a service account da API precisa de `BigQuery Job User` no projecto e `BigQuery Data Viewer` no dataset.
- O endpoint público de conteúdos usa cache CDN com `s-maxage=60` e `stale-while-revalidate=300`; por isso, alterações publicadas podem levar até cerca de um minuto para aparecer para todos os visitantes.
- O script de importação preserva documentos existentes e não foi executado nesta tarefa, para evitar alterações num ambiente Firebase não confirmado.
