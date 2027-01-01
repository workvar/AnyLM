// Coarse failure codes for analytics. Raw messages are never forwarded: they
// may contain credentials or something the user wrote.

/** Coarse chat failure code — never forward raw messages (may contain user content). */
function coarseChatErrorCode(e: unknown): string {
  if (!(e instanceof Error)) return "chat_error";
  const msg = e.message;
  if (msg === "No model selected") return "no_model";
  if (msg === "Blocked by organization policy.") return "policy_blocked";
  return "chat_error";
}

/** Coarse auth failure code — never forward raw messages (may contain credentials). */
function coarseAuthErrorCode(e: unknown): string {
  if (!(e instanceof Error)) return "auth_error";
  const msg = e.message;
  if (msg === "Invalid email or password") return "invalid_credentials";
  if (msg === "Email already registered") return "email_exists";
  if (msg === "Password must be at least 6 characters") return "weak_password";
  if (msg === "Enter a valid email address") return "invalid_email";
  if (msg.startsWith("Too many attempts")) return "rate_limited";
  if (msg === "Sign-in did not return a session") return "oauth_failed";
  if (msg === "Account not found") return "account_not_found";
  if (msg === "This account has been disabled") return "account_disabled";
  return "auth_error";
}

/** Coarse Ollama setup failure — never forward raw error strings. */
function coarseOllamaError(message?: string): string {
  if (!message) return "start_failed";
  if (message.includes("not installed")) return "not_installed";
  if (message.includes("reachable")) return "timeout";
  return "start_failed";
}

export { coarseChatErrorCode, coarseAuthErrorCode, coarseOllamaError };
