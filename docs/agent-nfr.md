# Agente local: requisitos não funcionais

[← Voltar ao README](../README.md)

As regras do agente se dividem em dois grupos:

- **Regras rígidas** são código e têm testes. Quebrá-las é um bug. Ficam em `agent/src/agent_service/domain/` (proteção de acesso, tabela de erros, formato de `/health`, validação de threads e mensagens, idempotência, gramática do SSE). O contrato entre o serviço e o app é gerado desses modelos em `agent/contract/openapi.json`, e o app gera seus tipos a partir dele.
- **Regras brandas** são requisitos não funcionais: valores ajustáveis e intenções que o código não consegue impor. Este documento cobre esse grupo.

## Valores ajustáveis

Os valores ficam em `agent/src/agent_service/domain/policy.py` (`Policy`). Mudá-los é decisão de produto, não quebra o contrato.

| Valor | Padrão | Observação |
| --- | --- | --- |
| Tamanho da mensagem | 4000 caracteres | Limite do corpo de `MessageCreate`. |
| Chave de idempotência | 64 caracteres | O app usa um UUID por envio. |
| Tempo limite de `/health` | 1,5 s | O app repete o valor em `HEALTH_TIMEOUT_MS`. |
| Tempo limite de um turno | 120 s | O serviço responde `timeout` ao estourar. |
| Tamanho da resposta | 12000 caracteres | Acima disso o turno é cortado e responde `provider_failed`. |
| Versão do prompt | `v4` | Arquivo `prompts/debate.pt-BR.<versão>.md`. |
| Ferramentas do tutor | `WebSearch`, `WebFetch` | As do próprio Claude Code; nada de arquivos, shell ou MCP. Trocadas por busca própria (com cache e ranqueamento) numa fase seguinte; veja [como a pesquisa funciona hoje](agent-pesquisa.md). |
| Pesquisa por turno | 2 consultas, 5 páginas | Pedido no prompt, ainda não imposto pelo serviço. |
| Modelo | Claude Haiku, pelo CLI `claude` local | Usa a assinatura do usuário, sem chave de API. |

## Intenções que o código não impõe

- **Latência:** a resposta com pesquisa deve ter mediana de até 30 s (`target_median_reply_s`). É uma meta, medida nas avaliações da issue #3.
- **Privacidade nos logs:** os logs estruturados registram o `X-Request-ID` e nunca o texto das mensagens (entra com a issue #5).
- **Sem segredo no navegador:** o app é uma exportação estática e o navegador chama o agente direto. A proteção vem do loopback, da checagem de `Host` e `Origin` e do `Content-Type` JSON.
- **Gabarito dinâmico:** o thread guarda só a questão (enunciado e alternativas). A cada mensagem o app envia o que o aluno pode ver (gabarito oculto ou revelado, e a resposta dele). O agente comenta o gabarito quando ele está visível e se recusa a revelá-lo quando está oculto. Uma letra já dita antes na sessão não pode ser desdita.
- **Ambiente do CLI:** o serviço remove `ANTHROPIC_API_KEY` do ambiente do subprocesso, para nunca cobrar da API sem querer.
- **Sem IA em builds públicos:** sem `NEXT_PUBLIC_AGENT_URL`, o app não tenta conectar e não mostra nada de IA.
- **Custo:** o uso fica dentro da assinatura. Ao atingir o limite, o serviço responde `limit_reached`.

O rascunho `design_draft.md` descreve um proxy no Next.js com segredo compartilhado e Postgres. Essa descrição está desatualizada.
