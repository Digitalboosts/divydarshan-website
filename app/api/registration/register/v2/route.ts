import { legacyJson, legacyRoute } from "@/lib/legacy";

/**
 * POST /api/registration/register/v2 — the puja pages' "Book Now" on a weekly (recurring)
 * package, when logged in, registers before going to /puja/registration/<package>. The
 * booking is made on Divy Darshan's checkout page (POST /api/v1/orders), so nothing is
 * stored here; the answer only lets the page go on. Recurring plans are booked once.
 */
export const POST = legacyRoute(async () =>
  legacyJson({
    Registrations: [],
    User_Config: { UserFamilies: [], UserMetric: {} },
    selectedPaymentGateway: null,
    isRecurringDiscountApplicable: false,
    isRecurring: false,
    Dakshina: null,
    isPrasadAvailableInMain: false,
  }),
);
