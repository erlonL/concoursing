# Implantação

O site é estático e fica no GitHub Pages: <https://erlonl.github.io/concoursing/>. Não há servidor nem banco de dados; os dados do estudo ficam no `localStorage` do navegador.

## Do código ao site

1. Abra um pull request. O workflow `CI` (`.github/workflows/ci.yml`) roda `npm ci`, `npm run lint`, `npm run typecheck`, `npm test` e `npm run build` na pasta `app/`. Acompanhe com `gh pr checks --watch`.
2. Faça o merge em `main` com o CI verde.
3. O merge dispara `.github/workflows/deploy-pages.yml`, que repete typecheck e testes, gera o build com `NEXT_PUBLIC_BASE_PATH=/<nome do repositório>` e publica `app/out`. Acompanhe com `gh run watch`.

O workflow também pode ser disparado à mão (`workflow_dispatch`) pela aba Actions.

## Verificação local

Os mesmos comandos do CI, na pasta `app/`:

```sh
npx npm@11 ci
npm run lint && npm run typecheck && npm test
NEXT_PUBLIC_BASE_PATH=/concoursing npm run build
```

O build gera `app/out`. O agente local de IA não faz parte do site publicado: o build do Pages não define `NEXT_PUBLIC_AGENT_URL`.

## Reversão

Reverta o merge em `main` (`git revert -m 1 <commit>`) e envie por pull request. O Pages publica de novo a versão anterior.
