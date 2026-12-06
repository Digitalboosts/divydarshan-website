// Divy Darshan database schema (PostgreSQL / Neon), defined with Drizzle ORM.
// Money is stored in paise (integer). Content tables carry a `translations` JSON
// object of per-language overrides, e.g. { "hi": { "title": "...", "description": "..." } }.
// Change this file, then run `npm run db:generate` to create a migration.

import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export type Translations = Record<string, Record<string, unknown>>;
export type Faq = { q: string; a: string };
export type Devotee = { name: string; gotra?: string };
export type AddressSnapshot = {
  name: string;
  phone: string;
  line1: string;
  line2?: string | null;
  landmark?: string | null;
  city: string;
  state: string;
  pincode: string;
};

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());
const translations = () => jsonb("translations").$type<Translations>().notNull().default({});
const slug = () => text("slug").notNull().unique();
const active = () => boolean("is_active").notNull().default(true);
const sortOrder = () => integer("sort_order").notNull().default(0);

// ---------------------------------------------------------------- enums

export const userRole = pgEnum("user_role", ["user", "admin"]);
export const publishStatus = pgEnum("publish_status", ["draft", "published"]);
export const pujaEventStatus = pgEnum("puja_event_status", ["scheduled", "completed", "cancelled"]);
export const offeringKind = pgEnum("offering_kind", ["chadhava", "prasad", "daan", "bhet"]);
export const discountType = pgEnum("discount_type", ["percent", "flat"]);
export const couponScope = pgEnum("coupon_scope", ["all", "puja", "offering", "product"]);
export const orderStatus = pgEnum("order_status", [
  "pending_payment",
  "paid",
  "processing",
  "completed",
  "cancelled",
  "refunded",
  "failed",
]);
export const orderItemType = pgEnum("order_item_type", ["puja", "offering", "product"]);
export const fulfilmentStatus = pgEnum("fulfilment_status", [
  "pending",
  "scheduled",
  "performed",
  "video_shared",
  "shipped",
  "delivered",
  "cancelled",
]);
export const paymentStatus = pgEnum("payment_status", ["created", "captured", "failed", "refunded"]);
export const gyanType = pgEnum("gyan_type", ["aarti", "chalisa", "stotra", "mantra", "dharmik_gyan", "katha"]);
export const zodiacSign = pgEnum("zodiac_sign", [
  "aries",
  "taurus",
  "gemini",
  "cancer",
  "leo",
  "virgo",
  "libra",
  "scorpio",
  "sagittarius",
  "capricorn",
  "aquarius",
  "pisces",
]);
export const rashifalPeriod = pgEnum("rashifal_period", ["daily", "weekly", "monthly", "yearly"]);
export const ticketStatus = pgEnum("ticket_status", ["open", "in_progress", "resolved", "closed"]);
export const wishlistItemType = pgEnum("wishlist_item_type", ["puja", "offering", "product"]);

// ---------------------------------------------------------------- users & auth

export const users = pgTable("users", {
  id: id(),
  phone: text("phone").notNull().unique(), // E.164, e.g. +919876543210
  name: text("name"),
  email: text("email"),
  role: userRole("role").notNull().default("user"),
  language: text("language").notNull().default("en"),
  gotra: text("gotra"),
  dateOfBirth: date("date_of_birth"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const sessions = pgTable(
  "sessions",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    userAgent: text("user_agent"),
    ip: text("ip"),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const otpCodes = pgTable(
  "otp_codes",
  {
    id: id(),
    phone: text("phone").notNull(),
    codeHash: text("code_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    attempts: smallint("attempts").notNull().default(0),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    ip: text("ip"),
    createdAt: createdAt(),
  },
  (t) => [index("otp_phone_created_idx").on(t.phone, t.createdAt), index("otp_ip_created_idx").on(t.ip, t.createdAt)],
);

export const addresses = pgTable(
  "addresses",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    phone: text("phone").notNull(),
    line1: text("line1").notNull(),
    line2: text("line2"),
    landmark: text("landmark"),
    city: text("city").notNull(),
    state: text("state").notNull(),
    pincode: text("pincode").notNull(),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("addresses_user_idx").on(t.userId)],
);

// ---------------------------------------------------------------- catalogue: deities, temples, pujas

export const deities = pgTable("deities", {
  id: id(),
  slug: slug(),
  name: text("name").notNull(),
  description: text("description"),
  image: text("image"),
  sortOrder: sortOrder(),
  translations: translations(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const temples = pgTable("temples", {
  id: id(),
  slug: slug(),
  name: text("name").notNull(),
  city: text("city").notNull(),
  state: text("state").notNull(),
  description: text("description"),
  history: text("history"),
  image: text("image"),
  gallery: jsonb("gallery").$type<string[]>().notNull().default([]),
  latitude: doublePrecision("latitude"),
  longitude: doublePrecision("longitude"),
  isActive: active(),
  translations: translations(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Benefit / purpose categories used as puja filters (e.g. "Money & Debt", "Career"). */
export const pujaCategories = pgTable("puja_categories", {
  id: id(),
  slug: slug(),
  name: text("name").notNull(),
  description: text("description"),
  image: text("image"),
  sortOrder: sortOrder(),
  translations: translations(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const pujas = pgTable(
  "pujas",
  {
    id: id(),
    slug: slug(),
    title: text("title").notNull(),
    subtitle: text("subtitle"),
    description: text("description"),
    benefits: jsonb("benefits").$type<string[]>().notNull().default([]),
    process: jsonb("process").$type<string[]>().notNull().default([]),
    faqs: jsonb("faqs").$type<Faq[]>().notNull().default([]),
    images: jsonb("images").$type<string[]>().notNull().default([]),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    deityId: uuid("deity_id").references(() => deities.id, { onDelete: "set null" }),
    templeId: uuid("temple_id").references(() => temples.id, { onDelete: "set null" }),
    categoryId: uuid("category_id").references(() => pujaCategories.id, { onDelete: "set null" }),
    isFeatured: boolean("is_featured").notNull().default(false),
    isActive: active(),
    translations: translations(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("pujas_deity_idx").on(t.deityId),
    index("pujas_temple_idx").on(t.templeId),
    index("pujas_category_idx").on(t.categoryId),
  ],
);

/** What a devotee pays for: e.g. Individual (1 name), Couple (2), Family (4–6). */
export const pujaPackages = pgTable(
  "puja_packages",
  {
    id: id(),
    pujaId: uuid("puja_id")
      .notNull()
      .references(() => pujas.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    price: integer("price").notNull(), // paise
    mrp: integer("mrp"), // paise, shown struck through
    maxDevotees: smallint("max_devotees").notNull().default(1),
    includesPrasad: boolean("includes_prasad").notNull().default(false),
    sortOrder: sortOrder(),
    isActive: active(),
    translations: translations(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("puja_packages_puja_idx").on(t.pujaId)],
);

/** One scheduled performance of a puja, which devotees book into. */
export const pujaEvents = pgTable(
  "puja_events",
  {
    id: id(),
    pujaId: uuid("puja_id")
      .notNull()
      .references(() => pujas.id, { onDelete: "cascade" }),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    bookingClosesAt: timestamp("booking_closes_at", { withTimezone: true }).notNull(),
    occasion: text("occasion"), // e.g. "Rahu Transit in Capricorn"
    capacity: integer("capacity"), // null = unlimited
    bookedCount: integer("booked_count").notNull().default(0),
    status: pujaEventStatus("status").notNull().default("scheduled"),
    videoUrl: text("video_url"),
    note: text("note"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("puja_events_puja_starts_idx").on(t.pujaId, t.startsAt)],
);

/** Chadhava / prasad / daan / bhet items. Standalone (Bhet page) or as puja add-ons (pujaId set). */
export const offerings = pgTable(
  "offerings",
  {
    id: id(),
    slug: slug(),
    name: text("name").notNull(),
    description: text("description"),
    image: text("image"),
    kind: offeringKind("kind").notNull().default("chadhava"),
    price: integer("price").notNull(),
    mrp: integer("mrp"),
    requiresShipping: boolean("requires_shipping").notNull().default(false),
    templeId: uuid("temple_id").references(() => temples.id, { onDelete: "set null" }),
    pujaId: uuid("puja_id").references(() => pujas.id, { onDelete: "cascade" }),
    sortOrder: sortOrder(),
    isActive: active(),
    translations: translations(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("offerings_temple_idx").on(t.templeId), index("offerings_puja_idx").on(t.pujaId)],
);

// ---------------------------------------------------------------- store

export const productCategories = pgTable("product_categories", {
  id: id(),
  slug: slug(),
  name: text("name").notNull(),
  image: text("image"),
  sortOrder: sortOrder(),
  translations: translations(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const products = pgTable(
  "products",
  {
    id: id(),
    slug: slug(),
    name: text("name").notNull(),
    description: text("description"),
    images: jsonb("images").$type<string[]>().notNull().default([]),
    price: integer("price").notNull(),
    mrp: integer("mrp"),
    stock: integer("stock").notNull().default(0),
    categoryId: uuid("category_id").references(() => productCategories.id, { onDelete: "set null" }),
    attributes: jsonb("attributes").$type<Record<string, string>>().notNull().default({}),
    isFeatured: boolean("is_featured").notNull().default(false),
    isActive: active(),
    translations: translations(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("products_category_idx").on(t.categoryId)],
);

// ---------------------------------------------------------------- orders & payments

export const coupons = pgTable("coupons", {
  id: id(),
  code: text("code").notNull().unique(), // stored upper-case
  description: text("description"),
  discountType: discountType("discount_type").notNull(),
  discountValue: integer("discount_value").notNull(), // percent (1–100) or paise
  maxDiscount: integer("max_discount"), // paise cap for percent coupons
  minOrderAmount: integer("min_order_amount").notNull().default(0),
  appliesTo: couponScope("applies_to").notNull().default("all"),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  usageLimit: integer("usage_limit"),
  usedCount: integer("used_count").notNull().default(0),
  perUserLimit: integer("per_user_limit"),
  isActive: active(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const orders = pgTable(
  "orders",
  {
    id: id(),
    orderNumber: text("order_number").notNull().unique(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    status: orderStatus("status").notNull().default("pending_payment"),
    subtotal: integer("subtotal").notNull(),
    discount: integer("discount").notNull().default(0),
    shippingFee: integer("shipping_fee").notNull().default(0),
    total: integer("total").notNull(),
    currency: text("currency").notNull().default("INR"),
    couponId: uuid("coupon_id").references(() => coupons.id, { onDelete: "set null" }),
    couponCode: text("coupon_code"),
    shippingAddress: jsonb("shipping_address").$type<AddressSnapshot>(),
    contactPhone: text("contact_phone").notNull(),
    notes: text("notes"),
    paymentProvider: text("payment_provider"),
    providerOrderId: text("provider_order_id"),
    needsAttention: text("needs_attention"), // set when something must be checked by staff
    paidAt: timestamp("paid_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("orders_user_idx").on(t.userId, t.createdAt),
    index("orders_status_idx").on(t.status, t.createdAt),
    uniqueIndex("orders_provider_order_idx").on(t.providerOrderId),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: id(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    itemType: orderItemType("item_type").notNull(),
    // puja -> puja_packages.id, offering -> offerings.id, product -> products.id
    refId: uuid("ref_id").notNull(),
    pujaId: uuid("puja_id").references(() => pujas.id, { onDelete: "set null" }),
    pujaEventId: uuid("puja_event_id").references(() => pujaEvents.id, { onDelete: "set null" }),
    parentItemId: uuid("parent_item_id"), // add-on offering belonging to a puja line
    title: text("title").notNull(),
    quantity: integer("quantity").notNull().default(1),
    unitPrice: integer("unit_price").notNull(),
    total: integer("total").notNull(),
    devotees: jsonb("devotees").$type<Devotee[]>().notNull().default([]),
    sankalp: text("sankalp"), // the devotee's wish / intention
    requiresShipping: boolean("requires_shipping").notNull().default(false),
    fulfilmentStatus: fulfilmentStatus("fulfilment_status").notNull().default("pending"),
    videoUrl: text("video_url"),
    trackingNumber: text("tracking_number"),
    trackingUrl: text("tracking_url"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("order_items_order_idx").on(t.orderId), index("order_items_event_idx").on(t.pujaEventId)],
);

export const payments = pgTable(
  "payments",
  {
    id: id(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    providerOrderId: text("provider_order_id"),
    providerPaymentId: text("provider_payment_id"),
    amount: integer("amount").notNull(),
    status: paymentStatus("status").notNull(),
    refundId: text("refund_id"),
    raw: jsonb("raw"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("payments_order_idx").on(t.orderId),
    uniqueIndex("payments_provider_payment_idx").on(t.provider, t.providerPaymentId),
  ],
);

// ---------------------------------------------------------------- engagement

export const reviews = pgTable(
  "reviews",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    pujaId: uuid("puja_id").references(() => pujas.id, { onDelete: "cascade" }),
    productId: uuid("product_id").references(() => products.id, { onDelete: "cascade" }),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    displayName: text("display_name").notNull(),
    city: text("city"),
    rating: smallint("rating").notNull(),
    text: text("text"),
    isApproved: boolean("is_approved").notNull().default(false),
    isFeatured: boolean("is_featured").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("reviews_puja_idx").on(t.pujaId), index("reviews_product_idx").on(t.productId)],
);

export const wishlist = pgTable(
  "wishlist",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    itemType: wishlistItemType("item_type").notNull(),
    refId: uuid("ref_id").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("wishlist_user_item_idx").on(t.userId, t.itemType, t.refId)],
);

export const supportTickets = pgTable(
  "support_tickets",
  {
    id: id(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    phone: text("phone"),
    email: text("email"),
    subject: text("subject").notNull(),
    message: text("message").notNull(),
    status: ticketStatus("status").notNull().default("open"),
    adminNote: text("admin_note"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("support_tickets_status_idx").on(t.status, t.createdAt)],
);

// ---------------------------------------------------------------- content

export const blogCategories = pgTable("blog_categories", {
  id: id(),
  slug: slug(),
  name: text("name").notNull(),
  sortOrder: sortOrder(),
  translations: translations(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const blogs = pgTable(
  "blogs",
  {
    id: id(),
    slug: slug(),
    title: text("title").notNull(),
    excerpt: text("excerpt"),
    content: text("content").notNull(), // Markdown
    coverImage: text("cover_image"),
    categoryId: uuid("category_id").references(() => blogCategories.id, { onDelete: "set null" }),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    authorName: text("author_name"),
    readMinutes: smallint("read_minutes"),
    status: publishStatus("status").notNull().default("draft"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    translations: translations(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("blogs_status_published_idx").on(t.status, t.publishedAt)],
);

/** Aarti, chalisa, stotra, mantra and other devotional texts. */
export const gyanArticles = pgTable(
  "gyan_articles",
  {
    id: id(),
    slug: slug(),
    type: gyanType("type").notNull(),
    title: text("title").notNull(),
    deityId: uuid("deity_id").references(() => deities.id, { onDelete: "set null" }),
    content: text("content").notNull(), // Markdown: the text itself
    meaning: text("meaning"),
    benefits: text("benefits"),
    image: text("image"),
    status: publishStatus("status").notNull().default("draft"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    translations: translations(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("gyan_type_idx").on(t.type, t.status)],
);

export const festivals = pgTable(
  "festivals",
  {
    id: id(),
    slug: slug(),
    name: text("name").notNull(),
    date: date("date").notNull(),
    endDate: date("end_date"),
    description: text("description"),
    rituals: jsonb("rituals").$type<string[]>().notNull().default([]),
    image: text("image"),
    deityId: uuid("deity_id").references(() => deities.id, { onDelete: "set null" }),
    isActive: active(),
    translations: translations(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("festivals_date_idx").on(t.date)],
);

export const rashifal = pgTable(
  "rashifal",
  {
    id: id(),
    sign: zodiacSign("sign").notNull(),
    period: rashifalPeriod("period").notNull(),
    periodStart: date("period_start").notNull(),
    summary: text("summary").notNull(),
    love: text("love"),
    career: text("career"),
    health: text("health"),
    finance: text("finance"),
    luckyNumber: text("lucky_number"),
    luckyColor: text("lucky_color"),
    translations: translations(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("rashifal_sign_period_start_idx").on(t.sign, t.period, t.periodStart)],
);

/** Cities offered for Panchang (sunrise etc. depend on location). */
export const cities = pgTable("cities", {
  id: id(),
  slug: slug(),
  name: text("name").notNull(),
  state: text("state"),
  latitude: doublePrecision("latitude").notNull(),
  longitude: doublePrecision("longitude").notNull(),
  timezone: text("timezone").notNull().default("Asia/Kolkata"),
  sortOrder: sortOrder(),
  translations: translations(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});
