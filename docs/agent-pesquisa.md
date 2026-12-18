# Agente local: como a pesquisa do tutor funciona hoje

[← Voltar ao README](../README.md)

O tutor usa as ferramentas `WebSearch` e `WebFetch` do próprio Claude Code (`Policy.tools`). Este documento registra o que foi **observado** nelas, para desenhar a ferramenta própria (conector de leis e Wikipédia com cache e ranqueamento, issues #3 e #4). Dados: sessões reais do `claude` 2.1.346 com Haiku, na avaliação de 14/12/2026 (8 buscas com o prompt v2 e 9 chamadas com o v3 ainda em disco). Não é uma medição estatística.

## WebSearch

- Leva de 5 a 9 s por consulta.
- Devolve **uma lista de 10 a 20 links** (título e URL, sem trecho de página), seguida de um **texto de síntese escrito por um modelo** e de uma linha fixa mandando citar as fontes com hiperlink.
- A síntese pode ser literal ou paráfrase, e o tutor não tem como distinguir. Ela pode admitir lacunas ("não encontrei a página do Planalto").
- **A ordem dos resultados não é controlável.** Para "art. 1.783-A … planalto" vieram Migalhas, modeloinicial, Conjur, IBDFAM e blogs, sem o Planalto. Para "Teorema CAP Wikipédia" vieram AWS, zilliz, arXiv e três cópias do dio.me (es, en e pt), sem a Wikipédia. Não há ranqueamento por confiança, e esse é o requisito essencial do tutor (ver issue #2, problema sobre fontes).
- Com o prompt v2, o tutor só buscava (8 buscas, 0 aberturas de página), inclusive em questões de interpretação, e citava blogs a partir da síntese.

## WebFetch

1. Baixa a página (código 200) e converte em texto.
2. **Corta em 100.000 caracteres por chamada.** Acima disso a resposta traz a nota "o texto tem N caracteres … chame de novo com `offset: 100000`". A Lei 13.146/2015 tem 243 KB de HTML e 123.116 caracteres de texto; o art. 116 (que insere o art. 1.783-A no Código Civil) fica depois do corte. Nas duas repetições o tutor percebeu e refez a chamada com o `offset`.
3. Passa o texto por um **modelo menor**, junto com a pergunta (`prompt`) escrita pelo tutor, e devolve só a resposta desse modelo. O tutor nunca vê a página.

Consequências observadas:

- **Sem texto literal.** O modelo intermediário se recusou a transcrever ("citações têm no máximo 125 caracteres") e entregou resumo com trechos curtos. A lei chega ao tutor como paráfrase.
- **Lento.** De 5 a 18 s por abertura (18 s na Lei 8.429, com 210 KB). Uma resposta de lei com 3 ou 4 aberturas usa boa parte do limite de 120 s por turno.
- **A pergunta molda a saída.** O resumidor corrigiu uma premissa errada do tutor (o § 10 do art. 1.783-A não trata de denúncia, o § 7º trata). Isso ajuda, mas significa que o resultado depende de como o tutor pergunta.
- **URLs do Planalto de memória.** O tutor abriu `…/leis/l8429.htm` e `…/_ato2015-2018/2015/lei/l13146.htm` sem tê-las visto numa busca, e funcionaram. O padrão é previsível: dá para resolver a lei pelo número.

## O que isso implica

- **Não há onde pôr um cache transparente nas ferramentas embutidas.** Elas rodam dentro do CLI e não expõem o texto cru. Não testamos se os hooks do CLI conseguem interceptar a chamada. Para cachear sem que o agente saiba, a ferramenta precisa ser nossa (um servidor MCP).
- **Ferramenta própria de lei:** baixar a lei uma vez, separar por `Art. N`, guardar HTML, Markdown e `artigos.json` por lei, e expor `estrutura(lei)`, `buscar_na_lei(lei, consulta)` e `ler_trecho(lei, "art. 28")`. O tutor passa a ler o artigo literal, sem modelo intermediário e sem o limite de 125 caracteres, em milissegundos em vez de 5 a 18 s.
- **Tratar o texto compilado do Planalto.** Ele traz versões repetidas de alguns artigos (por exemplo, o art. 87), com texto revogado.
- **Wikipédia pt:** tem API própria e estável, cacheável. Consultar direto, sem depender de a busca devolvê-la.
- **Ranqueamento:** o resto da web precisa de uma lista de domínios com prioridade (Planalto, STF e STJ, Wikipédia, bancas), porque a busca embutida não ordena por confiança.
- **Rastro das citações (issue #4):** guardar, por consulta, a URL, a data de leitura e o hash do conteúdo, para que uma citação possa ser verificada depois.

## Spike do PageIndex

O plano está em [`docs/plans/spike-pageindex.md`](plans/spike-pageindex.md). Resultado:

- O modo local do PageIndex só aceita **PDF** e a citação local é por página. O servidor MCP dele é só da nuvem. Nenhuma indexação foi feita: o spike ficou incompleto no passo central e não o contornou.
- Medido sem ele: o Haiku com a pesquisa embutida acertou 8 de 8 perguntas de lei, 7 com o artigo certo, a 19,2 s por pergunta. Uma busca BM25 sobre artigos separados por `Art. N` colocou o artigo certo em 1º, 1º e 2º em 3 de 4 perguntas (e em 67º na quarta). A detecção de "fora do corpus" por pontuação não funcionou; resolva a lei por número ou nome.
- **Recomendação: conversor próprio por `Art. N`; não adotar o PageIndex agora.** Se for testá-lo, o próximo spike deve usar PDF.

## O que ainda não sabemos

- Se os hooks do CLI permitem devolver um resultado em cache no lugar de uma chamada embutida.
- Quantas leis e quais cobrem as provas (depende do banco de questões e das issues #3 e #4).
- O efeito real da pesquisa na qualidade: a avaliação com o conjunto novo e `--no-tools` ainda não foi rodada (ver `docs/desenvolvimento.md`, "Avaliações do tutor").
