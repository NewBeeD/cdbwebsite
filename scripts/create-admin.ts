// Creates the FIRST admin login, before anyone can use the Staff logins page.
//
//   npm run admin:create -- you@example.com "Your Name"
//
// Sends a Supabase invite email (or reuses the login if that email already has one) and
// gives the person the admin role. After that, invite everyone else from /admin/users.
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
  const [rawEmail, ...nameParts] = process.argv.slice(2);
  const email = normaliseEmail(rawEmail);
  const displayName = nameParts.join(" ").trim();
  if (!email || !displayName) {
    console.error('Usage: npm run admin:create -- you@example.com "Your Name"');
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
  if (userId) {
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
  console.log(
    `Done. ${displayName} is an admin. They choose a password from the email link, then ` +
      "set up two-factor login at their first sign-in.",
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
