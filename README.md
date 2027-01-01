# Panthera LinkedIn

Seu ano no LinkedIn em um cartão animado, com gráficos e dicas para achar emprego.

**Powered by Mariana BS**

![Cartão de exemplo, com números inventados](img/exemplo.gif)

## Como usar

1. Abra o `index.html` com dois cliques.
2. No LinkedIn, abra as [estatísticas de conteúdo](https://www.linkedin.com/analytics/creator/content/?metricType=IMPRESSIONS&timeRange=past_365_days), escolha 365 dias e clique em Exportar.
3. Selecione o arquivo `AggregateAnalytics_….xlsx`, escolha as métricas, a cor e o desenho, e baixe o GIF.

Para ver também candidaturas, vagas salvas, conexões e convites, [peça uma cópia dos seus dados](https://www.linkedin.com/mypreferences/d/download-my-data) e selecione o `.zip` junto.

## O que tem

- **Três cartões:** Meu ano, Quero emprego e Gráficos. Todos em GIF ou imagem parada, com a sua foto e as métricas que você escolher.
- **Oito desenhos em movimento:** fitas, metal líquido, ondas, espiral, aurora, relevo, velocidade e garras.
- **A cor que quiser:** sete paletas metálicas prontas ou qualquer outra cor.
- **Gráficos:** impressões por dia, calendário do ano, dia da semana, engajamento, seguidores, e quem vê você por nível, cargo, setor, cidade e tamanho de empresa.
- **Quem segue e quem vê, lado a lado:** quando o export traz as duas abas demográficas, cada público tem os próprios gráficos e números.
- **Para achar emprego:** melhor dia para postar, quanto do público decide contratação, onde a sua busca trava, vagas e recrutadores das empresas do seu público, e um texto pronto para o currículo.

## Privacidade

**O Panthera LinkedIn não envia nem retém os dados importados.** O processamento é local, no navegador, sem backend de processamento de dados.

- Arquivos Excel, CSV e ZIP, fotos e informações digitadas são processados temporariamente na memória da página. A aplicação não mantém uma cópia desses dados após o uso.
- Não é necessário criar conta ou informar credenciais. O projeto não possui banco de dados e não utiliza `localStorage`, `sessionStorage`, IndexedDB, cookies de rastreamento ou ferramentas de analytics.
- Os arquivos GIF e PNG exportados e os textos copiados são disponibilizados somente por ação do usuário e permanecem sob seu controle.
- Os dados não são utilizados para publicidade, treinamento de IA ou compartilhamento automático com terceiros.
- A política de segurança de conteúdo (CSP) restringe as conexões da aplicação; scripts, fontes e imagens do projeto são hospedados junto à página.
- Links externos, incluindo buscas de vagas e recrutadores, levam ao LinkedIn e podem enviar os termos escolhidos ao serviço de destino. O serviço de hospedagem pode manter registros técnicos de acesso, sujeitos à política de privacidade do respectivo provedor.

O código-fonte está disponível neste repositório para inspeção.

## Limites

- O LinkedIn não exporta visitas ao perfil, respostas nem entrevistas. Esses números são preenchidos à mão.
- O export não desconta quem deixou de seguir, por isso os novos seguidores podem passar do total.
- O melhor dia para postar usa só os posts mais vistos, até 50, que é o que o LinkedIn exporta. Com menos de 10 posts ele não aparece.
- Alguns exports trazem uma aba demográfica só e não dizem se ela é de quem segue ou de quem vê. Nesse caso o texto fala em "seu público".
- Em algumas contas, o export de 365 dias vem sem a lista de posts e com alcance zerado. A página avisa e sugere exportar um período menor.
- Porcentagens "menos de 1%" contam como zero, então "público que decide" é o valor mínimo.
- A leitura do `.zip` da conta foi testada com arquivos de exemplo, ainda não com um export real.

## Desenvolvimento

`npm run servir` abre em `http://localhost:8137` e `npm run teste` roda os testes. Precisa do Node 22 ou mais novo. Não há dependências para instalar.

Ideia inspirada no [LinkedIn Wrapped](https://alexcolhoun.com/wrapped) de Alex Colhoun, com código escrito do zero. Projeto independente, sem vínculo com o LinkedIn. Fontes Inter e Mr De Haviland sob a licença OFL, na pasta `fontes`.
