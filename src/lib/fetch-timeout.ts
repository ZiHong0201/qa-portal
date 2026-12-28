/**
 * fetch() that gives up after `ms`.
 *
 * On a weak connection a request can hang for a minute or more without
 * failing, and whatever is waiting for it hangs too. Giving up early lets the
 * caller try again, usually on a connection that has come back by then.
 */
export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  ms: number,
  controller = new AbortController()
): Promise<Response> {
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    // The body can stall as well, so it is read before the timer stops.
    const body = await res.text();
    return new Response(res.status === 204 || res.status === 304 ? null : body, {
      status: res.status,
      headers: res.headers,
    });
  } finally {
    clearTimeout(timer);
  }
}
