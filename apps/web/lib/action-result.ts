/** What every admin Server Action returns, so the UI can show "Saved" or the error. */
export type ActionResult = { ok: true } | { ok: false; message: string };

export const actionOk: ActionResult = { ok: true };

export function actionError(message: string): ActionResult {
  return { ok: false, message };
}
