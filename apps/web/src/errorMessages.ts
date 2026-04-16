const messages: Record<string, string> = {
  VALIDATION_ERROR: 'Text must be between 1 and 500 characters.',
  INTERNAL_ERROR: 'Something went wrong. Please try again.',
  NOT_FOUND: 'This todo no longer exists. Refresh to update the list.',
};

const NETWORK_FALLBACK = "Couldn't save — check your connection and retry.";

export function messageForCode(code: string | undefined): string {
  if (!code) return NETWORK_FALLBACK;
  return messages[code] ?? NETWORK_FALLBACK;
}
