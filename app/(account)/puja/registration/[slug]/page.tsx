import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { resolveBooking } from "@/lib/booking";
import { langOf } from "../../../_lib/text";
import { Checkout } from "../../../_ui/Checkout";

// /puja/registration/<package slug>: where the puja pages' "Choose plan" and the bhet
// pages' "Next" send devotees. ?event=<puja or seva slug> picks the puja when the package
// slug is shared; otherwise the page the devotee came from does (see lib/booking.ts).

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Book · Divy Darshan", robots: { index: false } };

export default async function RegistrationPage({ params, searchParams }: Props) {
  const [{ slug }, query, h] = await Promise.all([params, searchParams, headers()]);
  const lang = langOf(query.lang);
  const event = typeof query.event === "string" ? query.event : undefined;
  const booking = await resolveBooking(decodeURIComponent(slug), { event, referer: h.get("referer"), lang });
  if (!booking) notFound();
  // The checkout has its own header (logo and steps) instead of the site's navigation.
  return <Checkout booking={booking} lang={lang} />;
}
