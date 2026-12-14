"use client";

import { startTransition, type FormEvent } from "react";

/**
 * React resets uncontrolled forms after an `action=` submission, which wipes what the user typed
 * when the server rejects it. Submitting through onSubmit keeps their input intact.
 */
export function submitKeepingValues(dispatch: (fd: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => dispatch(fd));
  };
}
