# Panthera LinkedIn

Seu ano no LinkedIn em um cartão animado, com gráficos e dicas para achar emprego.

**Powered by Mariana BS**

![Cartão de exemplo, com números inventados](img/exemplo.gif)

## Como usar

1. Abra o `index.html` com dois cliques.
2. No LinkedIn, abra as [estatísticas de conteúdo](https://www.linkedin.com/analytics/creator/content/?metricType=IMPRESSIONS&timeRange=past_365_days), escolha 365 dias e clique em Exportar.
3. Envie o arquivo `AggregateAnalytics_….xlsx`, escolha as métricas, a cor e o desenho, e baixe o GIF.

Para ver também candidaturas, vagas salvas, conexões e convites, [peça uma cópia dos seus dados](https://www.linkedin.com/mypreferences/d/download-my-data) e envie o `.zip` junto.

## O que tem

- **Três cartões:** Meu ano, Quero emprego e Gráficos. Todos em GIF ou imagem parada, com a sua foto e as métricas que você escolher.
- **Oito desenhos em movimento:** fitas, metal líquido, ondas, espiral, aurora, relevo, velocidade e garras.
- **A cor que quiser:** sete paletas metálicas prontas ou qualquer outra cor.
- **Gráficos:** impressões por dia, calendário do ano, dia da semana, engajamento, seguidores, e quem vê você por nível, cargo, setor, cidade e tamanho de empresa.
- **Para achar emprego:** dia em que você mais aparece, quanto do público decide contratação, onde a sua busca trava, vagas e recrutadores das empresas de quem vê você, e um texto pronto para o currículo.

## Privacidade

O arquivo é lido no seu navegador. A página não tem servidor, rastreio nem chamada externa, e a política de segurança dela bloqueia envio de dados.

## Limites

- O LinkedIn não exporta visitas ao perfil, respostas nem entrevistas. Esses números são preenchidos à mão.
- O export não desconta quem deixou de seguir, por isso os novos seguidores podem passar do total.
- Porcentagens "menos de 1%" contam como zero, então "público que decide" é o valor mínimo.
- A leitura do `.zip` da conta foi testada com arquivos de exemplo, ainda não com um export real.

## Desenvolvimento

`npm run servir` abre em `http://localhost:8137` e `npm run teste` roda os testes. Precisa do Node 22 ou mais novo. Não há dependências para instalar.

Ideia inspirada no [LinkedIn Wrapped](https://alexcolhoun.com/wrapped) de Alex Colhoun, com código escrito do zero. Projeto independente, sem vínculo com o LinkedIn. Fontes Inter e Mr De Haviland sob a licença OFL, na pasta `fontes`.
