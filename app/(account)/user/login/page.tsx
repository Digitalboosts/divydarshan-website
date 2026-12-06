import type { Metadata } from "next";
import { langOf } from "../../_lib/text";
import { LoginPage } from "../../_ui/LoginPage";
import { Shell } from "../../_ui/Shell";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export const metadata: Metadata = { title: "Login · Divy Darshan", robots: { index: false } };

export default async function Page({ searchParams }: Props) {
  const query = await searchParams;
  const lang = langOf(query.lang);
  const next = query.next ?? query.redirect;
  return (
    <Shell lang={lang}>
      <LoginPage lang={lang} next={typeof next === "string" ? next : null} />
    </Shell>
  );
}
