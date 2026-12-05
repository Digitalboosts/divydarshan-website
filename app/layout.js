// Only used by Next.js's built-in 404 page. Real pages come from app/[[...slug]]/route.js.
export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
