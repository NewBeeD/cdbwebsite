// Creates the FIRST admin login, before anyone can use the Staff logins page.
//
//   npm run admin:create -- you@example.com "Your Name"
//   npm run admin:create -- you@example.com "Your Name" --link
//
// Sends a Supabase invite email (or reuses the login if that email already has one) and
// gives the person the admin role. With --link no email is sent: the script prints a
// one-time sign-in link instead (for before Supabase's email templates or SMTP are set up).
// Open it yourself, in your own browser, and share it with nobody: it signs you in. After that, invite everyone else from /admin/users.
// Needs DATABASE_URL (or DIRECT_URL), NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY and
// NEXT_PUBLIC_SITE_URL in .env.

import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { createClient } from "@supabase/supabase-js";
import { PrismaClient } from "../lib/generated/prisma/client";
import { normaliseEmail } from "../lib/auth/forms";

function need(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set in .env.`);
  return value;
}

async function main() {
  const args = process.argv.slice(2);
  const printLink = args.includes("--link");
  const [rawEmail, ...nameParts] = args.filter((a) => a !== "--link");
  const email = normaliseEmail(rawEmail);
  const displayName = nameParts.join(" ").trim();
  if (!email || !displayName) {
    console.error('Usage: npm run admin:create -- you@example.com "Your Name" [--link]');
    process.exit(1);
  }

  const supabase = createClient(need("NEXT_PUBLIC_SUPABASE_URL"), need("SUPABASE_SECRET_KEY"), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const site = need("NEXT_PUBLIC_SITE_URL").replace(/\/+$/, "");

  // Reuse the login if it already exists, otherwise invite.
  let userId: string | undefined;
  for (let page = 1; !userId; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    userId = data.users.find((u) => u.email?.toLowerCase() === email)?.id;
    if (data.users.length < 1000) break;
  }
  // --link: a one-time link to /admin/auth/confirm, the same page the email template
  // links to. "invite" for a new login, "recovery" (choose a password) for an existing one.
  let link: string | null = null;
  if (printLink) {
    const type = userId ? "recovery" : "invite";
    const { data, error } = await supabase.auth.admin.generateLink(
      type === "invite"
        ? { type, email, options: { data: { display_name: displayName } } }
        : { type, email },
    );
    if (error) throw error;
    userId = data.user.id;
    const q = new URLSearchParams({
      token_hash: data.properties.hashed_token,
      type,
      next: "/admin/set-password",
    });
    link = `${site}/admin/auth/confirm?${q}`;
    console.log(
      type === "invite"
        ? `Login made for ${email} (no email sent).`
        : `${email} already has a login.`,
    );
  } else if (userId) {
    console.log(`${email} already has a login. Giving it the admin role.`);
  } else {
    const { data, error } = await supabase.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${site}/admin/set-password`,
      data: { display_name: displayName },
    });
    if (error) throw error;
    userId = data.user.id;
    console.log(`Invite sent to ${email}.`);
  }

  const connectionString = process.env.DIRECT_URL ?? need("DATABASE_URL");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    const existing = await prisma.user.findUnique({ where: { id: userId } });
    const roles = Array.from(new Set([...(existing?.roles ?? []), "admin" as const]));
    await prisma.user.upsert({
      where: { id: userId },
      create: { id: userId, email, displayName, roles },
      update: { roles, active: true },
    });
  } finally {
    await prisma.$disconnect();
  }
  if (link) {
    console.log(
      `Done. ${displayName} is an admin. Open this link in your browser (it works once, and\n` +
        "expires after Supabase's email link time, usually 1 hour), choose a password, then set\n" +
        "up two-factor login. Don't send it to anyone or paste it anywhere:\n\n" +
        link +
        "\n",
    );
    return;
  }
  console.log(
    `Done. ${displayName} is an admin. They choose a password from the email link, then ` +
      "set up two-factor login at their first sign-in.",
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
