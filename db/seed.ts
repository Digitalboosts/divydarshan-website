// Sample data for development: a few deities, temples, pujas (with packages, dates
// and add-ons), Bhet offerings and a coupon. Everything here is placeholder content
// to replace with your own. Usage: npm run db:seed   (skips if already seeded)

import { loadEnvConfig } from "@next/env";
import { getDb, schema } from "./client";

const s = schema;
const rupees = (r: number) => r * 100;
const days = (n: number) => new Date(Date.now() + n * 86400000);

async function main() {
  loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");
  const db = await getDb();
  const [already] = await db.select({ id: s.pujas.id }).from(s.pujas).limit(1);
  if (already) {
    console.log("Database already has pujas; seed skipped.");
    process.exit(0);
  }

  await db.transaction(async (tx) => {
    const deities = await tx
      .insert(s.deities)
      .values([
        { slug: "ganesh", name: "Ganesh", sortOrder: 1, translations: { hi: { name: "गणेश" } } },
        { slug: "shiv", name: "Shiv", sortOrder: 2, translations: { hi: { name: "शिव" } } },
        { slug: "hanuman", name: "Hanuman", sortOrder: 3, translations: { hi: { name: "हनुमान" } } },
        { slug: "lakshmi", name: "Lakshmi", sortOrder: 4, translations: { hi: { name: "लक्ष्मी" } } },
        { slug: "durga", name: "Durga", sortOrder: 5, translations: { hi: { name: "दुर्गा" } } },
        { slug: "navgraha", name: "Navgraha", sortOrder: 6, translations: { hi: { name: "नवग्रह" } } },
      ])
      .returning();
    const deity = (slug: string) => deities.find((d) => d.slug === slug)!.id;

    const categories = await tx
      .insert(s.pujaCategories)
      .values([
        { slug: "health", name: "Health", sortOrder: 1, translations: { hi: { name: "स्वास्थ्य" } } },
        { slug: "money-and-debt", name: "Money & Debt", sortOrder: 2, translations: { hi: { name: "धन और ऋण" } } },
        { slug: "career-and-business", name: "Career & Business", sortOrder: 3 },
        { slug: "marriage-and-family", name: "Marriage & Family", sortOrder: 4 },
        { slug: "graha-dosh", name: "Graha Dosh", sortOrder: 5 },
      ])
      .returning();
    const category = (slug: string) => categories.find((c) => c.slug === slug)!.id;

    const temples = await tx
      .insert(s.temples)
      .values([
        { slug: "sample-ganesh-mandir-pune", name: "Sample Ganesh Mandir", city: "Pune", state: "Maharashtra", latitude: 18.5204, longitude: 73.8567, description: "Placeholder temple — replace with a partner temple." },
        { slug: "sample-shiv-mandir-varanasi", name: "Sample Shiv Mandir", city: "Varanasi", state: "Uttar Pradesh", latitude: 25.3176, longitude: 82.9739, description: "Placeholder temple — replace with a partner temple." },
        { slug: "sample-navgraha-mandir-ujjain", name: "Sample Navgraha Mandir", city: "Ujjain", state: "Madhya Pradesh", latitude: 23.1765, longitude: 75.7885, description: "Placeholder temple — replace with a partner temple." },
      ])
      .returning();
    const temple = (slug: string) => temples.find((t) => t.slug === slug)!.id;

    const pujas = await tx
      .insert(s.pujas)
      .values([
        {
          slug: "ganesh-sankat-nashan-puja",
          title: "Ganesh Sankat Nashan Puja",
          subtitle: "For removing obstacles in work and home",
          description: "A Ganesh puja with archana and havan, performed in your name by the temple priests.",
          benefits: ["Removes obstacles", "Brings clarity in decisions", "Blessings for new beginnings"],
          process: ["Sankalp with your name and gotra", "Ganesh archana", "Havan", "Video of the puja shared with you"],
          faqs: [{ q: "Do I need to attend?", a: "No. The puja is performed in your name and you receive the video." }],
          tags: ["ganesh", "obstacles"],
          deityId: deity("ganesh"),
          templeId: temple("sample-ganesh-mandir-pune"),
          categoryId: category("career-and-business"),
          isFeatured: true,
          translations: { hi: { title: "गणेश संकट नाशन पूजा", subtitle: "काम और घर की बाधाएँ दूर करने के लिए" } },
        },
        {
          slug: "rudrabhishek-for-health",
          title: "Rudrabhishek for Health",
          subtitle: "Abhishek of Shivling with milk, honey and Ganga jal",
          description: "Rudrabhishek with Rudri path for good health and peace of mind.",
          benefits: ["Good health", "Peace of mind"],
          process: ["Sankalp", "Rudri path", "Abhishek", "Aarti"],
          tags: ["shiv", "health"],
          deityId: deity("shiv"),
          templeId: temple("sample-shiv-mandir-varanasi"),
          categoryId: category("health"),
          isFeatured: true,
        },
        {
          slug: "navgraha-shanti-puja",
          title: "Navgraha Shanti Puja",
          subtitle: "Peace of the nine planets",
          description: "Navgraha mantra jaap and havan to reduce the effects of graha dosh.",
          benefits: ["Reduces graha dosh", "Stability in life"],
          process: ["Sankalp", "Navgraha mantra jaap", "Havan"],
          tags: ["navgraha"],
          deityId: deity("navgraha"),
          templeId: temple("sample-navgraha-mandir-ujjain"),
          categoryId: category("graha-dosh"),
        },
      ])
      .returning();

    for (const [i, puja] of pujas.entries()) {
      await tx.insert(s.pujaPackages).values([
        { pujaId: puja.id, name: "Individual", description: "1 name in the sankalp", price: rupees(851 + i * 100), mrp: rupees(1100 + i * 100), maxDevotees: 1, sortOrder: 1 },
        { pujaId: puja.id, name: "Couple", description: "2 names in the sankalp", price: rupees(1251 + i * 100), maxDevotees: 2, sortOrder: 2 },
        { pujaId: puja.id, name: "Family", description: "Up to 6 names, with prasad delivered home", price: rupees(2101 + i * 100), maxDevotees: 6, includesPrasad: true, sortOrder: 3 },
      ]);
      await tx.insert(s.pujaEvents).values([
        { pujaId: puja.id, startsAt: days(3 + i), bookingClosesAt: days(2 + i), occasion: "Sample occasion", capacity: 500 },
        { pujaId: puja.id, startsAt: days(10 + i), bookingClosesAt: days(9 + i), capacity: 500 },
      ]);
      await tx.insert(s.offerings).values([
        { slug: `${puja.slug}-deep-daan`, name: "Deep Daan", kind: "chadhava", price: rupees(51), pujaId: puja.id, sortOrder: 1 },
        { slug: `${puja.slug}-vastra-arpan`, name: "Vastra Arpan", kind: "chadhava", price: rupees(151), pujaId: puja.id, sortOrder: 2 },
      ]);
    }

    await tx.insert(s.offerings).values([
      { slug: "gau-seva", name: "Gau Seva", kind: "daan", price: rupees(101), description: "Feed cows at the temple goshala.", templeId: temple("sample-shiv-mandir-varanasi") },
      { slug: "anna-daan", name: "Anna Daan", kind: "daan", price: rupees(251), description: "Meals for devotees and the needy." },
      { slug: "prasad-box", name: "Prasad Box", kind: "prasad", price: rupees(301), requiresShipping: true, description: "Temple prasad delivered to your home." },
    ]);

    await tx.insert(s.coupons).values({
      code: "WELCOME10",
      description: "10% off your first booking (max ₹200)",
      discountType: "percent",
      discountValue: 10,
      maxDiscount: rupees(200),
      perUserLimit: 1,
    });
  });

  console.log("Seed complete.");
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
