export function verifySameOrigin(request: Request): boolean {
  const originHeader = request.headers.get("origin");
  const refererHeader = request.headers.get("referer");
  const hostHeader = request.headers.get("host");

  const allowedOrigins = new Set<string>();
  if (hostHeader) {
    allowedOrigins.add(`http://${hostHeader}`);
    allowedOrigins.add(`https://${hostHeader}`);
  }
  if (process.env.APP_URL) {
    try {
      allowedOrigins.add(new URL(process.env.APP_URL).origin);
    } catch {
      // Ignore malformed APP_URL
    }
  }

  if (originHeader) {
    return allowedOrigins.has(originHeader);
  }

  if (refererHeader) {
    try {
      return allowedOrigins.has(new URL(refererHeader).origin);
    } catch {
      return false;
    }
  }

  // Non-browser API requests (e.g. curl/integration tests) omit both Origin and Referer.
  // Browsers always attach Origin on cross-site state-changing requests.
  return true;
}
