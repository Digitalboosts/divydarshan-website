import { legacyJson, legacyRoute } from "@/lib/legacy";

/**
 * POST /api/registration/register/bhet/v2 — the bhet pages' "Next" (when logged in) registers
 * the chosen offerings before going to /puja/registration/<offering>?pujaType=bhet. The
 * booking is made on Divy Darshan's checkout page (POST /api/v1/orders), which reads the
 * chosen offerings from the page's saved cart, so nothing is stored here.
 */
export const POST = legacyRoute(async () =>
  legacyJson({
    Registrations: [],
    User_Config: { UserFamilies: [], UserMetric: {} },
    selectedPaymentGateway: null,
    isPrasadAvailableInBhet: false,
  }),
);
