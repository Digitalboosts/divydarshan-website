// Divy Darshan's own pages (puja checkout, bookings, addresses, login). Everything else on
// the site is a saved page served by app/[[...slug]]/route.js.
import type { Metadata } from "next";
import "./account.css";

// The same icons as the other pages (see ICON_TAGS in app/[[...slug]]/route.js).
export const metadata: Metadata = {
  icons: {
    icon: [
      { url: "/favicon.ico?v=dd1", sizes: "48x48" },
      { url: "/icon-192.png?v=dd1", type: "image/png", sizes: "192x192" },
    ],
    apple: "/apple-touch-icon.png?v=dd1",
  },
};

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return children;
}
