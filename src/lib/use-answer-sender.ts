"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchWithTimeout } from "@/lib/fetch-timeout";

/** Long enough for a slow phone, short enough to try again within a question. */
const SEND_TIMEOUT_MS = 5_000;
const RETRY_AFTER_MS = 1_000;

export type PendingAnswer = { index: number; choiceId: string };
type Job = PendingAnswer & {
  token: string;
  /** When there is no more point in trying, by this phone's clock. */
  until: number;
};

/**
 * Sends a player's answer, and keeps trying until it is in or time is up.
 *
 * One request at a time, always for the latest choice: two in flight could
 * reach the server in the wrong order and leave it holding the answer the
 * player had already moved away from. Sending the same answer twice is safe -
 * the server ignores the second.
 */
export function useAnswerSender(
  code: string,
  on: {
    delivered: (answer: PendingAnswer) => void;
    /** Turned down (with a status), or never got through (null). */
    refused: (answer: PendingAnswer, status: number | null, message: string | null) => void;
  }
) {
  const [pending, setPending] = useState<PendingAnswer | null>(null);
  const [retrying, setRetrying] = useState(false);
  const job = useRef<Job | null>(null);
  const running = useRef(false);
  const alive = useRef(true);
  const wakeUp = useRef<(() => void) | null>(null);

  const handlers = useRef(on);
  useEffect(() => {
    handlers.current = on;
  });

  useEffect(() => {
    alive.current = true;
    const wake = () => wakeUp.current?.();
    window.addEventListener("online", wake);
    return () => {
      alive.current = false;
      job.current = null;
      window.removeEventListener("online", wake);
      wake();
    };
  }, []);

  const send = useCallback(
    (answer: Job) => {
      job.current = answer;
      setPending({ index: answer.index, choiceId: answer.choiceId });
      if (running.current) return; // the loop below picks it up next
      running.current = true;

      void (async () => {
        while (job.current) {
          const mine: Job = job.current;
          const { index, choiceId, token } = mine;
          let status: number | null = null;
          let message: string | null = null;
          try {
            const res = await fetchWithTimeout(
              `/api/live/${code}/answer`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ token, index, choiceId }),
              },
              SEND_TIMEOUT_MS
            );
            status = res.status;
            if (!res.ok) message = ((await res.json().catch(() => ({}))) as { error?: string }).error ?? null;
          } catch {
            /* no connection, or it hung: tried again below */
          }
          if (!alive.current) break;

          if (status !== null && status < 300) {
            handlers.current.delivered({ index, choiceId });
            setRetrying(false);
            if (job.current === mine) job.current = null;
          } else if (status !== null && status < 500) {
            // An answer about this answer: closed, removed, playing elsewhere.
            if (job.current === mine) job.current = null;
            handlers.current.refused({ index, choiceId }, status, message);
          } else if (job.current === mine) {
            if (Date.now() >= mine.until) {
              job.current = null;
              handlers.current.refused({ index, choiceId }, null, null);
            } else {
              setRetrying(true);
              await new Promise<void>((done) => {
                const timer = setTimeout(done, RETRY_AFTER_MS);
                wakeUp.current = () => {
                  clearTimeout(timer);
                  done();
                };
              });
              wakeUp.current = null;
            }
          }
        }
        running.current = false;
        if (alive.current) {
          setPending(null);
          setRetrying(false);
        }
      })();
    },
    [code]
  );

  return { pending, retrying, send };
}
