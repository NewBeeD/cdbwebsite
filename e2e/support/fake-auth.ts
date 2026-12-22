// A tiny stand-in for Supabase Auth (GoTrue), just enough for the e2e tests to sign in
// with a password, keep the session, sign out, and list (no) two-factor apps. Its tokens
// use alg HS256, so supabase-js verifies them by asking GET /auth/v1/user, which this answers.
// TEST ONLY: never point a real deployment at it.

import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { E2E_PASSWORD, E2E_USERS, FAKE_AUTH_PORT, type E2EUser } from "./config";

const users: readonly E2EUser[] = Object.values(E2E_USERS);

const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");

function userJson(user: E2EUser) {
  return {
    id: user.id,
    aud: "authenticated",
    role: "authenticated",
    email: user.email,
    email_confirmed_at: "2026-01-01T00:00:00Z",
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: { display_name: user.displayName },
    identities: [],
    factors: [],
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
}

function session(user: E2EUser) {
  const now = Math.floor(Date.now() / 1000);
  const expiresIn = 3600;
  const payload = {
    sub: user.id,
    email: user.email,
    aud: "authenticated",
    role: "authenticated",
    aal: "aal1",
    amr: [{ method: "password", timestamp: now }],
    session_id: `e2e-session-${user.id}`,
    iat: now,
    exp: now + expiresIn,
  };
  return {
    access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64(payload)}.${Buffer.from("e2e-signature").toString("base64url")}`,
    token_type: "bearer",
    expires_in: expiresIn,
    expires_at: now + expiresIn,
    refresh_token: `e2e-refresh-${user.id}`,
    user: userJson(user),
  };
}

function userFromToken(header: string | undefined): E2EUser | undefined {
  const token = header?.replace(/^Bearer\s+/i, "");
  const payload = token?.split(".")[1];
  if (!payload) return undefined;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof claims.exp !== "number" || claims.exp * 1000 < Date.now()) return undefined;
    return users.find((u) => u.id === claims.sub);
  } catch {
    return undefined;
  }
}

async function body(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
  } catch {
    return {};
  }
}

function send(res: ServerResponse, status: number, data?: unknown) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(data === undefined ? undefined : JSON.stringify(data));
}

const authError = (code: string, msg: string) => ({ code, error_code: code, msg, message: msg });

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${FAKE_AUTH_PORT}`);
  const path = url.pathname;

  if (path === "/health") return send(res, 200, { ok: true });

  if (req.method === "POST" && path === "/auth/v1/token") {
    const data = await body(req);
    const grant = url.searchParams.get("grant_type");
    if (grant === "password") {
      const user = users.find((u) => u.email === data.email);
      if (!user || data.password !== E2E_PASSWORD) {
        return send(res, 400, authError("invalid_credentials", "Invalid login credentials"));
      }
      return send(res, 200, session(user));
    }
    if (grant === "refresh_token") {
      const user = users.find((u) => data.refresh_token === `e2e-refresh-${u.id}`);
      if (!user)
        return send(res, 400, authError("refresh_token_not_found", "Invalid Refresh Token"));
      return send(res, 200, session(user));
    }
    return send(res, 400, authError("validation_failed", "Unsupported grant type"));
  }

  if (req.method === "GET" && path === "/auth/v1/user") {
    const user = userFromToken(req.headers.authorization);
    if (!user) return send(res, 401, authError("bad_jwt", "invalid JWT"));
    return send(res, 200, userJson(user));
  }

  if (req.method === "POST" && path === "/auth/v1/logout") return send(res, 204);

  if (req.method === "GET" && path === "/auth/v1/admin/users") {
    return send(res, 200, { users: users.map(userJson), aud: "authenticated" });
  }

  return send(res, 404, authError("not_found", `Fake auth has no ${req.method} ${path}`));
});

server.listen(FAKE_AUTH_PORT, "127.0.0.1", () => {
  console.log(`Fake Supabase Auth listening on http://127.0.0.1:${FAKE_AUTH_PORT}`);
});
