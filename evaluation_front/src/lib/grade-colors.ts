const gradeColors: Readonly<Record<string, string>> = {
  A: "#16A34A",
  B: "#84CC16",
  C: "#CA8A04",
  D: "#F43F5E",
  E: "#DC2626",
  F: "#DC2626",
};

export function getGradeColor(grade: string | null | undefined): string {
  return grade ? gradeColors[grade.trim().toUpperCase()] ?? "#64748B" : "#64748B";
}
