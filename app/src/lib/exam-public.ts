export type Letter = "A" | "B" | "C" | "D" | "E";
export type Category = "portugues" | "legislacao-etica" | "especificos";
export type CategoryFilter = Category | "all";

export const letters: Letter[] = ["A", "B", "C", "D", "E"];

export function categoryLabel(category: CategoryFilter): string {
  return {
    all: "Todas as questões",
    portugues: "Língua Portuguesa",
    "legislacao-etica": "Legislação, PCD e Ética",
    especificos: "Conhecimentos Específicos",
  }[category];
}
