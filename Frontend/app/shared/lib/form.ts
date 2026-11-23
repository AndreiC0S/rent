import type { FormEvent } from "react";

export type Submit = FormEvent<HTMLFormElement>;
export const form = (e: Submit) =>
  Object.fromEntries(new FormData(e.currentTarget));
