export class QueryTimeoutError extends Error {
  constructor() {
    super("Завантаження перевищило час очікування. Спробуй ще раз.");
    this.name = "QueryTimeoutError";
  }
}

// Лише для читання: пізній результат не повертається в кеш після timeout,
// а підтримувані запити (Supabase `.abortSignal`) скасовуються на рівні браузера.
// Мутації не обмежуємо цим helper, бо сервер міг уже зберегти зміни.
export async function withQueryTimeout<T>(
  load: (signal: AbortSignal) => PromiseLike<T>,
  timeoutMs = 20_000,
  externalSignal?: AbortSignal
): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason);
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  try {
    return await Promise.race([
      Promise.resolve().then(() => load(controller.signal)),
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          timedOut = true;
          const error = new QueryTimeoutError();
          controller.abort(error);
          reject(error);
        }, timeoutMs);
      }),
    ]);
  } catch (error) {
    if (timedOut) {
      throw new QueryTimeoutError();
    }
    throw error;
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener("abort", onExternalAbort);
  }
}
