"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { failure, type ActionResult } from "@/types";

interface UseServerActionOptions<T> {
  readonly onSuccess?: (data: T | undefined) => void;
  readonly onError?: (
    error: string,
    fieldErrors?: Record<string, string[]>,
  ) => void;
  readonly redirectTo?: string;
  readonly refresh?: boolean;
}

/**
 * Standard wrapper for invoking a Server Action from a client component.
 * Handles the pending state, success/redirect/refresh, and error routing.
 *
 * `isPending` covers only the Server Action call itself. The success
 * callbacks (closing a dialog, `router.refresh()`) run after it, outside any
 * transition. Previously everything ran inside one async transition, so a
 * slow or stalled `router.refresh()` kept the button on "Saving…" and the
 * dialog open even though the save had already succeeded.
 */
export function useServerAction<TInput, TOutput>(
  action: (input: TInput) => Promise<ActionResult<TOutput>>,
  options: UseServerActionOptions<TOutput> = {},
): {
  readonly execute: (input: TInput) => void;
  readonly isPending: boolean;
} {
  const [isRunning, setIsRunning] = useState(false);
  const running = useRef(false);
  const [, startTransition] = useTransition();
  const router = useRouter();

  const execute = (input: TInput): void => {
    // Ignore double clicks while a call is in flight.
    if (running.current) return;
    running.current = true;
    setIsRunning(true);

    void (async () => {
      let result: ActionResult<TOutput>;
      try {
        result = await action(input);
      } catch {
        result = failure<TOutput>("Something went wrong");
      } finally {
        running.current = false;
        setIsRunning(false);
      }

      if (result.success) {
        options.onSuccess?.(result.data);
        if (options.refresh || options.redirectTo) {
          startTransition(() => {
            if (options.refresh) router.refresh();
            if (options.redirectTo) router.push(options.redirectTo);
          });
        }
      } else {
        options.onError?.(
          result.error ?? "Something went wrong",
          result.fieldErrors,
        );
      }
    })();
  };

  return { execute, isPending: isRunning };
}
