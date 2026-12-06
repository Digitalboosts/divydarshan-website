import { redirect } from "next/navigation";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Puja videos are shown with each booking. */
export default async function Page({ searchParams }: Props) {
  const { lang } = await searchParams;
  redirect(typeof lang === "string" ? `/user/bookings?lang=${encodeURIComponent(lang)}` : "/user/bookings");
}
