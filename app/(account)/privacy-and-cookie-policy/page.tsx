import type { Metadata } from "next";
import { COMPANY } from "../_lib/company";
import { langOf, withLang } from "../_lib/text";
import { LegalDoc, type Section } from "../_ui/Legal";

// Privacy & Cookie Policy (in English). It describes what this site really stores: see db/schema.ts
// (users, orders, addresses, otp_codes, sessions), lib/auth.ts (the dd_session cookie) and the
// browser storage in app/(account)/_lib/client.ts and _ui/Checkout.tsx. Update it when those change.

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export const metadata: Metadata = {
  title: `Privacy Policy · ${COMPANY.name}`,
  description: `What personal data ${COMPANY.name} collects, why, who it is shared with and your rights.`,
};

export default async function Page({ searchParams }: Props) {
  const lang = langOf((await searchParams).lang);
  const terms = withLang("/terms-of-use", lang);
  const mail = <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>;

  const sections: Section[] = [
    {
      id: "collect",
      title: "What we collect",
      body: (
        <>
          <p>
            <b>Your account.</b> Your email address, your name and your preferred language. Optional details you choose to add, such as a phone
            number or date of birth.
          </p>
          <p>
            <b>Logging in.</b> The one-time login codes we email you (stored only in a scrambled, hashed form, and valid for a few minutes), and
            the IP address and browser of each login session, for security.
          </p>
          <p>
            <b>Your bookings.</b> The puja or offering, the date and package, the names of the devotees, gotra, your sankalp (wish) and any notes,
            your WhatsApp number, the delivery address (name, phone number, address, landmark, city, state and PIN code), the amounts and any
            coupon used.
          </p>
          <p>
            <b>Payments.</b> The status of each payment and the reference numbers from our payment partner, Razorpay. You enter your card, UPI
            or bank details on Razorpay; we do not receive or store them.
          </p>
          <p>
            <b>When you contact us.</b> What you write or tell us by email, WhatsApp or phone.
          </p>
          <p>
            <b>Technical data.</b> Our servers keep short-lived logs (such as IP address, browser, page and time) to keep the Platform secure and
            working.
          </p>
        </>
      ),
    },
    {
      id: "use",
      title: "Why we use it",
      body: (
        <ul>
          <li>To perform your puja or offering: the pandit takes the sankalp with the names and gotra you give.</li>
          <li>To send you the photos and video of your puja, and booking confirmations and updates, by WhatsApp or email.</li>
          <li>To deliver your prasad.</li>
          <li>To log you in and keep your account secure.</li>
          <li>To take payments, give refunds and keep the accounting and tax records the law requires.</li>
          <li>To answer your questions and complaints.</li>
          <li>To prevent fraud and misuse, and to improve the Platform.</li>
        </ul>
      ),
    },
    {
      id: "consent",
      title: "Your consent",
      body: (
        <p>
          We use your data with your consent, which you give when you log in and make a booking, and for the purposes listed above. You can
          withdraw your consent at any time by writing to {mail}. After that we will not be able to perform bookings that still need the data,
          and we keep only what the law requires us to keep. We do not send you promotional messages unless you have agreed to receive them, and
          you can stop them at any time.
        </p>
      ),
    },
    {
      id: "share",
      title: "Who we share it with",
      body: (
        <>
          <p>We share only what each of them needs:</p>
          <ul>
            <li>
              <b>Temples and pandits</b> performing your puja or offering: devotee names, gotra and sankalp.
            </li>
            <li>
              <b>Delivery partners</b> sending your prasad: name, phone number and address.
            </li>
            <li>
              <b>Razorpay</b>, our payment partner: the payment and the details you enter on its page.
            </li>
            <li>
              <b>Service providers</b> who run the Platform for us, such as website hosting, the database, email delivery and WhatsApp. They may
              use the data only to provide their service to us.
            </li>
            <li>
              <b>Authorities</b>, when the law requires it, or to protect the rights and safety of our users and of {COMPANY.name}.
            </li>
          </ul>
          <p>
            We never sell your personal data. Some of our service providers may process data on servers outside India, with appropriate
            safeguards.
          </p>
        </>
      ),
    },
    {
      id: "cookies",
      title: "Cookies and browser storage",
      body: (
        <>
          <ul>
            <li>
              <b>dd_session</b>: an essential cookie that keeps you logged in, for up to 30 days or until you log out. It cannot be read by the
              page&apos;s scripts.
            </li>
            <li>
              <b>Browser storage</b>: your login and the details you typed at checkout (such as your WhatsApp number), kept on your device so you
              do not have to enter them again. Logging out clears your login.
            </li>
          </ul>
          <p>
            We do not use advertising cookies. If we add analytics in future, we will update this policy first. You can delete cookies and
            site data in your browser at any time; you will then need to log in again.
          </p>
        </>
      ),
    },
    {
      id: "keep",
      title: "How long we keep it",
      body: (
        <ul>
          <li>Login codes: until they expire, within minutes. Login sessions: up to 30 days.</li>
          <li>Your account: for as long as you use it, or until you ask us to delete it.</li>
          <li>Bookings and payments: as long as tax and accounting laws require (usually up to 8 years).</li>
          <li>Server logs: for a short time, unless needed to investigate a security problem.</li>
        </ul>
      ),
    },
    {
      id: "security",
      title: "Keeping it safe",
      body: (
        <p>
          The Platform uses encrypted connections (HTTPS). Login codes and session keys are stored only in hashed form, and access to personal
          data is limited to the people who need it to serve you. No system is completely secure, but we take reasonable care to protect your
          data and will inform you and the authorities of a breach as the law requires.
        </p>
      ),
    },
    {
      id: "rights",
      title: "Your rights",
      body: (
        <>
          <p>Under the Digital Personal Data Protection Act, 2023, you can ask us to:</p>
          <ul>
            <li>tell you what personal data we hold about you and how we use it;</li>
            <li>correct, complete or update it;</li>
            <li>delete it, except what the law requires us to keep;</li>
            <li>withdraw your consent;</li>
            <li>let a person you nominate exercise these rights if you die or are unable to.</li>
          </ul>
          <p>
            Write to {mail} from the email address of your account. We may ask you to confirm who you are. If you are not satisfied with our
            reply, you can complain to our Grievance Officer (below) and then to the Data Protection Board of India.
          </p>
        </>
      ),
    },
    {
      id: "children",
      title: "Children",
      body: (
        <p>
          Bookings must be made by an adult. A parent or guardian may include a child&apos;s name in a puja; by doing so they consent to our using it
          for that puja.
        </p>
      ),
    },
    {
      id: "changes",
      title: "Changes to this policy",
      body: (
        <p>
          We will update this policy when the way we handle personal data changes. The date at the top shows when it last changed. For
          important changes we will also tell you by email.
        </p>
      ),
    },
    {
      id: "grievance",
      title: "Grievance Officer",
      body: (
        <p>
          For any question or complaint about your personal data, write to the {COMPANY.grievance.title} at{" "}
          <a href={`mailto:${COMPANY.grievance.email}`}>{COMPANY.grievance.email}</a> or call{" "}
          <a href={`tel:${COMPANY.tel}`}>{COMPANY.grievance.phone}</a>. See also the <a href={`${terms}#grievance`}>Terms of Use</a>.
        </p>
      ),
    },
  ];

  return (
    <LegalDoc
      lang={lang}
      title="Privacy & Cookie Policy"
      intro={
        <p>
          This policy explains what personal data {COMPANY.name} (&quot;we&quot;, &quot;us&quot;), {COMPANY.address.join(", ")}, collects when
          you use divydarshan.in and our WhatsApp services, why we collect it, who we share it with and the choices you have. For the
          purposes of the Digital Personal Data Protection Act, 2023, {COMPANY.name} is the Data Fiduciary.
        </p>
      }
      sections={sections}
    />
  );
}
