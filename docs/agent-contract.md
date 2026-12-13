# Contrato do agente local

[← Voltar ao README](../README.md)

Este documento é a fonte de verdade da fronteira entre o app (`app/`) e o serviço do agente (`agent/`). Ele cobre a verificação de saúde e as conversas por questão (threads e mensagens). Pesquisa na web, citações verificadas e cancelamento ficam para as issues #3 a #5 e entram aqui quando forem implementadas.

O rascunho `design_draft.md` descreve um proxy no Next.js com segredo compartilhado e Postgres. Essa descrição está desatualizada: o app é uma exportação estática, sem servidor, e o navegador chama o agente diretamente.

## Transporte e proteção

- O agente escuta somente em loopback, por padrão `http://127.0.0.1:8000`. Um `AGENT_HOST` fora de loopback (por exemplo `0.0.0.0`) impede a inicialização.
- O app recebe a URL em tempo de build, por `NEXT_PUBLIC_AGENT_URL`. Sem a variável (caso do GitHub Pages), o app nem tenta conectar e não exibe nada de IA (nem o cartão de status).
- Não há segredo no navegador. A proteção vem de três verificações, aplicadas antes do roteamento e da resposta CORS:

| Verificação | Regra | Falha |
| --- | --- | --- |
| `Host` | Sem a porta, deve ser `127.0.0.1`, `localhost` ou `[::1]` (contra DNS rebinding). | 403 `forbidden_host` |
| `Origin` | Se presente, deve estar em `AGENT_ALLOWED_ORIGINS`. Sem `Origin` (curl, testes) a requisição passa. | 403 `forbidden_origin` |
| `Content-Type` | Em POST, PUT, PATCH e DELETE, deve ser `application/json`. Isso força o preflight CORS em requisições entre origens. | 415 `unsupported_media_type` |

- CORS libera apenas as origens da lista, os métodos `GET`, `POST` e `OPTIONS` e os cabeçalhos `Content-Type` e `X-Request-ID`. A lista nunca aceita `*`.
- Todas as respostas trazem `X-Request-ID`. O cliente pode enviar o próprio valor; sem ele, o serviço gera um. O mesmo ID aparece no envelope de erro e nos logs.
- Corpos de requisição e de resposta JSON são UTF-8.

## Envelope de erro

Toda resposta de erro JSON (inclusive 404, 405 e falhas de validação) usa este formato:

```json
{ "error": { "kind": "invalid_context", "message": "texto para diagnóstico", "request_id": "c0ffee…" } }
```

`message` serve para diagnóstico e pode estar em inglês. O app escolhe o texto em português a partir de `kind`.

| `kind` | HTTP | Quando |
| --- | --- | --- |
| `forbidden_host` | 403 | `Host` fora da lista. |
| `forbidden_origin` | 403 | `Origin` fora da lista. |
| `unsupported_media_type` | 415 | Escrita sem `Content-Type: application/json`. |
| `invalid_context` | 422 | Contexto da questão ausente ou inválido em `POST /v1/threads`. |
| `invalid_request` | 422 | Corpo inválido nas demais rotas (texto vazio ou longo demais, chave de idempotência ausente). |
| `not_found` | 404 | Rota ou thread inexistente. |
| `idempotency_conflict` | 409 | A chave de idempotência já foi usada com outro texto. |
| `thread_busy` | 409 | A thread já tem uma resposta em andamento. |
| `cli_unavailable` | 503 | O executável do Claude CLI não foi encontrado ou não pôde iniciar. |
| `timeout` | 504 | O CLI excedeu o tempo limite. |
| `provider_failed` | 502 | O CLI terminou com erro ou com saída inválida. |
| `limit_reached` | 429 | O limite de uso da assinatura foi atingido. |
| `internal` | 500 | Falha inesperada do serviço. |
| `agent_unavailable` | — | Gerado pelo cliente, nunca pelo serviço: a requisição não chegou ao agente (conexão recusada, tempo esgotado, bloqueio de CORS). |

Se o erro ocorrer depois de a resposta SSE começar, o status HTTP já é 200. Nesse caso o serviço envia um evento `error` com o mesmo envelope (veja abaixo).

Os tipos de erro de pesquisa e de cancelamento serão acrescentados nas issues #3 e #5.

## `GET /health`

Não exige corpo. O app considera o agente disponível somente quando `status` é `"ok"`, com tempo limite de cerca de 1,5 s. Qualquer outra resposta, erro de rede ou tempo esgotado conta como indisponível.

```json
{ "status": "ok", "claude_cli": { "found": true } }
```

| Campo | Tipo | Descrição |
| --- | --- | --- |
| `status` | `"ok"` | O serviço está de pé. |
| `claude_cli.found` | `bool` | O executável configurado existe no `PATH`. O caminho não é exposto. Com `false`, o chat responde `cli_unavailable`. |

## `POST /v1/threads`

Cria a thread de debate de uma questão ou devolve a existente. A chave natural é `(revision, question_id)`: uma thread por questão e revisão do banco. O contexto é congelado na criação; chamadas seguintes para a mesma chave devolvem a thread existente e ignoram diferenças no contexto.

Corpo (`ThreadCreate`):

| Campo | Tipo | Descrição |
| --- | --- | --- |
| `revision` | `str` | Revisão do banco de questões do app. |
| `question_id` | `str` | ID estável da questão. |
| `stem` | `str` | Enunciado. |
| `alternatives` | `list[Alternative]` | Entre 2 e 8 itens, na ordem apresentada ao estudante. |
| `key_status` | `"revealed" \| "hidden" \| "annulled"` | `revealed`: o gabarito já foi mostrado ao estudante. `hidden`: ainda não (por exemplo, sessão cronometrada em andamento). `annulled`: questão anulada. |
| `official_key` | `str \| null` | Rótulo da alternativa correta. Obrigatório quando `key_status` é `revealed`; deve ser `null` nos demais casos. |
| `learner_answer` | `str \| null` | Rótulo escolhido pelo estudante, se houver. |

`Alternative`: `{ "label": str, "text": str }`. O `label` é único dentro da questão.

Quando `key_status` é `hidden`, o app não envia o gabarito. O agente nunca lê o armazenamento do app e só conhece o que chegar neste corpo.

Resposta: `201` com a thread nova ou `200` com a existente. Formato (`Thread`):

| Campo | Tipo | Descrição |
| --- | --- | --- |
| `id` | `str` | UUID da thread, definido pelo serviço. |
| `revision` | `str` | Igual ao enviado. |
| `question_id` | `str` | Igual ao enviado. |
| `context_hash` | `str` | Hash do contexto congelado. |
| `created_at` | `str` | Data e hora ISO 8601 em UTC. |
| `turns` | `list[Turn]` | Turnos em ordem cronológica; vazio numa thread nova. |

`Turn`:

| Campo | Tipo | Descrição |
| --- | --- | --- |
| `id` | `str` | UUID do turno. |
| `role` | `"user" \| "assistant"` | Autor. |
| `text` | `str` | Texto completo. |
| `created_at` | `str` | Data e hora ISO 8601 em UTC. |

Erros: `invalid_context`.

## `GET /v1/threads/{id}`

Devolve a `Thread` com todos os turnos salvos, para o app restaurar o debate ao voltar à questão. Erros: `not_found`.

## `POST /v1/threads/{id}/messages`

Envia uma mensagem do estudante e transmite a resposta por SSE.

Corpo (`MessageCreate`):

| Campo | Tipo | Descrição |
| --- | --- | --- |
| `text` | `str` | Mensagem do estudante, de 1 a 4000 caracteres (limite ajustável). |
| `idempotency_key` | `str` | Entre 1 e 64 caracteres; o app usa um UUID por envio. |

O corpo não carrega o histórico. Quem guarda a conversa é o Claude Code: a primeira mensagem da thread abre uma sessão com `--session-id` e as seguintes usam `--resume`. O serviço nunca reenvia o histórico completo ao modelo.

Resposta: `200` com `Content-Type: text/event-stream`, uma sequência de eventos `delta` terminada por um único `done` ou `error`.

| Evento | `data` (JSON) | Descrição |
| --- | --- | --- |
| `delta` | `{ "text": str }` | Trecho novo do texto da resposta, para concatenar na ordem de chegada. |
| `done` | `{ "turn": Turn }` | A resposta terminou e o turno do assistente foi salvo. `turn.text` é o texto final e prevalece sobre a soma dos `delta`. |
| `error` | envelope de erro | A resposta falhou depois de iniciada. Nenhum turno do assistente é salvo. |

Exemplo:

```text
event: delta
data: {"text": "A alternativa C está errada porque"}

event: done
data: {"turn": {"id": "…", "role": "assistant", "text": "A alternativa C está errada porque…", "created_at": "…"}}
```

Regras:

- Falhas detectadas antes de o fluxo começar (validação, thread inexistente, thread ocupada, conflito de idempotência) voltam como resposta JSON comum, com o status HTTP da tabela de erros e sem SSE.
- O turno do estudante é salvo quando a requisição é aceita. O turno do assistente só é salvo no `done`. Uma resposta interrompida deixa a thread com a pergunta sem resposta.
- A idempotência vale por `(thread, idempotency_key)`:
  - mesma chave e mesmo texto, com resposta já salva: o serviço não chama o CLI e devolve um fluxo com um único `done` contendo o turno salvo;
  - mesma chave e mesmo texto, sem resposta salva (tentativa anterior falhou): o serviço gera a resposta de novo, sem duplicar o turno do estudante;
  - mesma chave e texto diferente: `idempotency_conflict`;
  - outra mensagem enquanto uma resposta está em andamento na mesma thread: `thread_busy`.
- A retomada de um fluxo interrompido e o cancelamento pelo usuário não existem ainda (issue #5). Se a conexão cair, o app repete o envio com a mesma chave.

Erros: `invalid_request`, `not_found`, `idempotency_conflict`, `thread_busy` (resposta JSON), e `cli_unavailable`, `timeout`, `provider_failed`, `limit_reached`, `internal` (resposta JSON ou evento `error`).
