export type Letter = "A" | "B" | "C" | "D" | "E";
export type Category = "portugues" | "legislacao-etica" | "especificos";
export type CategoryFilter = Category | "all";
/** Which questions a session may draw from: everything, only never-answered ones, or ones last answered wrong. */
export type Priority = "random" | "unseen" | "missed";

export const questionCounts: Record<CategoryFilter, number> = { all: 69, portugues: 20, "legislacao-etica": 9, especificos: 40 };

export const letters: Letter[] = ["A", "B", "C", "D", "E"];

export function categoryLabel(category: CategoryFilter): string {
  return {
    all: "Todas as questões",
    portugues: "Língua Portuguesa",
    "legislacao-etica": "Legislação, PCD e Ética",
    especificos: "Conhecimentos Específicos",
  }[category];
}

export const examLabel = "TJRJ - Analista de IA (2026) Tipo 1";

export const priorityLabels: Record<Priority, { title: string; hint: string }> = {
  unseen: { title: "Ainda não respondidas", hint: "Nunca repete uma questão que você já respondeu" },
  missed: { title: "Que errei", hint: "Questões cuja última resposta foi errada" },
  random: { title: "Aleatório", hint: "Qualquer questão, mesmo as já respondidas" },
};

export const modeLabels: Record<"review" | "timed", { title: string; hint: string }> = {
  review: { title: "Revisão", hint: "Gabarito após cada resposta" },
  timed: { title: "Cronometrado", hint: "Tempo por questão configurável; resultado ao concluir" },
};
