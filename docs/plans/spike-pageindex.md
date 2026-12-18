# Spike: PageIndex local como fonte de consulta do tutor

Issue de origem: #2 (problemas 1 e 5, ranqueamento de fontes) e #3/#4 (busca e citações).
Quem executa: um subagente, sem mexer no código do `agent/`.

## Por que

O tutor usa a pesquisa embutida do `claude` e fica na superfície: cita trechos soltos da busca,
às vezes fontes fracas (dicionários, sites de citações), e não lê a página inteira. O caso de uso
que importa é **texto de lei específica** e **Wikipedia**. A hipótese: um corpus curado, indexado
uma vez por árvore de seções (PageIndex, modo local, licença MIT), deixa o tutor navegar dentro do
documento certo e citar com intervalo conhecido. O índice também é o cache.

Este spike responde se a hipótese se sustenta, com número, antes de desenhar a ferramenta própria.

## Restrições

- Não alterar nada em `agent/src/`, `agent/tests/` nem `app/`. Não fazer commit nem push.
- Trabalhar em `/tmp/pageindex-spike/` (venv própria, `pip install -U "pageindex[claude]"`).
  Se o pacote exigir algo mais, anotar no relatório.
- Só a assinatura do `claude` (modelo `claude-code/haiku`). Nunca definir `ANTHROPIC_API_KEY`
  nem `OPENAI_API_KEY`. Se o modo local exigir uma chave de API, parar e relatar.
- Nenhuma chave da PageIndex Cloud. Se algo tentar falar com `api.pageindex.ai`, parar e relatar.
- Orçamento: no máximo 3 documentos indexados e 12 consultas. Anotar cada chamada.
- Dados do usuário (e-mail, nome, caminhos de projeto) não vão a nenhum serviço externo.
- O README e a documentação foram lidos por terceiros. Confirmar tudo o que for usado, e relatar
  quando o código se comportar diferente do README.

## Corpus do spike

Baixar e converter para Markdown (guardar em `/tmp/pageindex-spike/corpus/`):

1. **Lei 14.133/2021** (licitações), texto do Planalto: `https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/lei/l14133.htm`.
2. **Lei 13.146/2015** (Estatuto da Pessoa com Deficiência), texto do Planalto, para a q26
   (tomada de decisão apoiada, art. 1.783-A do Código Civil, incluído por essa lei).
3. Um artigo da **Wikipedia em português** sobre tema de conhecimentos específicos de TI, por exemplo
   "Inteligência artificial" ou "Aprendizado de máquina".

Conversão: HTML para Markdown preservando a hierarquia (Título, Capítulo, Seção, Art.). Avaliar
duas formas e comparar: (a) conversor genérico de HTML, (b) montagem própria que gere um `#` por
Título/Capítulo e um `##`/`###` por seção, deixando cada artigo como bloco. Anotar o que cada uma
perde (incisos, parágrafos, revogações, notas "Redação dada pela Lei...").

## Passos

1. Instalar e conferir o modo local: ler o código de `pageindex` instalado e confirmar, por
   rede/log, que indexar e consultar com `claude-code/haiku` não chama a PageIndex Cloud.
2. Indexar os 3 documentos em modo local. Registrar: tempo, número de chamadas ao modelo, tamanho
   da árvore, se o português atrapalha, e se as duas conversões geram árvores diferentes.
3. Rodar estas 8 perguntas (com `client.chat` ou, se necessário, `get_document_structure` mais
   `get_page_content`). Para cada uma, guardar a resposta, os nós/páginas consultados e o tempo:
   - Lei 14.133: "Quais são as modalidades de licitação?" (art. 28) e "Qual o prazo de vigência
     dos contratos de serviços contínuos?" (art. 106).
   - Lei 13.146: "O que é a tomada de decisão apoiada e quem pode requerê-la?" (art. 116, que cria
     o art. 1.783-A do Código Civil) e "Quem é considerada pessoa com deficiência pela lei?" (art. 2º).
   - Wikipedia: duas perguntas factuais cuja resposta esteja no artigo baixado.
   - Duas perguntas **fora** dos documentos (por exemplo, sobre outra lei), para ver se o índice
     admite que não achou em vez de inventar.
4. Comparar com a linha de base: o mesmo conjunto de perguntas respondido pelo Haiku com a
   pesquisa embutida (`claude -p --model haiku --tools "WebSearch,WebFetch"
   --allowedTools "WebSearch,WebFetch" --strict-mcp-config --setting-sources ""
   --no-session-persistence`), em diretório temporário. Medir tempo e se a resposta cita o artigo
   certo.
5. Esboçar, sem implementar, como o agente ofereceria isso ao tutor (um MCP nosso com
   `buscar_na_lei` e `ler_trecho`) e onde ficaria o cache.

## O que o relatório deve responder

- O modo local funciona só com `claude-code/haiku` e sem chave? Houve chamada à nuvem?
- Quanto custa indexar (tempo e chamadas) cada documento? A assinatura aguenta um corpus de dezenas
  de leis?
- A árvore reflete a estrutura da lei (Título, Capítulo, Art.)? A conversão (a) ou (b) é melhor?
- Das 8 perguntas, quantas o PageIndex respondeu certo e com o artigo certo? E a linha de base?
- Quais as respostas às perguntas fora do corpus (admite ou inventa)?
- A citação local traz algo utilizável (página, nó, intervalo de linhas) para verificar uma
  citação depois (#4)?
- Há vantagem sobre um conversor próprio que só quebre a lei por `Art. N` (zero modelo, citação
  por número de artigo)? Dar uma recomendação: PageIndex, conversor próprio, ou os dois (por tipo
  de documento).

## Critério de sucesso

Recomendação clara e justificada por número, com os arquivos de apoio (árvores geradas,
perguntas e respostas) em `/tmp/pageindex-spike/` e o relatório em
`agent/var/spike-pageindex.md` (pasta ignorada pelo git).

## Fora do escopo

Integrar ao `agent/`, expor MCP de verdade, baixar mais leis, tratar documentos escaneados.
