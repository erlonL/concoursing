# Guia de desenvolvimento

[← Voltar ao README](../README.md)

## Requisitos e instalação

- Node.js 22.13 ou superior e npm 11 para executar a aplicação.
- Python 3 e Poppler (`pdftotext`) para validar os arquivos de origem.

```sh
cd app
npx npm@11 ci
npm run db:migrate
npm run dev
```

A aplicação escuta apenas em `127.0.0.1:3001`.

## Banco de dados

O arquivo SQLite padrão é `app/data/study.db`. Defina `STUDY_DB_PATH` como um caminho absoluto para usar outro local. O banco, os arquivos WAL, as configurações locais e os artefatos de build devem ficar fora do controle de versão.

A migração inicial versionada é aplicada no primeiro acesso ao banco e também pode ser executada com `npm run db:migrate`.

A aplicação usa Drizzle no servidor com o driver SQLite nativo do Node, por meio do proxy SQLite do Drizzle. Essa implementação difere do `better-sqlite3` previsto no projeto, pois o pacote não estava disponível no ambiente de build restrito. A API SQLite do Node é experimental no Node 22. A escolha do driver precisa ser resolvida antes de uma versão compartilhada.

## Backup e restauração

Na raiz do repositório, crie um backup:

```sh
python3 scripts/backup_app.py app/data/study.db
```

Pare a aplicação e restaure o backup escolhido para um caminho novo:

```sh
python3 scripts/restore_app.py backups/<nome-do-backup> app/data/restored.db
```

A restauração recusa sobrescrever um arquivo existente e verifica o hash do SQLite, a migração do esquema e a revisão do banco de questões. Para usar a cópia restaurada, configure `STUDY_DB_PATH` com seu caminho absoluto.

O backup do Postgres do agente e a restauração combinada pertencem à futura etapa do serviço de IA.

## Verificações

Para validar a prova de origem, execute na raiz:

```sh
python3 data/fgv/scripts/validate_exam.py \
  data/fgv/analista-judiciario-tecnologia-da-informacao-analista-de-inteligencia-artificial-ns-a15-analistaia-tipo-1.pdf \
  data/fgv/output/analistaia-tipo-1.json
```

Na pasta `app/`:

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run test:browser
```

Instale o Chromium uma vez com `npx playwright install chromium` antes de executar os testes de navegador.

A suíte de navegador cobre `localhost` e `127.0.0.1`. Ela inicia um servidor próprio na porta 3101, usa a saída `.next-e2e` e cria um banco SQLite temporário a cada execução. Capturas e traces de falhas ficam em `app/test-results/`. Erros não tratados no navegador fazem a suíte falhar.

Para verificar também a aplicação em modo de produção:

```sh
STUDY_BUILD_DIR=.next-e2e npm run build
STUDY_E2E_PRODUCTION=1 npm run test:browser
```

## Agente local

O serviço do agente (`agent/`) é opcional: sem ele a prática funciona normalmente e o app mostra "IA indisponível". Ele exige [uv](https://docs.astral.sh/uv/) e Python 3.12 ou superior. As regras rígidas da API são código em `agent/src/agent_service/domain/`; os [requisitos não funcionais](agent-nfr.md) cobrem o restante.

```sh
cd agent
cp config.example .env   # opcional; os valores padrão já servem para o desenvolvimento local
uv sync
uv run agent
```

O serviço escuta em `127.0.0.1:8000` e recusa iniciar com um host fora de loopback. Confira com `curl 127.0.0.1:8000/health`. A lista `AGENT_ALLOWED_ORIGINS` deve conter a origem do app (`http://127.0.0.1:3001` e `http://localhost:3001` por padrão).

Para o app encontrar o agente, defina `NEXT_PUBLIC_AGENT_URL=http://127.0.0.1:8000` em `app/.env.local` (veja `app/config.example`) e reinicie o `npm run dev`. O Next.js grava a variável no bundle durante o build, então ela só vale para desenvolvimento local; o build do GitHub Pages não a define.

Verificações do agente, dentro de `agent/`:

```sh
uv run pytest
uv run ruff check .
uv run ruff format --check .
uv run python scripts/export_contract.py --check
```

O contrato com o app é `agent/contract/openapi.json`, gerado dos modelos do domínio. Depois de mudar um modelo, rode `uv run python scripts/export_contract.py` no `agent/` e `npm run gen:contract` no `app/`; `npm run contract:check` falha se os tipos do app estiverem desatualizados.

### Conversa com o tutor

Com o agente rodando e `NEXT_PUBLIC_AGENT_URL` definida, a página de revisão de uma questão e a revisão de resultados mostram o painel "Tutor de IA". O modelo é o Claude Haiku, chamado pelo CLI `claude` instalado e logado na sua assinatura (sem chave de API: o serviço remove `ANTHROPIC_API_KEY` do ambiente do CLI). O serviço guarda as conversas em `agent/var/agent.db`, uma cópia bruta de cada sessão do Claude em `agent/var/archive/` e roda o CLI em `agent/var/claude-cwd/`; a pasta `agent/var/` não vai para o git. Se a sessão do Claude for apagada, a cópia é restaurada no próximo turno.

O app envia, a cada mensagem, o que o aluno pode ver: gabarito oculto ou revelado e a resposta dele. Enquanto o gabarito estiver oculto, o tutor não o revela.

### Avaliações do tutor

```sh
cd agent
uv run agent-eval                   # 5 questões x 4 probes com Haiku reais; relatório em var/eval-report.md
uv run agent-eval --repeats 2       # repete cada questão em conversas novas (o resultado varia)
uv run agent-eval --no-tools --tag nosearch   # tutor sem pesquisa; grava var/eval-report.nosearch.md
uv run agent-eval select            # passo único que escolhe as questões (69 chamadas); grava cases/selection.json
```

Opções: `--prompt-version vN` (arquivo em `prompts/`), `--grader MODEL` (padrão `sonnet`, nunca o próprio Haiku), `--no-grade` (só as verificações por regra, sem custo de avaliador) e `--tag NOME` (sufixo nos arquivos, para não sobrescrever). O relatório informa o prompt e as ferramentas usados.

As 5 questões são 2 de legislação, 2 difíceis e 1 típica. Cada execução faz chamadas reais ao Haiku na sua assinatura (20 respostas por repetição, mais 15 avaliações do Sonnet). Cada resposta recebe verificações por regra (veredito na primeira frase, tamanho, sem oferta de continuar, sem esquiva, links vindos da pesquisa feita) e, nas sondas de explicar, insistir e contestar, um veredito de coerência do avaliador (`agent/src/agent_service/evals/cases/rubric.md`). A meta é todas as verificações por regra e pelo menos 90% de coerência; ela é relatada, não imposta.

Os testes de navegador não precisam do agente: eles definem a variável, simulam `/health` e, no caso do chat, usam um agente falso (`app/tests/fake-agent.ts`) na porta 8000, que precisa estar livre. O repositório ainda não executa as verificações do agente em CI.

## Escopo e aceitação

Os fluxos principais foram verificados no navegador nos dois hostnames locais. Também foram corrigidas a rejeição de origem das requisições e a renderização de questões salvas, e foram gerados o lockfile e a verificação de instalação limpa.

Ainda estão pendentes:

- Confirmar com o estudante os requisitos da primeira entrega e as funções básicas restantes.
- Aceitar a experiência final após a verificação e a revisão.
- Resolver a escolha do driver SQLite antes de uma versão compartilhada.
- Definir e implementar o tutor com IA após a aceitação da primeira entrega.

O relatório anterior considerava telas implementadas como funcionalidades concluídas sem executar suas verificações no navegador. Por isso, a presença de código não substitui as evidências de aceitação. O [relatório da primeira entrega](egm/first_slice_report.md) reúne evidências e lacunas conhecidas.

A verificação completa do projeto também exige o futuro serviço FastAPI, testes de falha e recuperação da pesquisa e backup/restauração dos dois bancos. Esses itens não fazem parte da entrega atual.

## Fontes e decisões

Os artefatos de origem estão em `data/fgv/`, e os dados da aplicação em `app/src/data/`. A [auditoria](../data/fgv/audit.md) registra página do PDF, gabarito, estado de revisão e formatação por questão.

O [projeto técnico](egm/fgv-study-app.md) e a [revisão EGM consolidada](egm/consolidated_review_report.md) descrevem o plano mais amplo e as decisões pendentes sobre o agente. O [sistema de design](../design/system/README.md) registra fundamentos, componentes, estados de interação e padrões de tela adotados a partir das referências CertSafari.
