// A tiny stand-in for Supabase Auth (GoTrue) and Storage, just enough for the e2e tests to
// sign in with a password, keep the session, sign out, pass two-factor (for logins marked
// twoFactor: the only code is E2E_TOTP_CODE), and keep uploaded files in memory. Its tokens
// use alg HS256, so supabase-js verifies them by asking GET /auth/v1/user, which this answers.
// TEST ONLY: never point a real deployment at it.

import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { E2E_PASSWORD, E2E_TOTP_CODE, E2E_USERS, FAKE_AUTH_PORT, type E2EUser } from "./config";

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
    factors: user.twoFactor
      ? [
          {
            id: factorId(user),
            friendly_name: "SAMPLE phone",
            factor_type: "totp",
            status: "verified",
            created_at: "2026-01-01T00:00:00Z",
            updated_at: "2026-01-01T00:00:00Z",
          },
        ]
      : [],
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
}

const factorId = (user: E2EUser) => `factor-${user.id}`;

function session(user: E2EUser, aal: "aal1" | "aal2" = "aal1") {
  const now = Math.floor(Date.now() / 1000);
  const expiresIn = 3600;
  const payload = {
    sub: user.id,
    email: user.email,
    aud: "authenticated",
    role: "authenticated",
    aal,
    amr: [
      { method: "password", timestamp: now },
      ...(aal === "aal2" ? [{ method: "totp", timestamp: now }] : []),
    ],
    session_id: `e2e-session-${user.id}`,
    iat: now,
    exp: now + expiresIn,
  };
  return {
    access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64(payload)}.${Buffer.from("e2e-signature").toString("base64url")}`,
    token_type: "bearer",
    expires_in: expiresIn,
    expires_at: now + expiresIn,
    refresh_token: `e2e-refresh-${aal}-${user.id}`,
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
      const match = /^e2e-refresh-(aal1|aal2)-(.+)$/.exec(String(data.refresh_token));
      const user = match && users.find((u) => u.id === match[2]);
      if (!match || !user)
        return send(res, 400, authError("refresh_token_not_found", "Invalid Refresh Token"));
      return send(res, 200, session(user, match[1] as "aal1" | "aal2"));
    }
    return send(res, 400, authError("validation_failed", "Unsupported grant type"));
  }

  if (req.method === "GET" && path === "/auth/v1/user") {
    const user = userFromToken(req.headers.authorization);
    if (!user) return send(res, 401, authError("bad_jwt", "invalid JWT"));
    return send(res, 200, userJson(user));
  }

  if (req.method === "POST" && path === "/auth/v1/logout") return send(res, 204);

  // Two-factor: a challenge, then the code. Only logins with twoFactor have a factor.
  const factorPath = /^\/auth\/v1\/factors\/([^/]+)\/(challenge|verify)$/.exec(path);
  if (req.method === "POST" && factorPath) {
    const user = userFromToken(req.headers.authorization);
    if (!user) return send(res, 401, authError("bad_jwt", "invalid JWT"));
    if (!user.twoFactor || factorPath[1] !== factorId(user)) {
      return send(res, 404, authError("mfa_factor_not_found", "Factor not found"));
    }
    if (factorPath[2] === "challenge") {
      return send(res, 200, {
        id: `challenge-${user.id}`,
        type: "totp",
        expires_at: Math.floor(Date.now() / 1000) + 300,
      });
    }
    const data = await body(req);
    if (data.code !== E2E_TOTP_CODE) {
      return send(res, 422, authError("mfa_verification_failed", "Invalid TOTP code entered"));
    }
    return send(res, 200, session(user, "aal2"));
  }

  // Storage: one private bucket, kept in memory. Only the server (secret key) uses it.
  if (path.startsWith("/storage/v1/")) return storage(req, res, url);

  if (req.method === "GET" && path === "/auth/v1/admin/users") {
    return send(res, 200, { users: users.map(userJson), aud: "authenticated" });
  }

  return send(res, 404, authError("not_found", `Fake auth has no ${req.method} ${path}`));
});

const files = new Map<string, { data: Buffer; type: string }>();

async function raw(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks);
}

/** A raw body, or the file part of a multipart upload (what supabase-js sends for a Blob). */
function fileFromUpload(data: Buffer, type: string): { data: Buffer; type: string } {
  const boundary = /multipart\/form-data;.*boundary=("?)([^";]+)\1/i.exec(type)?.[2];
  if (!boundary) return { data, type };
  const delimiter = Buffer.from(`--${boundary}`);
  let start = data.indexOf(delimiter);
  while (start !== -1) {
    const next = data.indexOf(delimiter, start + delimiter.length);
    if (next === -1) break;
    const part = data.subarray(start + delimiter.length + 2, next - 2); // drop CRLFs
    const split = part.indexOf("\r\n\r\n");
    const headers = part.subarray(0, split).toString("utf8");
    if (/filename=/i.test(headers)) {
      const partType =
        /content-type:\s*([^\r\n]+)/i.exec(headers)?.[1] ?? "application/octet-stream";
      return { data: Buffer.from(part.subarray(split + 4)), type: partType };
    }
    start = next;
  }
  return { data, type };
}

async function storage(req: IncomingMessage, res: ServerResponse, url: URL) {
  const rest = decodeURIComponent(url.pathname.slice("/storage/v1/".length));
  const signed = /^object\/sign\/(.+)$/.exec(rest);
  if (signed && req.method === "GET") {
    const file = url.searchParams.get("token") === "e2e-token" ? files.get(signed[1]) : undefined;
    if (!file)
      return send(res, 400, { statusCode: "404", error: "not_found", message: "Object not found" });
    res.writeHead(200, { "content-type": file.type });
    return res.end(file.data);
  }
  if (signed && req.method === "POST") {
    if (!files.has(signed[1])) {
      return send(res, 400, { statusCode: "404", error: "not_found", message: "Object not found" });
    }
    return send(res, 200, { signedURL: `/object/sign/${signed[1]}?token=e2e-token` });
  }
  const secret =
    req.headers.authorization === "Bearer e2e-secret-key" ||
    req.headers.apikey === "e2e-secret-key";
  if (!secret) {
    return send(res, 403, { statusCode: "403", error: "Unauthorized", message: "Secret key only" });
  }
  const object = /^object\/(.+)$/.exec(rest);
  if (!object) return send(res, 404, { statusCode: "404", error: "not_found", message: rest });
  const key = object[1];
  if (req.method === "POST" || req.method === "PUT") {
    if (req.method === "POST" && files.has(key) && req.headers["x-upsert"] !== "true") {
      return send(res, 400, {
        statusCode: "409",
        error: "Duplicate",
        message: "The resource already exists",
      });
    }
    files.set(key, fileFromUpload(await raw(req), String(req.headers["content-type"] ?? "")));
    return send(res, 200, { Id: key, Key: key });
  }
  if (req.method === "GET") {
    const file = files.get(key);
    if (!file)
      return send(res, 400, { statusCode: "404", error: "not_found", message: "Object not found" });
    res.writeHead(200, { "content-type": file.type });
    return res.end(file.data);
  }
  if (req.method === "DELETE") {
    // DELETE /object/<bucket> with { prefixes: [paths] }
    const { prefixes } = (await body(req)) as { prefixes?: string[] };
    const removed = (prefixes ?? []).filter((p) => files.delete(`${key}/${p}`));
    return send(
      res,
      200,
      removed.map((name) => ({ name })),
    );
  }
  return send(res, 405, { statusCode: "405", error: "method", message: "Not allowed" });
}

server.listen(FAKE_AUTH_PORT, "127.0.0.1", () => {
  console.log(`Fake Supabase Auth listening on http://127.0.0.1:${FAKE_AUTH_PORT}`);
});
