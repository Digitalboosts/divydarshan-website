// Sample data for development: a few deities, temples, pujas (with packages, dates
// and add-ons), Bhet offerings, store products, a coupon, content and cities.
// Everything here is placeholder content to replace with your own — especially
// festival dates and rashifal text. Usage: npm run db:seed   (skips if already seeded)

import { loadEnvConfig } from "@next/env";
import { getDb, schema } from "./client";

const s = schema;
const rupees = (r: number) => r * 100;
const days = (n: number) => new Date(Date.now() + n * 86400000);
const ymd = (d: Date) => d.toISOString().slice(0, 10);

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

    const [productCategory] = await tx
      .insert(s.productCategories)
      .values([{ slug: "rudraksha", name: "Rudraksha" }, { slug: "puja-essentials", name: "Puja Essentials" }])
      .returning();
    await tx.insert(s.products).values([
      { slug: "panchmukhi-rudraksha-mala", name: "Panchmukhi Rudraksha Mala", price: rupees(799), mrp: rupees(1199), stock: 50, categoryId: productCategory!.id, isFeatured: true },
      { slug: "brass-diya-set", name: "Brass Diya Set", price: rupees(449), stock: 30, isFeatured: true },
    ]);

    await tx.insert(s.coupons).values({
      code: "WELCOME10",
      description: "10% off your first booking (max ₹200)",
      discountType: "percent",
      discountValue: 10,
      maxDiscount: rupees(200),
      perUserLimit: 1,
    });

    const [blogCategory] = await tx.insert(s.blogCategories).values({ slug: "festivals", name: "Festivals" }).returning();
    await tx.insert(s.blogs).values({
      slug: "how-online-puja-works",
      title: "How an online puja works",
      excerpt: "From sankalp to the puja video: what happens after you book.",
      content: "## Booking\n\nChoose a puja, a date and a package, and enter the names and gotra for the sankalp.\n\n## On the day\n\nThe priests perform the puja in your name and the video is shared with you.",
      categoryId: blogCategory!.id,
      tags: ["guide"],
      authorName: "Divy Darshan",
      readMinutes: 3,
      status: "published",
      publishedAt: new Date(),
    });

    await tx.insert(s.gyanArticles).values({
      slug: "ganesh-aarti",
      type: "aarti",
      title: "Ganesh Aarti — Jai Ganesh Deva",
      deityId: deity("ganesh"),
      content: "Jai Ganesh, Jai Ganesh, Jai Ganesh Deva,\nMata Jaki Parvati, Pita Mahadeva.",
      status: "published",
      publishedAt: new Date(),
    });

    // Placeholder dates: replace with the real festival calendar.
    await tx.insert(s.festivals).values([
      { slug: "sample-festival-1", name: "Sample Festival", date: ymd(days(5)), description: "Placeholder — add real festivals in admin." },
      { slug: "sample-ekadashi", name: "Sample Ekadashi", date: ymd(days(12)), description: "Placeholder — add real festivals in admin." },
    ]);

    const signs = ["aries", "taurus", "gemini", "cancer", "leo", "virgo", "libra", "scorpio", "sagittarius", "capricorn", "aquarius", "pisces"] as const;
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
    await tx.insert(s.rashifal).values(
      signs.map((sign) => ({
        sign,
        period: "daily" as const,
        periodStart: today,
        summary: `Sample daily rashifal for ${sign}. Replace with your astrologer's text.`,
        luckyNumber: "7",
        luckyColor: "Yellow",
      })),
    );

    await tx.insert(s.cities).values([
      { slug: "new-delhi", name: "New Delhi", state: "Delhi", latitude: 28.6139, longitude: 77.209, sortOrder: 1 },
      { slug: "mumbai", name: "Mumbai", state: "Maharashtra", latitude: 19.076, longitude: 72.8777, sortOrder: 2 },
      { slug: "kolkata", name: "Kolkata", state: "West Bengal", latitude: 22.5726, longitude: 88.3639, sortOrder: 3 },
      { slug: "chennai", name: "Chennai", state: "Tamil Nadu", latitude: 13.0827, longitude: 80.2707, sortOrder: 4 },
      { slug: "bengaluru", name: "Bengaluru", state: "Karnataka", latitude: 12.9716, longitude: 77.5946, sortOrder: 5 },
      { slug: "hyderabad", name: "Hyderabad", state: "Telangana", latitude: 17.385, longitude: 78.4867, sortOrder: 6 },
      { slug: "ahmedabad", name: "Ahmedabad", state: "Gujarat", latitude: 23.0225, longitude: 72.5714, sortOrder: 7 },
      { slug: "pune", name: "Pune", state: "Maharashtra", latitude: 18.5204, longitude: 73.8567, sortOrder: 8 },
      { slug: "jaipur", name: "Jaipur", state: "Rajasthan", latitude: 26.9124, longitude: 75.7873, sortOrder: 9 },
      { slug: "lucknow", name: "Lucknow", state: "Uttar Pradesh", latitude: 26.8467, longitude: 80.9462, sortOrder: 10 },
      { slug: "varanasi", name: "Varanasi", state: "Uttar Pradesh", latitude: 25.3176, longitude: 82.9739, sortOrder: 11 },
      { slug: "ujjain", name: "Ujjain", state: "Madhya Pradesh", latitude: 23.1765, longitude: 75.7885, sortOrder: 12 },
      { slug: "patna", name: "Patna", state: "Bihar", latitude: 25.5941, longitude: 85.1376, sortOrder: 13 },
      { slug: "bhopal", name: "Bhopal", state: "Madhya Pradesh", latitude: 23.2599, longitude: 77.4126, sortOrder: 14 },
    ]);
  });

  console.log("Seed complete.");
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
