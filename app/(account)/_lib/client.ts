"use client";

// Browser helpers for the account pages (checkout, bookings, addresses, login): calls to
// /api/v1 (session cookie), money and dates, and keeping the reference pages' header in
// step with who is logged in.

export type Me = {
  id: string;
  phone: string | null;
  name: string | null;
  email: string | null;
  gotra: string | null;
  language: string;
  role?: "user" | "admin";
};

export class ApiFailure extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/** fetch /api/v1/<path> as JSON; errors become ApiFailure with the server's message. */
export async function api<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const res = await fetch(`/api/v1/${path}`, {
    method: init?.method ?? (init?.body === undefined ? "GET" : "POST"),
    headers: init?.body === undefined ? undefined : { "content-type": "application/json" },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    credentials: "same-origin",
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = (data as { error?: { message?: string; details?: { message: string }[] } }).error;
    const message = err?.details?.[0]?.message ?? err?.message ?? "Something went wrong. Please try again.";
    throw new ApiFailure(message, res.status);
  }
  return data as T;
}

/** The logged-in user, or null. */
export async function fetchMe(): Promise<Me | null> {
  try {
    const { user } = await api<{ user: Me }>("me");
    return user;
  } catch (err) {
    if (err instanceof ApiFailure && err.status === 401) return null;
    throw err;
  }
}

export const rupees = (paise: number) =>
  "₹" + (paise / 100).toLocaleString("en-IN", { minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 });

export function day(iso: string, lang: string, withTime = false) {
  return new Date(iso).toLocaleString(lang === "hi" ? "hi-IN" : "en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  });
}

/** A same-site path to go to after login (never another site). */
export function safeNext(value: string | null | undefined, fallback: string) {
  return value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\") ? value : fallback;
}

// ---------------------------------------------------------------- reference header

// The reference pages' header reads the user from localStorage "utsav_data", a zustand
// store encrypted with AES-GCM (key: SHA-256 of a fixed string; value "v2:" + base64 of
// iv + ciphertext). Writing the same shape here makes their header show the user (or
// nobody) after logging in or out on these pages.
const STORE = "utsav_data";
const STORE_KEY = "AIzaSyAxUwyrofmYdruofmjegrBVtJW-swUhCJ8";

async function storeKey() {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(STORE_KEY));
  return crypto.subtle.importKey("raw", hash, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

async function readStore(key: CryptoKey): Promise<{ state: Record<string, unknown>; version: number }> {
  const raw = localStorage.getItem(STORE);
  if (raw?.startsWith("v2:")) {
    try {
      const bytes = Uint8Array.from(atob(raw.slice(3)), (c) => c.charCodeAt(0));
      const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12) }, key, bytes.slice(12));
      const parsed = JSON.parse(new TextDecoder().decode(plain));
      if (parsed && typeof parsed.state === "object") return parsed;
    } catch {}
  }
  return { state: {}, version: 2 };
}

/** The bhet pages' cart (offerings chosen with "Add"): [{ urlExtension, quantity }]. */
export async function readSavedCart(): Promise<{ urlExtension: string; quantity: number }[]> {
  if (typeof window === "undefined" || !window.crypto?.subtle) return [];
  try {
    const store = await readStore(await storeKey());
    const carts = (store.state.RegistrationSlice as { carts?: unknown } | undefined)?.carts;
    return Array.isArray(carts)
      ? carts.filter((c) => c && typeof c.urlExtension === "string").map((c) => ({ urlExtension: c.urlExtension, quantity: Number(c.quantity) || 1 }))
      : [];
  } catch {
    return [];
  }
}

export async function syncHeaderUser(me: Me | null): Promise<void> {
  if (typeof window === "undefined" || !window.crypto?.subtle) return;
  try {
    const key = await storeKey();
    const store = await readStore(key);
    const auth = (store.state.AuthSlice ?? {}) as Record<string, unknown>;
    const current = auth.user as { uid?: string; name?: string } | null | undefined;
    if (!me && !current) return;
    if (me && current?.uid === me.id && current?.name === me.name) return;
    store.state.AuthSlice = {
      ...auth,
      lastPaymentOption: null,
      user: me && {
        name: me.name,
        uid: me.id,
        authType: "1766",
        email: me.email,
        contact: me.phone ?? me.email,
        isLoggedIn: true,
        gotra: me.gotra,
        offeringName: [],
        dp: null,
        alternateContact: null,
        language: me.language,
        address: undefined,
        city: undefined,
        pin: undefined,
        state: undefined,
        country: undefined,
        alias: null,
        userSavedAddID: null,
        preferredUPIApp: null,
      },
    };
    store.version = 2;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cipher = new Uint8Array(
      await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(store))),
    );
    const all = new Uint8Array(12 + cipher.length);
    all.set(iv, 0);
    all.set(cipher, 12);
    let bin = "";
    for (const b of all) bin += String.fromCharCode(b);
    localStorage.setItem(STORE, "v2:" + btoa(bin));
  } catch {}
}

export async function logout(): Promise<void> {
  await api("auth/logout", { method: "POST" }).catch(() => {});
  await syncHeaderUser(null);
}
