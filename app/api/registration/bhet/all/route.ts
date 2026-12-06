import { legacyJson, legacyRoute } from "@/lib/legacy";

/**
 * GET /api/registration/bhet/all?eventID&subEventID&subCategoryID — the puja pages' "Book Now"
 * (when logged in) asks for add-on offerings before going to /puja/registration/<package>.
 * Add-ons are chosen on Divy Darshan's checkout page, so there are none here.
 */
export const GET = legacyRoute(async () => legacyJson([]));
