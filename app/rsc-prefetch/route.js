// The original bundle prefetches every visible link as an RSC payload (header "RSC: 1").
// This copy has only the HTML of each page, so those requests can never get RSC data.
// next.config.mjs sends them here: an empty answer makes the router load the page
// normally on click, instead of downloading the full HTML of every link in the background.
export const dynamic = "force-static";

export function GET() {
  return new Response(null, { status: 204 });
}
