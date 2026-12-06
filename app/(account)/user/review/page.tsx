import { redirect } from "next/navigation";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Reviews are not open yet: the reference pages' "Review" link goes to the bookings. */
export default async function Page({ searchParams }: Props) {
  const { lang } = await searchParams;
  redirect(typeof lang === "string" ? `/user/bookings?lang=${encodeURIComponent(lang)}` : "/user/bookings");
}
