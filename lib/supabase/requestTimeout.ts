/**
 * Bound all fetches made by one Supabase client to a shared request deadline.
 * Sharing the deadline prevents SDK retries from restarting the full timeout.
 */
export function createRequestTimeoutFetch(
  timeoutMs: number,
  baseFetch: typeof fetch = fetch,
): typeof fetch {
  const deadline = Date.now() + Math.max(0, timeoutMs);

  return async (input: RequestInfo | URL, init?: RequestInit) => {
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) {
      throw new DOMException("The Supabase request timed out.", "TimeoutError");
    }

    const requestSignal = init?.signal ?? (input instanceof Request ? input.signal : undefined);
    const controller = new AbortController();
    let timedOut = false;
    const abortFromRequest = () => controller.abort(requestSignal?.reason);

    if (requestSignal?.aborted) {
      abortFromRequest();
    } else {
      requestSignal?.addEventListener("abort", abortFromRequest, { once: true });
    }

    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort(new DOMException("The Supabase request timed out.", "TimeoutError"));
    }, remainingMs);

    try {
      const response = await baseFetch(input, { ...init, signal: controller.signal });
      // Supabase parses JSON after fetch() resolves. Keep the deadline active
      // through body consumption so a stalled body cannot outlive the bound.
      const body = response.body === null ? null : await response.arrayBuffer();
      return new Response(body, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      });
    } catch (error) {
      if (timedOut) {
        throw new DOMException("The Supabase request timed out.", "TimeoutError");
      }
      throw error;
    } finally {
      clearTimeout(timer);
      requestSignal?.removeEventListener("abort", abortFromRequest);
    }
  };
}
