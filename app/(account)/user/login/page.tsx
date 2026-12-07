import type { Metadata } from "next";
import { langOf } from "../../_lib/text";
import { LoginPage } from "../../_ui/LoginPage";
import { Shell } from "../../_ui/Shell";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// no-referrer: the address can hold a login code (from the email's button).
export const metadata: Metadata = { title: "Login · Divy Darshan", robots: { index: false }, referrer: "no-referrer" };

export default async function Page({ searchParams }: Props) {
  const query = await searchParams;
  const lang = langOf(query.lang);
  const next = query.next ?? query.redirect;
  // From the login email's button: ?email=…&code=…
  const email = typeof query.email === "string" ? query.email.slice(0, 254) : "";
  const code = typeof query.code === "string" ? query.code.replace(/\D/g, "").slice(0, 6) : "";
  const initial = email && code.length === 6 ? { email, code } : undefined;
  return (
    <Shell lang={lang}>
      <LoginPage lang={lang} next={typeof next === "string" ? next : null} initial={initial} />
    </Shell>
  );
}
