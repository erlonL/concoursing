<p align="center">
  <img src="docs/assets/concoursing-logo.svg" alt="Concoursing — Estudos para concursos" width="360" />
</p>

<h1 align="center">Sua próxima aprovação começa com uma boa rotina.</h1>

<p align="center">
  Pratique questões, organize suas revisões e acompanhe sua evolução.<br />
  O Concoursing reúne seu estudo para concursos em um só lugar.
</p>

<p align="center">
  <a href="#objetivo">Objetivo</a> ·
  <a href="#recursos">Recursos</a> ·
  <a href="#comece-a-estudar">Comece a estudar</a> ·
  <a href="docs/desenvolvimento.md">Documentação técnica</a>
</p>

<p align="center"><strong>Em desenvolvimento · Interface em português · Dados salvos localmente</strong></p>

![Tela inicial do Concoursing, com objetivo de estudo, indicadores de progresso e acesso à prática de questões.](docs/assets/concoursing-dashboard.png)

## Objetivo

O **Concoursing** é uma aplicação de estudos para concursos públicos. Seu objetivo é ajudar você a transformar questões resolvidas em uma rotina de prática e revisão: escolher o que estudar, identificar dificuldades e retomar o conteúdo com suas próprias anotações.

O MVP tem foco no cargo de **Analista de Inteligência Artificial do TJ-RJ**, com **69 questões com gabarito definitivo da FGV**, distribuídas entre Português, Legislação e Ética e Conhecimentos Específicos. A FGV é a fonte do banco inicial; o projeto tem como objetivo atender outros concursos no futuro.

## Recursos

| No seu estudo | Como o Concoursing ajuda |
| --- | --- |
| **Prática com foco** | Escolha a área e a quantidade de questões. Seleções menores são sorteadas sem repetição. |
| **Revisão ou cronômetro** | Estude no modo revisão ou defina um limite de tempo por questão. |
| **Sessões que continuam de onde você parou** | Retome uma sessão com as respostas e a ordem das alternativas preservadas. |
| **Questões salvas e notas** | Marque questões para depois e registre observações por questão e sessão, com busca na biblioteca de notas. |
| **Resultados e progresso** | Consulte acertos, cobertura do banco, tempo de resposta e histórico. Abra cada questão para revisar sua resposta. |

### Um fluxo simples para estudar

1. **Monte sua sessão.** Escolha uma área, a quantidade de questões e o modo de estudo.
2. **Pratique no seu ritmo.** Responda, faça anotações e salve o que merece atenção.
3. **Revise com contexto.** Confira os resultados e volte às questões com suas respostas e notas.

Veja os detalhes no [guia de uso](docs/guia-de-uso.md).

## Comece a estudar

Tenha **Node.js 22.13 ou superior** e **npm 11** instalados. Na pasta do projeto:

```sh
cd app
npx npm@11 ci
npm run dev
```

Abra **[127.0.0.1:3001](http://127.0.0.1:3001)** no navegador. Suas sessões, respostas, questões salvas e notas ficam no `localStorage` do navegador; não há servidor nem banco de dados.

### Publicação no GitHub Pages

O site é exportado como arquivos estáticos (`npm run build` gera `app/out/`). O workflow `.github/workflows/deploy-pages.yml` publica a cada push na `main`; em *Settings → Pages*, escolha **Source: GitHub Actions**. Como os dados ficam no navegador, o progresso não é compartilhado entre dispositivos.

Para configuração, testes e backup, consulte o [guia de desenvolvimento](docs/desenvolvimento.md).

## Estado do projeto

O Concoursing está na fase de validação do MVP para uso pessoal e local. A interface já inclui prática, revisão, histórico, questões salvas, notas e acompanhamento de progresso. Os fluxos principais passaram por verificações de navegador; a aceitação final da experiência e dos requisitos ainda está pendente.

A seleção de outros concursos e o tutor com IA fazem parte dos próximos passos. O estudo atual funciona sem serviço de IA.

## Explore o projeto

| Documento | O que você encontra |
| --- | --- |
| [Guia de uso](docs/guia-de-uso.md) | Sessões, notas, resultados e regras de contagem. |
| [Desenvolvimento](docs/desenvolvimento.md) | Instalação, banco de dados, backup e verificações. |
| [Sistema de design](design/system/README.md) | Fundamentos visuais, componentes e padrões de tela. |
| [Escopo e arquitetura](docs/egm/fgv-study-app.md) | Planejamento do produto e decisões técnicas. |
| [Validação do MVP](docs/egm/first_slice_report.md) | Evidências de verificação e pendências de aceitação. |
| [Auditoria das questões](data/fgv/audit.md) | Origem, gabarito e revisão de cada questão. |
