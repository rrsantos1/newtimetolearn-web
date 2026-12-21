export function confirmActivityRanking(isTeacherOrAdmin: boolean): boolean {
  if (!isTeacherOrAdmin || typeof window === "undefined") return true;
  return window.confirm(
    "Deseja incluir sua pontuação no ranking desta atividade?\n\nOK: incluir no ranking.\nCancelar: salvar somente no histórico.",
  );
}
