import type { useToast } from "@/hooks/use-toast";

type ToastFn = ReturnType<typeof useToast>["toast"];

/**
 * A failed AI generation request. Carries the HTTP status so callers can
 * tell "sign in first" (401) apart from "daily limit reached" (429).
 */
export class AiGenerateError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/**
 * POST to one of the AI generation endpoints with the signed-in user's
 * token attached. The endpoints require authentication and enforce the
 * free plan's daily generation limit server-side; this unwraps the JSON
 * result on success and throws an AiGenerateError on failure.
 */
export async function aiGenerateRequest(url: string, payload: unknown): Promise<any> {
  const token = localStorage.getItem("sfs_token");
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new AiGenerateError(
      data.error || data.message || "Failed to generate",
      res.status,
      data.code
    );
  }
  return data;
}

/**
 * Show the right toast for a failed AI generation: a sign-in prompt for
 * 401, the daily-limit message (with the upgrade path in the server's
 * message) for 429, and the raw error otherwise.
 */
export function toastAiGenerateError(toast: ToastFn, err: unknown) {
  if (err instanceof AiGenerateError && err.status === 401) {
    toast({
      title: "Please sign in",
      description: "You need to be signed in to use AI generation.",
      variant: "destructive",
    });
    return;
  }
  if (err instanceof AiGenerateError && err.status === 429) {
    toast({
      title: "Daily AI limit reached",
      description: err.message,
      variant: "destructive",
    });
    return;
  }
  toast({
    title: "Error",
    description: err instanceof Error ? err.message : "Failed to generate",
    variant: "destructive",
  });
}
