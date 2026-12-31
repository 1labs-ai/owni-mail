/**
 * What of a provider's token endpoint answer may go into a log: the OAuth
 * `error` code of an error answer and the names of the fields of any other.
 * Never a value: a token answer holds tokens even when it lacks the one
 * expected, and an error body can repeat what was sent.
 */

/** The `error` code of an OAuth error answer (RFC 6749 section 5.2), or null. */
export function oauthErrorCode(body: string): string | null {
  try {
    const code = (JSON.parse(body) as { error?: unknown }).error;
    return typeof code === 'string' && /^[\w.-]{1,64}$/.test(code) ? code : null;
  } catch {
    return null;
  }
}

// Owni's change to Bulwark Webmail, 31 December 2026: why a provider refused, for the log.
/** The descriptions Keycloak gives for a refused renewal. Any other text is not logged: it could name a person or a token. */
const KNOWN_REASONS = [
  'Session not active', 'Client session not active', 'Offline session not active', 'Offline user session not found',
  "Session doesn't have required client", 'Token is not active', 'Stale token', 'Invalid refresh token',
  'Maximum allowed refresh token reuse exceeded', 'Refresh token issued before the user session started',
  'User disabled', 'Unknown user', 'Unmatching clients',
];

/** Why an OAuth error answer says it refused: one of the known descriptions, "another reason" for any other, null for none. */
export function oauthErrorReason(body: string): string | null {
  try {
    const text = (JSON.parse(body) as { error_description?: unknown }).error_description;
    if (typeof text !== 'string' || !text) return null;
    return KNOWN_REASONS.find((known) => known.toLowerCase() === text.trim().toLowerCase()) ?? 'another reason';
  } catch {
    return null;
  }
}

/**
 * What a catch-all logs of an error: its message, except a JSON parser's,
 * which quotes the text it read (a token answer, or a request body that
 * carries a code).
 */
export function loggableError(error: unknown): string {
  if (error instanceof SyntaxError) return 'Not valid JSON';
  return error instanceof Error ? error.message : 'Unknown error';
}

/** The field names of a parsed token answer. */
export function answerFields(answer: unknown): string[] {
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) return [];
  return Object.keys(answer).slice(0, 20).map((key) => key.slice(0, 64));
}
