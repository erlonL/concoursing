<p align="center">
  <img src="docs/assets/concoursing-logo.svg" alt="Concoursing — Estudos para concursos" width="360" />
</p>

<p align="center">
    Pratique questões, acompanhe seu desempenho e organize o que precisa revisar.
</p>

<p align="center">
  <a href="#objetivo">Objetivo</a> ·
  <a href="#recursos">Recursos</a> ·
  <a href="#comece-a-estudar">Comece a estudar</a> ·
  <a href="docs/desenvolvimento.md">Documentação técnica</a>
</p>

![Demonstração do modo cronometrado do Concoursing, resolvendo questões com tempo contado.](docs/assets/demo-cronometrado.gif)

## Objetivo

O **Concoursing** é uma aplicação de estudos para concursos públicos. Seu objetivo é ajudar você a transformar questões resolvidas em uma rotina de prática e revisão: escolher o que estudar, identificar dificuldades e retomar o conteúdo com suas próprias anotações.

O MVP tem foco na prova de **Analista de Inteligência Artificial do TJ-RJ**, com **69 questões com gabarito definitivo da FGV**. O projeto tem como objetivo atender outros concursos no futuro.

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

## Comece a estudar (salvo localmente)

**[Veja o site](https://erlonl.github.io/concoursing/)**

## Comece a estudar (build your own)

Tenha **Node.js 22.13 ou superior** e **npm 11** instalados. Na pasta do projeto:

```sh
cd app
npx npm@11 ci
npm run dev
```

Abra **[127.0.0.1:3001](http://127.0.0.1:3001)** no navegador. Suas sessões, respostas, questões salvas e notas ficam no `localStorage` do navegador; não há servidor nem banco de dados.

## Próximos passos

- [ ] Concluir a validação final do MVP (experiência e requisitos)
- [ ] Permitir a seleção de outros concursos
- [ ] Adicionar um tutor com IA

## Explore o projeto

| Documento | O que você encontra |
| --- | --- |
| [Guia de uso](docs/guia-de-uso.md) | Sessões, notas, resultados e regras de contagem. |
| [Desenvolvimento](docs/desenvolvimento.md) | Instalação, banco de dados, backup e verificações. |
| [Implantação](docs/implantacao.md) | Do pull request ao site no GitHub Pages, verificação local e reversão. |
| [Requisitos do agente](docs/agent-nfr.md) | Regras brandas do serviço de IA local; as regras rígidas são código. |
| [Pesquisa do tutor](docs/agent-pesquisa.md) | Como `WebSearch` e `WebFetch` se comportam hoje e o que isso pede da ferramenta própria. |
| [Sistema de design](design/system/README.md) | Fundamentos visuais, componentes e padrões de tela. |
| [Escopo e arquitetura](docs/egm/fgv-study-app.md) | Planejamento do produto e decisões técnicas. |
| [Validação do MVP](docs/egm/first_slice_report.md) | Evidências de verificação e pendências de aceitação. |
| [Auditoria das questões](data/fgv/audit.md) | Origem, gabarito e revisão de cada questão. |

## Licença

O código é distribuído sob a [licença MIT](LICENSE). As provas, questões e gabaritos em `data/`, assim como o conteúdo derivado deles, pertencem aos seus respectivos autores e não são cobertos por essa licença.
