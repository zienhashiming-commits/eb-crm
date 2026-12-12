"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import type { FormState } from "@/lib/types";

/**
 * Sends a form to a server action WITHOUT clearing what the user typed.
 * (By default React empties the form after sending, which would lose
 * everything when we come back with "please fix the highlighted fields".)
 */
export function useFormAction(action: (prev: FormState, formData: FormData) => Promise<FormState>) {
  const [state, dispatch, pending] = useActionState(action, {});
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  };
  return { state, onSubmit, pending };
}
