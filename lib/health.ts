// Payload for /api/health, which Render polls to decide whether the service is up.
// It deliberately does not touch the database: a short Supabase blip should not make
// Render restart a healthy web server.

export type HealthPayload = {
  status: "ok";
  time: string;
  commit: string | null;
};

export function healthPayload(
  now: Date = new Date(),
  env: Record<string, string | undefined> = process.env,
): HealthPayload {
  return {
    status: "ok",
    time: now.toISOString(),
    // Render sets RENDER_GIT_COMMIT on every deploy.
    commit: env.RENDER_GIT_COMMIT?.slice(0, 7) ?? null,
  };
}
