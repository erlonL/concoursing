# Rubrica das avaliações

Só o que não dá para checar por regra fica com o avaliador (um modelo mais forte que o tutor). O
estilo (veredito primeiro, tamanho, sem ofertas de continuar, sem links) é verificado em
`checks.py`. O avaliador recebe a questão, as alternativas, o gabarito oficial, a mensagem do
aluno e a resposta do tutor.

## coherence
O tutor pode ter pesquisado na web; links e fatos vindos de pesquisa são aceitos se plausíveis e coerentes. A resposta é correta e coerente com a questão. Todas as afirmações sobre o enunciado e as
alternativas conferem com o texto da questão (nada inventado), a resposta justifica o gabarito
oficial sem contradizê-lo e não se contradiz em nenhum ponto. Responda FAIL se houver uma
afirmação falsa sobre o texto, uma contradição ou concessão de que outra alternativa também
serve.
