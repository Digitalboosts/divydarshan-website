import type { Metadata } from "next";
import { langOf } from "../../_lib/text";
import { Bookings } from "../../_ui/Bookings";
import { Shell } from "../../_ui/Shell";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export const metadata: Metadata = { title: "My bookings · Divy Darshan", robots: { index: false } };

export default async function Page({ searchParams }: Props) {
  const lang = langOf((await searchParams).lang);
  return (
    <Shell lang={lang} active="bookings">
      <Bookings lang={lang} />
    </Shell>
  );
}
