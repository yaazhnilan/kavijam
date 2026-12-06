import type { Instrumentation } from "next";

/**
 * Logs every server error as one JSON line, so the host's log search and
 * alerts can count them by page. Send these to an error tracker later if needed.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const e = err as Error & { digest?: string };
  console.error(
    JSON.stringify({
      level: "error",
      at: new Date().toISOString(),
      message: e.message,
      digest: e.digest,
      path: request.path,
      method: request.method,
      route: context.routePath,
      kind: context.routeType,
    }),
  );
};
