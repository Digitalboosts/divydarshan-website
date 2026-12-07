import type { Metadata } from "next";
import { COMPANY } from "../_lib/company";
import { legalFor } from "../_lib/legal";
import { langOf, withLang } from "../_lib/text";
import { LegalDoc, type Section } from "../_ui/Legal";

// Terms of Use (in English). The footer's "Grievance Redressal" link is /terms-of-use?grievance=true:
// that shows the Grievance Officer at the top of the page.

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export const metadata: Metadata = {
  title: `Terms of Use · ${COMPANY.name}`,
  description: `The terms for using ${COMPANY.name} and booking pujas, offerings and prasad.`,
};

function Grievance() {
  const g = COMPANY.grievance;
  return (
    <>
      <p>
        If you have a complaint about a booking, a payment, the content on the Platform or the way we handle your personal data, please
        write to our Grievance Officer. Tell us your order number (if any), what happened and what you would like us to do.
      </p>
      <ul>
        <li>
          <b>{g.title}</b>
        </li>
        <li>
          Email: <a href={`mailto:${g.email}`}>{g.email}</a>
        </li>
        <li>
          Phone / WhatsApp: <a href={`tel:${COMPANY.tel}`}>{g.phone}</a>
        </li>
        <li>Address: {[COMPANY.name, ...COMPANY.address].join(", ")}</li>
      </ul>
      <p>
        We acknowledge every complaint within 24 hours and aim to resolve it within 15 days of receiving it. This is in line with the
        Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021 and the Consumer Protection (E-Commerce)
        Rules, 2020.
      </p>
    </>
  );
}

export default async function Page({ searchParams }: Props) {
  const params = await searchParams;
  const lang = langOf(params.lang);
  const refund = withLang("/refund-policy", lang);
  const privacy = withLang("/privacy-and-cookie-policy", lang);

  const sections: Section[] = [
    {
      id: "services",
      title: "Our services",
      body: (
        <>
          <p>Through the Platform you can:</p>
          <ul>
            <li>book a puja to be performed at a temple in your name and the names of your family;</li>
            <li>make an offering (bhet or chadhava) at a temple;</li>
            <li>receive the prasad of your puja at your address in India;</li>
            <li>follow Daily Darshan, our free WhatsApp channel with the day&apos;s darshan.</li>
          </ul>
          <p>
            Pujas and offerings are performed by the priests and pandits of the temple, or by pandits we work with at the temple, following
            that temple&apos;s traditions. {COMPANY.name} arranges the booking, passes your details to them, shares the updates with you and
            arranges the delivery of the prasad.
          </p>
        </>
      ),
    },
    {
      id: "account",
      title: "Your account",
      body: (
        <>
          <p>
            You log in with your email address and a one-time code that we email to you. Keep access to your email safe: anyone who can read
            it can log in to your account. You are responsible for what is done from your account.
          </p>
          <p>
            You must be at least 18 years old to book on the Platform, or book with the consent of a parent or guardian. Please give us
            correct and complete information and keep it up to date.
          </p>
        </>
      ),
    },
    {
      id: "bookings",
      title: "Bookings, prices and payment",
      body: (
        <>
          <ul>
            <li>Prices are shown in Indian Rupees (₹) and include applicable taxes unless stated otherwise.</li>
            <li>Each puja package says how many names it covers and what it includes. Delivery charges, if any, are shown before you pay.</li>
            <li>
              Payments are processed by our payment partner, Razorpay. We do not see or store your card, UPI or bank details.
            </li>
            <li>A booking is confirmed only when the payment is received and the booking appears as paid in My Bookings.</li>
            <li>
              We may refuse or cancel a booking, for example if a price was shown wrongly, if the temple cannot accept it or if we suspect
              misuse. If you have paid, we refund the full amount.
            </li>
            <li>Coupons are subject to the conditions shown with them and cannot be exchanged for cash.</li>
          </ul>
        </>
      ),
    },
    {
      id: "details",
      title: "The details you give for a puja",
      body: (
        <p>
          The names, gotra, sankalp (wish) and address you enter are passed on as you write them: to the pandit for the sankalp and to our
          delivery partner for the prasad. Please check them before you pay. We cannot be responsible for a puja or a delivery affected by
          wrong or incomplete details given to us. If you notice a mistake, contact us as soon as possible and we will try to correct it
          before the puja.
        </p>
      ),
    },
    {
      id: "puja",
      title: "Performing the puja",
      body: (
        <>
          <p>
            We perform the puja on the date you chose, or on the date shown for that puja. Sometimes a date must change, for example because
            of temple rules, festivals, crowd control, weather or orders of the authorities. We will tell you and offer another date or a
            refund, as set out in our <a href={refund}>Refund &amp; Cancellation Policy</a>.
          </p>
          <p>
            Where the temple allows it, we share photos and/or a video of your puja on WhatsApp. Some temples do not allow photography inside;
            the video may be shortened or edited.
          </p>
        </>
      ),
    },
    {
      id: "prasad",
      title: "Prasad and offerings",
      body: (
        <ul>
          <li>Prasad is delivered to addresses in India by our delivery partners. Delivery times are estimates and depend on your location.</li>
          <li>Prasad is sacred and often perishable, so it cannot be returned. Perishable items may be sent as dry prasad.</li>
          <li>Offerings made at the temple become the temple&apos;s and are not returned.</li>
        </ul>
      ),
    },
    {
      id: "faith",
      title: "The spiritual nature of our services",
      body: (
        <p>
          Pujas and offerings are acts of faith. The benefits described on the Platform reflect traditional beliefs and scriptures; we do not
          promise or guarantee any particular result, such as in health, wealth, relationships or career. Nothing on the Platform is medical,
          legal or financial advice.
        </p>
      ),
    },
    {
      id: "darshan",
      title: "Daily Darshan on WhatsApp",
      body: (
        <p>
          Daily Darshan is free. You can follow or leave the WhatsApp channel at any time. WhatsApp&apos;s own terms and privacy policy apply to
          your use of WhatsApp.
        </p>
      ),
    },
    {
      id: "use",
      title: "Using the Platform fairly",
      body: (
        <>
          <p>You agree not to:</p>
          <ul>
            <li>use the Platform for anything unlawful, or make false or fraudulent bookings or payments;</li>
            <li>book in another person&apos;s name without their consent;</li>
            <li>copy, scrape or resell the Platform&apos;s content or services;</li>
            <li>try to break into, overload or disrupt the Platform;</li>
            <li>abuse or harass our team, the temples or the pandits.</li>
          </ul>
          <p>We may suspend or close an account that breaks these Terms.</p>
        </>
      ),
    },
    {
      id: "content",
      title: "Content and trademarks",
      body: (
        <p>
          The {COMPANY.name} name and logo, and the Platform&apos;s text and design, belong to {COMPANY.name} or are used with permission.
          Images of deities and temples belong to their owners. You may use the Platform for your own personal, non-commercial use only.
        </p>
      ),
    },
    {
      id: "third-parties",
      title: "Other services",
      body: (
        <p>
          The Platform uses services of other companies, such as Razorpay for payments, WhatsApp for messages and courier companies for
          delivery. Their own terms apply to them. Links to other websites are given for convenience; we are not responsible for their
          content.
        </p>
      ),
    },
    {
      id: "liability",
      title: "Our liability",
      body: (
        <p>
          We take care to run the Platform well, but it is provided &quot;as is&quot; and may sometimes be unavailable. To the extent the law
          allows, our total liability for any booking is limited to the amount you paid for that booking, and we are not liable for indirect or
          consequential loss. Nothing in these Terms limits your rights under the Consumer Protection Act, 2019 or any liability that cannot be
          limited by law.
        </p>
      ),
    },
    {
      id: "privacy",
      title: "Privacy",
      body: (
        <p>
          How we collect and use your personal data is explained in our <a href={privacy}>Privacy Policy</a>.
        </p>
      ),
    },
    {
      id: "changes",
      title: "Changes to these Terms",
      body: (
        <p>
          We may update these Terms from time to time. The date at the top shows when they last changed. Bookings already paid for stay under
          the Terms that applied when you paid.
        </p>
      ),
    },
    {
      id: "law",
      title: "Governing law and disputes",
      body: (
        <p>
          These Terms are governed by the laws of India. If something goes wrong, please contact us first; most issues are solved quickly. Subject
          to your rights as a consumer, the courts at {COMPANY.jurisdiction} have jurisdiction over any dispute.
        </p>
      ),
    },
    { id: "grievance", title: "Grievance redressal", body: <Grievance /> },
  ];

  const t = legalFor(lang);
  const top = params.grievance ? (
    <section className="lg-callout" aria-label={t.grievance}>
      <h2>{t.grievance}</h2>
      <Grievance />
    </section>
  ) : undefined;

  return (
    <LegalDoc
      lang={lang}
      title="Terms of Use"
      top={top}
      intro={
        <p>
          These Terms of Use (&quot;Terms&quot;) apply to the {COMPANY.name} website at divydarshan.in, its pages in every language and our
          WhatsApp services (together, the &quot;Platform&quot;), operated by {COMPANY.name}, {COMPANY.address.join(", ")} (&quot;
          {COMPANY.name}&quot;, &quot;we&quot;, &quot;us&quot;). By using the Platform or making a booking you agree to these Terms. If you do
          not agree, please do not use the Platform.
        </p>
      }
      sections={sections}
    />
  );
}
