// Display only: the bank is frozen (data/fgv/audit.md), so the paragraph breaks of the
// exam PDF that extraction lost are restored here. Each phrase starts a new line (`line`)
// or follows a blank line (`blank`), at every place it occurs in that question's stem.
export const stemBreaks: Record<string, { line?: string[]; blank?: string[] }> = {
  q02: { blank: ["“Como as prisões", "Sobre a estruturação"] },
  q08: { blank: ["“__________", "A forma mais"] },
  q15: { blank: ["“Aniversário", "Em relação"] },
  q16: { blank: ["“A morte", "Em relação"] },
  q34: { line: ["Quando um host"], blank: ["S* 0.0.0.0/0", "Considere que"] },
  q35: { line: ["Considere o seguinte"], blank: [">access-list", "A máscara curinga"] },
  q36: { line: ["Associe cada"], blank: ["( ) ", "A sequência correta"] },
  q38: { line: ["Considerando os requisitos"], blank: ["O arquiteto de dados precisa"] },
  q42: { line: ["Na proposta inicial"], blank: ["Considerando os trade-offs"] },
  q43: { line: ["A perícia forense"], blank: ["Considerando o Modelo"] },
  q47: { line: ["O pipeline inclui", "Considerando as melhores"], blank: ["Após três meses"] },
  q48: { line: ["Como métrica principal", "A métrica utilizada"], blank: ["Erro = (1/n)", "obtendo Erro"] },
  q49: { blank: ["( ) ", "A sequência correta"] },
  q50: { line: ["Com base nas"], blank: ["( ) ", "A sequência correta"] },
  q51: { line: ["Nessa situação"], blank: ["Admita que"] },
  q53: { line: ["Com base em conceitos"], blank: ["Está correto"] },
};

export function layoutStem(questionId: string, stem: string): string {
  const { line = [], blank = [] } = stemBreaks[questionId.slice(questionId.lastIndexOf("-") + 1)] ?? {};
  const breakBefore = (text: string, phrase: string, separator: string) =>
    text.split(phrase).map((part) => part.trimEnd()).join(separator + phrase);
  return blank.reduce(
    (text, phrase) => breakBefore(text, phrase, "\n\n"),
    line.reduce((text, phrase) => breakBefore(text, phrase, "\n"), stem),
  );
}
