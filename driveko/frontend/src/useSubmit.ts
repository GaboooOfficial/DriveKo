import { useState, type SubmitEvent } from "react";
import { ApiError, errorMessage } from "./api";

/** Runs a form's action and keeps track of whether it is busy and what went wrong. */
export function useSubmit(action: (form: FormData) => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setFields({});
    try {
      await action(form);
    } catch (reason) {
      const fieldErrors = reason instanceof ApiError ? reason.fields : {};
      setFields(fieldErrors);
      // Messages shown under a field don't need to be repeated above the button.
      if (Object.keys(fieldErrors).length === 0) setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  return { onSubmit, busy, error, fields };
}
