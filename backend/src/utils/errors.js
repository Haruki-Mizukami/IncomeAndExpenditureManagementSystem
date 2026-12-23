/**
 * API / Bot 共通で使うアプリケーションエラー。
 * status は HTTP ステータス、code はクライアントが判定に使う識別子。
 */
export class AppError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

export const validationError = (message) => new AppError(400, 'VALIDATION_ERROR', message)
export const notFoundError = (message = 'Not found') => new AppError(404, 'NOT_FOUND', message)
