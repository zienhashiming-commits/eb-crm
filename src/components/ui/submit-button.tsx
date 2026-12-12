"use client";

import type { ComponentProps } from "react";
import { Button } from "./button";

/** A submit button that shows "Saving…" and disables itself while the form is sending. */
export function SubmitButton({
  children,
  pending = false,
  pendingText = "Saving…",
  ...props
}: ComponentProps<typeof Button> & { pending?: boolean; pendingText?: string }) {
  return (
    <Button type="submit" disabled={pending || props.disabled} aria-busy={pending} {...props}>
      {pending ? pendingText : children}
    </Button>
  );
}
