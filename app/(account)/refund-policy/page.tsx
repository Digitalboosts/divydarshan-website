import type { Metadata } from "next";
import { COMPANY } from "../_lib/company";
import { langOf, withLang } from "../_lib/text";
import { LegalDoc, type Section } from "../_ui/Legal";

// Refund & Cancellation Policy (in English).

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export const metadata: Metadata = {
  title: `Refund & Cancellation Policy · ${COMPANY.name}`,
  description: `When and how ${COMPANY.name} cancels and refunds pujas, offerings and prasad.`,
};

export default async function Page({ searchParams }: Props) {
  const lang = langOf((await searchParams).lang);
  const bookings = withLang("/user/bookings", lang);
  const contact = (
    <>
      <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a> or WhatsApp{" "}
      <a href={COMPANY.whatsapp} target="_blank" rel="noopener noreferrer">
        {COMPANY.phone}
      </a>
    </>
  );

  const sections: Section[] = [
    {
      id: "cancel",
      title: "Cancelling a puja",
      body: (
        <>
          <ul>
            <li>
              <b>At least 24 hours before the day of the puja:</b> you get a full refund.
            </li>
            <li>
              <b>Less than 24 hours before, or once the preparations have begun:</b> we cannot refund, but we will try to move your puja to
              another date if the temple allows it.
            </li>
            <li>
              <b>After the puja has been performed:</b> no refund.
            </li>
          </ul>
          <p>
            To cancel, write to {contact} with your order number (you can find it in <a href={bookings}>My Bookings</a>). A booking that was never
            paid for simply expires; nothing is charged.
          </p>
        </>
      ),
    },
    {
      id: "offerings",
      title: "Offerings (bhet and chadhava)",
      body: (
        <p>
          You can cancel an offering for a full refund until it has been made at the temple. Once offered, it cannot be cancelled or refunded.
        </p>
      ),
    },
    {
      id: "our-side",
      title: "If we cannot perform your puja",
      body: (
        <p>
          If a puja or offering cannot take place, for example because the temple is closed, because of orders of the authorities or because of
          events beyond our control, we will tell you and you can choose another date or a full refund.
        </p>
      ),
    },
    {
      id: "prasad",
      title: "Prasad delivery",
      body: (
        <>
          <p>
            Prasad is sacred and often perishable, so it cannot be returned. If it arrives damaged or does not arrive, tell us within 7 days of
            the delivery (or of the expected delivery date) at {contact}, with a photo if it is damaged. We will send it again or refund the
            prasad and delivery charge.
          </p>
          <p>
            If the address you gave was wrong or incomplete, or nobody was available to receive the parcel, we may not be able to send it
            again free of charge.
          </p>
        </>
      ),
    },
    {
      id: "payment-issues",
      title: "Failed or double payments",
      body: (
        <p>
          If money was taken from your account but your booking does not show as paid, or you were charged twice, the extra amount is normally
          returned automatically by the bank or by Razorpay. If it is not, write to us with the payment details and we will refund it within 5–7
          business days of confirming it.
        </p>
      ),
    },
    {
      id: "how",
      title: "How refunds are paid",
      body: (
        <ul>
          <li>Refunds go back to the original payment method (card, UPI, net banking or wallet). We do not refund in cash.</li>
          <li>We start the refund within 2 business days of approving it. Your bank usually credits it within 5–7 business days.</li>
          <li>If you used a coupon, the refund is the amount you actually paid.</li>
        </ul>
      ),
    },
    {
      id: "darshan",
      title: "Daily Darshan",
      body: <p>Daily Darshan on WhatsApp is free, so there is nothing to refund. You can leave the channel at any time.</p>,
    },
  ];

  return (
    <LegalDoc
      lang={lang}
      title="Refund & Cancellation Policy"
      intro={
        <p>
          This policy applies to pujas, offerings and prasad booked on {COMPANY.name}. We want every devotee to be at peace with their booking: if
          anything goes wrong, please contact us and we will make it right.
        </p>
      }
      sections={sections}
    />
  );
}
