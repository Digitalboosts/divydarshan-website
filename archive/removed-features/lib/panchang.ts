// Daily Panchang computed from the positions of the Sun and Moon.
//
// Sun: Meeus, "Astronomical Algorithms", ch. 25 (low precision, ~0.01°).
// Moon: Meeus ch. 47 with the main periodic terms (~0.01–0.02°, i.e. a minute or two
// in the end times below). Sidereal positions use the Lahiri ayanamsa.
// Sunrise/sunset: standard sunrise equation (upper limb, refraction 0.833°).
// Times are returned as ISO strings (UTC) plus a local "HH:MM" for display.

const DEG = Math.PI / 180;
const norm360 = (x: number) => ((x % 360) + 360) % 360;
const sinD = (x: number) => Math.sin(x * DEG);
const cosD = (x: number) => Math.cos(x * DEG);

export const TITHIS = [
  "Pratipada", "Dwitiya", "Tritiya", "Chaturthi", "Panchami", "Shashthi", "Saptami", "Ashtami",
  "Navami", "Dashami", "Ekadashi", "Dwadashi", "Trayodashi", "Chaturdashi", "Purnima",
  "Pratipada", "Dwitiya", "Tritiya", "Chaturthi", "Panchami", "Shashthi", "Saptami", "Ashtami",
  "Navami", "Dashami", "Ekadashi", "Dwadashi", "Trayodashi", "Chaturdashi", "Amavasya",
];
export const NAKSHATRAS = [
  "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra", "Punarvasu", "Pushya", "Ashlesha",
  "Magha", "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha",
  "Jyeshtha", "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha",
  "Purva Bhadrapada", "Uttara Bhadrapada", "Revati",
];
export const YOGAS = [
  "Vishkambha", "Priti", "Ayushman", "Saubhagya", "Shobhana", "Atiganda", "Sukarma", "Dhriti", "Shula",
  "Ganda", "Vriddhi", "Dhruva", "Vyaghata", "Harshana", "Vajra", "Siddhi", "Vyatipata", "Variyana",
  "Parigha", "Shiva", "Siddha", "Sadhya", "Shubha", "Shukla", "Brahma", "Indra", "Vaidhriti",
];
const MOVABLE_KARANAS = ["Bava", "Balava", "Kaulava", "Taitila", "Garaja", "Vanija", "Vishti"];
export const MASAS = [
  "Chaitra", "Vaishakha", "Jyeshtha", "Ashadha", "Shravana", "Bhadrapada",
  "Ashwin", "Kartika", "Margashirsha", "Pausha", "Magha", "Phalguna",
];
export const RASHIS = [
  "Mesha", "Vrishabha", "Mithuna", "Karka", "Simha", "Kanya",
  "Tula", "Vrishchika", "Dhanu", "Makara", "Kumbha", "Meena",
];
const VARAS = ["Ravivar", "Somvar", "Mangalvar", "Budhvar", "Guruvar", "Shukravar", "Shanivar"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// ---------------------------------------------------------------- astronomy

const julianDay = (t: Date) => t.getTime() / 86400000 + 2440587.5;
const centuries = (t: Date) => (julianDay(t) - 2451545.0) / 36525;

function nutationLongitude(T: number): number {
  const omega = 125.04452 - 1934.136261 * T;
  const Ls = 280.4665 + 36000.7698 * T;
  const Lm = 218.3165 + 481267.8813 * T;
  return (-17.2 * sinD(omega) - 1.32 * sinD(2 * Ls) - 0.23 * sinD(2 * Lm) + 0.21 * sinD(2 * omega)) / 3600;
}

/** Apparent tropical longitude of the Sun, degrees. */
export function sunLongitude(t: Date): number {
  const T = centuries(t);
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
  const C =
    (1.914602 - 0.004817 * T - 0.000014 * T * T) * sinD(M) +
    (0.019993 - 0.000101 * T) * sinD(2 * M) +
    0.000289 * sinD(3 * M);
  const omega = 125.04 - 1934.136 * T;
  return norm360(L0 + C - 0.00569 - 0.00478 * sinD(omega));
}

// [D, M, M', F, coefficient (1e-6 degree)] — Meeus table 47.A, longitude terms.
const MOON_TERMS: [number, number, number, number, number][] = [
  [0, 0, 1, 0, 6288774], [2, 0, -1, 0, 1274027], [2, 0, 0, 0, 658314], [0, 0, 2, 0, 213618],
  [0, 1, 0, 0, -185116], [0, 0, 0, 2, -114332], [2, 0, -2, 0, 58793], [2, -1, -1, 0, 57066],
  [2, 0, 1, 0, 53322], [2, -1, 0, 0, 45758], [0, 1, -1, 0, -40923], [1, 0, 0, 0, -34720],
  [0, 1, 1, 0, -30383], [2, 0, 0, -2, 15327], [0, 0, 1, 2, -12528], [0, 0, 1, -2, 10980],
  [4, 0, -1, 0, 10675], [0, 0, 3, 0, 10034], [4, 0, -2, 0, 8548], [2, 1, -1, 0, -7888],
  [2, 1, 0, 0, -6766], [1, 0, -1, 0, -5163], [1, 1, 0, 0, 4987], [2, -1, 1, 0, 4036],
  [2, 0, 2, 0, 3994], [4, 0, 0, 0, 3861], [2, 0, -3, 0, 3665], [0, 1, -2, 0, -2689],
  [2, 0, -1, 2, -2602], [2, -1, -2, 0, 2390], [1, 0, 1, 0, -2348], [2, -2, 0, 0, 2236],
  [0, 1, 2, 0, -2120], [0, 2, 0, 0, -2069], [2, -2, -1, 0, 2048], [2, 0, 1, -2, -1773],
  [2, 0, 0, 2, -1595], [4, -1, -1, 0, 1215], [0, 0, 2, 2, -1110], [3, 0, -1, 0, -892],
  [2, 1, 1, 0, -810], [4, -1, -2, 0, 759], [0, 2, -1, 0, -713], [2, 2, -1, 0, -700],
  [2, 1, -2, 0, 691], [2, -1, 0, -2, 596], [4, 0, 1, 0, 549], [0, 0, 4, 0, 537],
  [4, -1, 0, 0, 520], [1, 0, -2, 0, -487], [2, 1, 0, -2, -399], [0, 0, 2, -2, -381],
  [1, 1, 1, 0, 351], [3, 0, -2, 0, -340], [4, 0, -3, 0, 330], [2, -1, 2, 0, 327],
  [0, 2, 1, 0, -323], [1, 1, -1, 0, 299], [2, 0, 3, 0, 294],
];

/** Apparent tropical longitude of the Moon, degrees. */
export function moonLongitude(t: Date): number {
  const T = centuries(t);
  const T2 = T * T;
  const T3 = T2 * T;
  const T4 = T3 * T;
  const Lp = 218.3164477 + 481267.88123421 * T - 0.0015786 * T2 + T3 / 538841 - T4 / 65194000;
  const D = 297.8501921 + 445267.1114034 * T - 0.0018819 * T2 + T3 / 545868 - T4 / 113065000;
  const M = 357.5291092 + 35999.0502909 * T - 0.0001536 * T2 + T3 / 24490000;
  const Mp = 134.9633964 + 477198.8675055 * T + 0.0087414 * T2 + T3 / 69699 - T4 / 14712000;
  const F = 93.272095 + 483202.0175233 * T - 0.0036539 * T2 - T3 / 3526000 + T4 / 863310000;
  const E = 1 - 0.002516 * T - 0.0000074 * T2;
  const A1 = 119.75 + 131.849 * T;
  const A2 = 53.09 + 479264.29 * T;

  let sum = 0;
  for (const [d, m, mp, f, coeff] of MOON_TERMS) {
    const e = Math.abs(m) === 1 ? E : Math.abs(m) === 2 ? E * E : 1;
    sum += coeff * e * sinD(d * D + m * M + mp * Mp + f * F);
  }
  sum += 3958 * sinD(A1) + 1962 * sinD(Lp - F) + 318 * sinD(A2);
  return norm360(Lp + sum / 1e6 + nutationLongitude(T));
}

/** Lahiri (Chitrapaksha) ayanamsa, degrees. */
export function ayanamsa(t: Date): number {
  return 23.85709 + 1.396971 * centuries(t);
}

const elongation = (t: Date) => norm360(moonLongitude(t) - sunLongitude(t));
const siderealMoon = (t: Date) => norm360(moonLongitude(t) - ayanamsa(t));
const siderealSun = (t: Date) => norm360(sunLongitude(t) - ayanamsa(t));
const yogaAngle = (t: Date) => norm360(siderealSun(t) + siderealMoon(t));

/**
 * First time after `from` at which `angle` reaches `target` (mod 360), assuming the
 * angle increases with time (true for all quantities used here).
 */
function nextCrossing(angle: (t: Date) => number, target: number, from: Date, maxHours: number): Date | null {
  const gap = (t: Date) => norm360(target - angle(t)); // degrees still to go
  const stepMs = 60 * 60 * 1000;
  let a = from;
  let gapA = gap(a);
  for (let h = 0; h < maxHours; h++) {
    const b = new Date(a.getTime() + stepMs);
    const gapB = gap(b);
    if (gapB > gapA) {
      // wrapped past the target between a and b: bisect
      let lo = a.getTime();
      let hi = b.getTime();
      for (let i = 0; i < 30 && hi - lo > 1000; i++) {
        const mid = (lo + hi) / 2;
        if (gap(new Date(mid)) > 180) hi = mid;
        else lo = mid;
      }
      return new Date(hi);
    }
    a = b;
    gapA = gapB;
  }
  return null;
}

/** Most recent time before `from` at which `angle` was at `target`. */
function previousCrossing(angle: (t: Date) => number, target: number, from: Date, maxHours: number): Date | null {
  const back = new Date(from.getTime() - maxHours * 60 * 60 * 1000);
  let found: Date | null = null;
  let cursor = back;
  while (true) {
    const next = nextCrossing(angle, target, cursor, maxHours);
    if (!next || next > from) return found;
    found = next;
    cursor = new Date(next.getTime() + 60 * 1000);
  }
}

// ---------------------------------------------------------------- time zones

/** Offset of `tz` from UTC in minutes at instant `t` (e.g. +330 for Asia/Kolkata). */
export function tzOffsetMinutes(t: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(t);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - t.getTime()) / 60000);
}

/** The instant of local midnight starting `ymd` in `tz`. */
function localMidnight(ymd: string, tz: string): Date {
  const [y, m, d] = ymd.split("-").map(Number) as [number, number, number];
  const guess = new Date(Date.UTC(y, m - 1, d));
  return new Date(guess.getTime() - tzOffsetMinutes(guess, tz) * 60000);
}

function localHm(t: Date, tz: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(t);
}

function localYmd(t: Date, tz: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(t);
}

// ---------------------------------------------------------------- sunrise / sunset

function sunDeclinationAndEot(t: Date): { decl: number; eotMinutes: number } {
  const T = centuries(t);
  const lambda = sunLongitude(t);
  const eps = 23.439291 - 0.0130042 * T;
  const decl = Math.asin(sinD(eps) * sinD(lambda)) / DEG;
  const L0 = norm360(280.46646 + 36000.76983 * T);
  const ra = norm360(Math.atan2(cosD(eps) * sinD(lambda), cosD(lambda)) / DEG);
  let eot = L0 - 0.0057183 - ra;
  eot = ((eot + 180) % 360 + 360) % 360 - 180;
  return { decl, eotMinutes: eot * 4 };
}

/** Sunrise (or sunset) on the UTC calendar day containing `dayStartUtc`. */
function sunEvent(dayUtcMidnight: Date, lat: number, lon: number, rising: boolean): Date | null {
  let t = new Date(dayUtcMidnight.getTime() + (12 - lon / 15) * 3600000); // ~local solar noon
  for (let i = 0; i < 3; i++) {
    const { decl, eotMinutes } = sunDeclinationAndEot(t);
    const cosH = (cosD(90.833) - sinD(lat) * sinD(decl)) / (cosD(lat) * cosD(decl));
    if (cosH < -1 || cosH > 1) return null; // polar day / night
    const H = Math.acos(cosH) / DEG;
    const noonMinutes = 720 - 4 * lon - eotMinutes;
    const minutes = noonMinutes + (rising ? -4 * H : 4 * H);
    t = new Date(dayUtcMidnight.getTime() + minutes * 60000);
  }
  return t;
}

function sunTimes(ymd: string, lat: number, lon: number, tz: string) {
  // Find the sunrise / sunset that fall on the local date `ymd`.
  const start = localMidnight(ymd, tz);
  const candidates = (rising: boolean) =>
    [-1, 0, 1]
      .map((dd) => {
        const day = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate() + dd));
        return sunEvent(day, lat, lon, rising);
      })
      .filter((t): t is Date => t !== null && localYmd(t, tz) === ymd);
  return { sunrise: candidates(true)[0] ?? null, sunset: candidates(false)[0] ?? null };
}

// ---------------------------------------------------------------- panchang

export type TimeValue = { iso: string; local: string; date: string };
export type Element = { index: number; name: string; endsAt: TimeValue | null };
export type Window = { start: TimeValue; end: TimeValue };

export type Panchang = {
  date: string;
  location: { latitude: number; longitude: number; timezone: string };
  weekday: string;
  vara: string;
  sunrise: TimeValue | null;
  sunset: TimeValue | null;
  tithi: Element & { paksha: "Shukla" | "Krishna"; next: string };
  nakshatra: Element & { next: string };
  yoga: Element & { next: string };
  karana: Element & { next: string };
  moonRashi: string;
  sunRashi: string;
  masa: { amanta: string; purnimanta: string; isAdhik: boolean };
  samvat: { vikram: number; shaka: number };
  muhurta: {
    brahma: Window | null;
    abhijit: Window | null;
    rahuKaal: Window | null;
    yamaganda: Window | null;
    gulika: Window | null;
  };
};

function karanaName(halfTithi: number): string {
  if (halfTithi === 0) return "Kimstughna";
  if (halfTithi === 57) return "Shakuni";
  if (halfTithi === 58) return "Chatushpada";
  if (halfTithi === 59) return "Naga";
  return MOVABLE_KARANAS[(halfTithi - 1) % 7]!;
}

// Eighth-of-the-day segment (1-based, from sunrise) for each weekday, Sunday first.
const RAHU = [8, 2, 7, 5, 6, 4, 3];
const YAMAGANDA = [5, 4, 3, 2, 1, 7, 6];
const GULIKA = [7, 6, 5, 4, 3, 2, 1];

export function computePanchang(ymd: string, latitude: number, longitude: number, tz = "Asia/Kolkata"): Panchang {
  const tv = (t: Date | null): TimeValue | null =>
    t ? { iso: t.toISOString(), local: localHm(t, tz), date: localYmd(t, tz) } : null;
  const win = (a: Date | null, b: Date | null): Window | null =>
    a && b ? { start: tv(a)!, end: tv(b)! } : null;

  const { sunrise, sunset } = sunTimes(ymd, latitude, longitude, tz);
  const prevYmd = localYmd(new Date(localMidnight(ymd, tz).getTime() - 12 * 3600000), tz);
  const prevSunset = sunTimes(prevYmd, latitude, longitude, tz).sunset;

  // Elements are those prevailing at sunrise (the traditional convention).
  const at = sunrise ?? new Date(localMidnight(ymd, tz).getTime() + 6 * 3600000);

  const elong = elongation(at);
  const tithiIndex = Math.floor(elong / 12); // 0..29
  const nakIndex = Math.floor(siderealMoon(at) / (360 / 27));
  const yogaIndex = Math.floor(yogaAngle(at) / (360 / 27));
  const halfTithi = Math.floor(elong / 6); // 0..59

  const tithiEnd = nextCrossing(elongation, ((tithiIndex + 1) * 12) % 360, at, 36);
  const nakEnd = nextCrossing(siderealMoon, (((nakIndex + 1) * 360) / 27) % 360, at, 36);
  const yogaEnd = nextCrossing(yogaAngle, (((yogaIndex + 1) * 360) / 27) % 360, at, 36);
  const karanaEnd = nextCrossing(elongation, ((halfTithi + 1) * 6) % 360, at, 20);

  // Lunar month: named after the Sun's sidereal sign at the new moon that begins it.
  const prevNewMoon = previousCrossing(elongation, 0, at, 31 * 24);
  const nextNewMoon = nextCrossing(elongation, 0, at, 31 * 24);
  const rashiAt = (t: Date | null) => (t ? Math.floor(siderealSun(t) / 30) : Math.floor(siderealSun(at) / 30));
  const startRashi = rashiAt(prevNewMoon);
  const isAdhik = nextNewMoon !== null && rashiAt(nextNewMoon) === startRashi;
  const amantaIndex = (startRashi + 1) % 12;
  const paksha = tithiIndex < 15 ? "Shukla" : "Krishna";
  const purnimantaIndex = paksha === "Krishna" ? (amantaIndex + 1) % 12 : amantaIndex;

  const [year, month] = ymd.split("-").map(Number) as [number, number];
  const beforeNewYear = month <= 4 && amantaIndex >= 9; // still Pausha/Magha/Phalguna of the old year
  const vikram = year + (beforeNewYear ? 56 : 57);

  const weekdayIndex = new Date(`${ymd}T12:00:00Z`).getUTCDay();

  let muhurta: Panchang["muhurta"] = { brahma: null, abhijit: null, rahuKaal: null, yamaganda: null, gulika: null };
  if (sunrise && sunset) {
    const day = sunset.getTime() - sunrise.getTime();
    const part = (n: number) => win(new Date(sunrise.getTime() + ((n - 1) * day) / 8), new Date(sunrise.getTime() + (n * day) / 8));
    const dayMuhurta = day / 15;
    const nightMuhurta = prevSunset ? (sunrise.getTime() - prevSunset.getTime()) / 15 : 48 * 60000;
    muhurta = {
      brahma: win(new Date(sunrise.getTime() - 2 * nightMuhurta), new Date(sunrise.getTime() - nightMuhurta)),
      abhijit: win(new Date(sunrise.getTime() + 7 * dayMuhurta), new Date(sunrise.getTime() + 8 * dayMuhurta)),
      rahuKaal: part(RAHU[weekdayIndex]!),
      yamaganda: part(YAMAGANDA[weekdayIndex]!),
      gulika: part(GULIKA[weekdayIndex]!),
    };
  }

  return {
    date: ymd,
    location: { latitude, longitude, timezone: tz },
    weekday: WEEKDAYS[weekdayIndex]!,
    vara: VARAS[weekdayIndex]!,
    sunrise: tv(sunrise),
    sunset: tv(sunset),
    tithi: {
      index: tithiIndex + 1,
      name: TITHIS[tithiIndex]!,
      paksha,
      endsAt: tv(tithiEnd),
      next: TITHIS[(tithiIndex + 1) % 30]!,
    },
    nakshatra: { index: nakIndex + 1, name: NAKSHATRAS[nakIndex]!, endsAt: tv(nakEnd), next: NAKSHATRAS[(nakIndex + 1) % 27]! },
    yoga: { index: yogaIndex + 1, name: YOGAS[yogaIndex]!, endsAt: tv(yogaEnd), next: YOGAS[(yogaIndex + 1) % 27]! },
    karana: { index: halfTithi + 1, name: karanaName(halfTithi), endsAt: tv(karanaEnd), next: karanaName((halfTithi + 1) % 60) },
    moonRashi: RASHIS[Math.floor(siderealMoon(at) / 30)]!,
    sunRashi: RASHIS[Math.floor(siderealSun(at) / 30)]!,
    masa: { amanta: MASAS[amantaIndex]!, purnimanta: MASAS[purnimantaIndex]!, isAdhik },
    samvat: { vikram, shaka: vikram - 135 },
    muhurta,
  };
}
