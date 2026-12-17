# Relatório técnico diário: Remoto
Data: 17/12/2026
Nome: Adilson Soares
Função: Programador Fullstack
Projeto: Website Softhard

## 1. O que foi feito

### Analytics e medição
- Foi integrada a medição Google Analytics 4 (GA4) no website, com Measurement ID `G-84D9H84QDV`.
- A integração acompanha visualizações de páginas da SPA, cliques em telefone/email, visualizações de artigos e projectos, e eventos de conversão.
- Os eventos `generate_lead` e `submit_application` só são enviados depois de a API confirmar a criação do registo com HTTP `201`; submissões descartadas pelo honeypot não contam como conversões.
- Foi implementado no CMS um painel de resumo com utilizadores activos, sessões, leads, candidaturas e origens de tráfego.
- Foi criada na API a rota administrativa `GET /api/admin/analytics/summary`, protegida para utilizadores CMS com função admin/editor e com cache privada de cinco minutos.

### Autenticação e acesso aos dados
- A primeira via considerada foi OAuth de utilizador. Foi criado um cliente OAuth Web, mas a aplicação External/Em produção não estava verificada pela Google; o fluxo foi bloqueado sem opção de continuação e não foi gerado refresh token. O client secret e o token não foram configurados na Vercel nem incluídos neste relatório.
- Para evitar depender da verificação OAuth, a solução foi alterada para a exportação GA4–BigQuery.
- A propriedade GA4 `16551947116` foi associada ao projecto Cloud `gen-lang-client-0765616253`, na região EU, com exportação diária e sem Streaming.
- Foi mantida apenas a exportação diária; o Google indicou que Streaming exige faturação activa e não era necessário para esta integração.
- O dataset esperado é `analytics_16551947116`. A exportação diária pode demorar até 24 horas a criar as primeiras tabelas e não recupera dados anteriores à associação.

### Implementação técnica da API
- A API foi adaptada para consultar a exportação GA4 no BigQuery usando a biblioteca `@google-cloud/bigquery` (`^9.7.2`).
- O modo BigQuery reutiliza as credenciais server-side da service account Firebase da API; não exige que essa identidade seja adicionada como utilizador da propriedade GA4.
- Principal da API identificado no ambiente local: `firebase-adminsdk-fbsvc@softhard-57d83.iam.gserviceaccount.com`. Nenhuma chave privada foi incluída no relatório ou no repositório.
- Foi atribuída a função `roles/bigquery.jobUser` à service account no projecto `gen-lang-client-0765616253`.
- O código consulta os últimos 30 dias completos, usando:
  - `is_active_user` para utilizadores activos;
  - eventos `session_start` para sessões;
  - `generate_lead` e `submit_application` para conversões;
  - campos de origem/campanha da exportação GA4 para agrupar sessões por origem de tráfego.
- A região BigQuery usada pela API é `EU`; o fuso horário pode ser definido por `GA4_BIGQUERY_TIME_ZONE` e, se omitido, usa `UTC`.
- Enquanto o dataset ou as tabelas ainda não existirem, a API devolve o erro explícito `GA4_BIGQUERY_EXPORT_NOT_READY`, em vez de apresentar métricas vazias como se a recolha tivesse sido concluída.

### Configuração e publicação
- Foram documentadas as variáveis server-side:
  - `GA4_PROPERTY_ID=16551947116`
  - `GA4_BIGQUERY_PROJECT_ID=gen-lang-client-0765616253`
  - `GA4_BIGQUERY_LOCATION=EU`
- As variáveis foram guardadas no ambiente Production da API na Vercel e o novo deploy terminou com sucesso.
- Foram actualizados o README da API, o README principal e este relatório.
- O código BigQuery foi enviado no commit `64248e9`; o estado do deploy foi registado no commit `a45202e`.

### CMS e conteúdos
- Foi implementada no CMS a gestão dos conteúdos da página inicial: slides do hero, destaques, secção de apresentação da Softhard e textos do OPS.
- Foram adicionados editores para os conteúdos das páginas “Sobre” e “Productos”.
- Foi criada uma fonte partilhada com os conteúdos padrão e os tipos das páginas institucionais.
- Foi implementada na API a leitura e validação dos conteúdos, incluindo endpoints administrativos protegidos e disponibilização dos dados públicos com cache.
- Foi adicionada ao site a integração dos novos conteúdos, mantendo os valores padrão como fallback caso a API esteja indisponível.
- Foi implementado o suporte para optimização e carregamento de imagens nos editores e um script para importar conteúdos iniciais para o Firestore sem substituir documentos existentes.

## 2. O que falta
- Aguardar que o dataset `analytics_16551947116` e as tabelas `events_YYYYMMDD` apareçam no BigQuery; o primeiro export pode demorar até 24 horas.
- Quando o dataset aparecer, conceder à service account da API `roles/bigquery.dataViewer` **ao nível do dataset**, sem atribuir essa função ao projecto inteiro.
- Confirmar o fuso horário configurado na propriedade GA4 e definir `GA4_BIGQUERY_TIME_ZONE` na API se for diferente de `UTC`.
- Validar a rota `/api/admin/analytics/summary` e o painel Analytics do CMS depois de existirem tabelas e permissões. Os dados começarão a acumular a partir da associação e o período de 30 dias ficará progressivamente preenchido.
- Validar a recepção dos eventos no GA4 (DebugView/Realtime), incluindo as conversões.
- Rever a política de privacidade e o consentimento aplicável ao tracking.
- Confirmar o ambiente/projecto Firebase que deve receber os conteúdos iniciais; após confirmação, executar `npm run seed:site-content --workspace=api` e verificar os dados no Firestore.
- Validar a edição no CMS e a apresentação pública com a API e o Firebase configurados.
- Analisar outros conteúdos ainda fixos no site, incluindo textos das páginas Serviços, Portfólio, Notícias, Talentos e Contactos, além de metadados SEO.

## 3. Bloqueios
- A aplicação OAuth External não estava verificada pela Google. O ecrã não apresentou opção para continuar; por isso, o fluxo OAuth foi abandonado e nenhum refresh token foi produzido.
- A associação GA4–BigQuery está correcta (projecto `gen-lang-client-0765616253`, região EU, exportação diária), mas o dataset ainda não estava visível durante a validação. Sem o dataset não foi possível atribuir `roles/bigquery.dataViewer` nem consultar métricas reais.
- O sandbox BigQuery não tem custo financeiro dentro dos limites aplicáveis, mas tem limites de armazenamento (10 GB) e retenção (tabelas expiram após 60 dias); o Streaming não foi activado.
- A chave JSON da service account criada anteriormente não concede, por si só, acesso à propriedade GA4. A solução actual usa a service account já configurada para a API e permissões BigQuery específicas.
- A importação inicial e os testes integrados dos conteúdos continuam dependentes da confirmação do ambiente Firebase correcto.
- O build do CMS concluiu com sucesso, mas apresentou um aviso de bundle acima de 500 kB; o aviso não impediu a geração do build.

## 4. Resumo da situação atual
- O tracking GA4, o painel de métricas do CMS e a rota administrativa estão implementados.
- A leitura de métricas foi migrada para a exportação BigQuery. As variáveis da API foram configuradas e o deploy Production foi concluído.
- A service account da API já tem `roles/bigquery.jobUser` no projecto BigQuery. Falta a permissão `roles/bigquery.dataViewer` no dataset, que ainda não apareceu, e a chegada das primeiras tabelas diárias.
- O build da API passou. A integração ainda não foi validada com dados reais; antes da primeira exportação, o endpoint informa que os dados BigQuery não estão prontos.
- O conteúdo inicial do site continua disponível como fallback, mas ainda não foi carregado no Firestore.
- As alterações de conteúdo e a validação integrada em produção permanecem dependentes da confirmação do projecto Firebase e da autorização de publicação correspondente.

## 5. Observações adicionais
- A rota de Analytics é acessível apenas a utilizadores CMS admin/editor e devolve métricas agregadas; mantém cache em memória de cinco minutos.
- A consulta BigQuery usa os últimos 30 dias completos. Como a exportação é diária e não retroactiva, os dados históricos anteriores à associação não aparecem no dataset; o painel vai ganhar cobertura à medida que os dias forem exportados.
- O website só inicializa o tracking GA4 em produção. As conversões de leads e candidaturas são contabilizadas quando a API confirma a criação com resposta `201`.
- O endpoint público de conteúdos usa cache CDN com `s-maxage=60` e `stale-while-revalidate=300`; alterações publicadas podem levar até cerca de um minuto para aparecer para todos os visitantes.
- O script de importação preserva documentos existentes e não foi executado nesta tarefa, para evitar alterações num ambiente Firebase não confirmado.
- O `npm run build --workspace=api` passou após a implementação BigQuery. A instalação de dependências também reportou 8 alertas de auditoria (7 moderados e 1 alto); não foram aplicadas actualizações automáticas.
- Referências técnicas: [Configurar exportação BigQuery no GA4](https://support.google.com/analytics/answer/9823238?hl=pt) e [Esquema da exportação BigQuery do GA4](https://support.google.com/analytics/answer/7029846?hl=en).
