"use client";

import { startTransition, useActionState, useCallback, useRef, type FormEvent } from "react";
import { unstable_rethrow } from "next/navigation";
import { formRequestError } from "@/lib/form-errors";

type ActionState = { error?: string; ok?: boolean };

/** Dispatch explicitly: a form action resets native fields even when it returns an error. */
export function usePreservedFormAction<State extends ActionState>(
  action: (previous: State, data: FormData) => Promise<State>,
  initialState: State,
) {
  const submitting = useRef(false);
  const safeAction = useCallback(async (previous: State, data: FormData): Promise<State> => {
    try {
      return await action(previous, data);
    } catch (error) {
      unstable_rethrow(error);
      return {
        ...previous,
        ok: false,
        error: formRequestError(error),
      };
    } finally {
      submitting.current = false;
    }
  }, [action]);
  const [state, dispatch, pending] = useActionState<State, FormData>(safeAction, initialState as Awaited<State>);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || pending) return;
    // Capture files and fields before rendering the pending/disabled state.
    const data = new FormData(event.currentTarget);
    submitting.current = true;
    startTransition(() => dispatch(data));
  }

  return [state, onSubmit, pending] as const;
}
