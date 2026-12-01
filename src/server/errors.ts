/** Erro com mensagem segura para exibir ao usuário (toasts/formulários) */
export class AppError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AppError";
  }
}
