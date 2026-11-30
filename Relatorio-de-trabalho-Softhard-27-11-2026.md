# Relatório de Status – Website Softhard

**Data:** 27/11/2026
**Nome:** Adilson Soares
**Função:** Programador Fullstack
**Projecto:** Website Softhard

## 1. O que foi feito

- Corrigida a construção dos endereços da API no website e no CMS, evitando rotas incorrectas quando `VITE_API_URL` contém apenas o domínio.
- Ajustada a normalização das origens CORS da API para remover barras finais e manter a validação da origem do CMS.
- Mantido o controlo de acesso do CMS; o acesso administrativo continua restrito a contas autorizadas.
- Adicionada à página inicial uma faixa animada com os logótipos de oito clientes: NP Gandour Angola, Refriango, Chef's Borges, Restaurante Ceano, Royal, Torinho Eventos, Delicate Angola e Restaurante Moquecas. Os cartões têm dimensões uniformes, a animação pausa ao passar o rato ou focar a faixa e respeita a preferência por movimento reduzido.
- Reorganizado o blogue do `website-softhard` com um artigo principal, outros posts em destaque e categorias por baixo. O conteúdo continua ligado às publicações da API/CMS.
- Adicionada à página inicial uma secção de equipa com Denilson Costa (CEO), Vanessa Costa (Directora de RH), André Bravo (Director Tecnológico), Husmane André (Coordenador de Operações) e Josué Muanza (Coordenador de Artes Gráficas). Os perfis permitem navegação entre membros; fotografias e biografias ficam por acrescentar quando forem disponibilizadas.
- Ampliado o footer com fundo escuro contrastante, atalhos para páginas e serviços, localização, email, telefones e acesso aos contactos.
- Realizada uma análise do SEO actual. Foram identificadas melhorias prioritárias, incluindo sitemap XML, URLs canónicas, metadados Open Graph e pré-renderização individual dos artigos do blogue. Estas recomendações ainda não foram implementadas.
- Executado `npm run build` para API, CMS e website na validação anterior; a compilação terminou com sucesso. O build do CMS apresentou apenas um aviso não bloqueante sobre o tamanho de um bundle.
- Executado `npm run build --workspace=web` após as alterações recentes do website; compilação concluída com sucesso.
- Alterações anteriores enviadas para o GitHub na branch `main`:
  - `185e7fc` — correcções de URL da API e CORS do CMS.
  - `03ad502` — restantes alterações locais de website, CMS, API, documentação e logótipos.
- As alterações recentes de blogue, equipa e footer foram feitas depois desses commits e ainda estão locais, sem novo commit ou envio.

## 2. O que falta

- Confirmar, após o deploy, que `VITE_API_URL` do CMS aponta para a API com o sufixo `/api`.
- Confirmar que `CORS_ORIGIN` efectivo na API de produção inclui exactamente a origem do CMS, e voltar a testar a preflight e o login.
- Implementar as melhorias de SEO recomendadas: sitemap, canonical, imagens/metadados sociais e SEO específico para cada artigo publicado.
- Configurar o Google Search Console, submeter o sitemap e acompanhar a indexação.
- Receber fotografias e biografias aprovadas dos membros da equipa para substituir os espaços de perfil.
- Rever e enviar para o GitHub as alterações locais recentes de blogue, equipa e footer.

## 3. Bloqueios

- Antes da publicação das correcções mais recentes, a preflight CORS da API em produção respondeu `403` para a origem do CMS. A configuração efectiva no Vercel precisa de ser confirmada após o deploy; sem a origem correcta, o login não consegue validar a função do utilizador.
- O build do CMS mantém um aviso não bloqueante de bundle superior a 500 kB.
- As fotografias e biografias da equipa ainda não foram fornecidas.

## 4. Resumo da situação actual

- As correcções de API/CORS e as alterações anteriores foram enviadas para `main`; as alterações de interface feitas depois desses commits ainda não foram enviadas.
- A faixa de clientes está implementada e os oito ficheiros de imagem foram carregados e verificados no navegador.
- O blogue passou a apresentar destaques editoriais seguidos das categorias e continua preparado para os artigos publicados pelo CMS.
- A página inicial inclui a equipa indicada e um footer expandido, ambos compilados com sucesso no build do website.
- A correcção do acesso ao CMS depende da confirmação do CORS e do URL da API no ambiente de produção após o deploy.
- A análise de SEO foi concluída, mas as melhorias propostas permanecem pendentes de implementação.

## 5. Observações adicionais

- Os ficheiros locais de credenciais (`.env` e conta de serviço) foram mantidos fora do Git.
- Não se recomenda remover a autorização do CMS; a gestão de artigos, leads e utilizadores deve continuar restrita a contas autorizadas.
- O Google não usa a meta tag `keywords` para classificar páginas; o foco deve ser conteúdo útil, metadados únicos, indexação correcta e dados estruturados válidos.