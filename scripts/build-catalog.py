"""
Builds the puja and bhet catalog that the listing API (app/api/b/kriya/...) serves to the
site's own JS: the lists on /puja and /bhet (filters, chips, search, "load more").

Reads only the saved pages in site/ (nothing is fetched): every puja and bhet page holds
its full record, and the /puja and /bhet pages hold the first page of the list, the
filter names and the quick-filter chips. Writes data/catalog/<lang>.json for the
languages that have their own puja and bhet pages (en, hi; the other languages use en),
and data/catalog/booking.json for the checkout page (lib/booking.ts).

Usage: python3 scripts/build-catalog.py
"""
import json, os, re, sys
from datetime import datetime, timedelta, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, "site")
OUT = os.path.join(ROOT, "data", "catalog")
PUSH = re.compile(r'self\.__next_f\.push\(\[1,\s*("(?:[^"\\]|\\.)*")\]\)')
ROW = re.compile(rb'([0-9a-zA-Z]*):T([0-9a-f]+),')
IST = timezone(timedelta(hours=5, minutes=30))
TYPES = {"puja": "111", "bhet": "222"}


def payload_rows(html):
    """RSC payload as {row id: text} for text rows and {row id: json} for the rest."""
    data = "".join(json.loads(m.group(1)) for m in PUSH.finditer(html)).encode("utf-8")
    rows, i = {}, 0
    while i < len(data):
        m = ROW.match(data, i)
        if m:
            n = int(m.group(2), 16)
            start = m.end()
            rows[m.group(1).decode()] = data[start:start + n].decode("utf-8")
            i = start + n
            continue
        nl = data.find(b"\n", i)
        end = len(data) if nl == -1 else nl
        line = data[i:end].decode("utf-8", "replace")
        if ":" in line:
            rid, value = line.split(":", 1)
            try:
                rows[rid] = json.loads(value)
            except ValueError:
                pass
        i = end + 1
    return rows


def walk(node, test):
    """First dict in the payload for which test(dict) is true."""
    stack = [node]
    while stack:
        n = stack.pop()
        if isinstance(n, dict):
            if test(n):
                return n
            stack.extend(reversed(list(n.values())))
        elif isinstance(n, list):
            stack.extend(reversed(n))
    return None


def find(rows, test):
    for value in rows.values():
        if not isinstance(value, str):
            found = walk(value, test)
            if found is not None:
                return found
    return None


def is_event(n):
    return "eventID" in n and "SubCategory" in n and "Event_Config" in n and "Benefits" in n


def is_list(n):
    return isinstance(n.get("data"), list) and "chips" in n and "filterLabels" in n


def lang_dir(lang):
    return SITE if lang == "en" else os.path.join(SITE, lang)


def read_events(lang, section):
    events = {}
    base = os.path.join(lang_dir(lang), section)
    for dirpath, _, files in os.walk(base):
        for fn in sorted(files):
            if fn.endswith(".html"):
                rows = payload_rows(open(os.path.join(dirpath, fn), encoding="utf-8").read())
                ev = find(rows, is_event)
                if ev and ev["eventID"] not in events:
                    events[ev["eventID"]] = ev
    return events


def read_list(lang, section):
    path = os.path.join(lang_dir(lang), f"{section}.html")
    return find(payload_rows(open(path, encoding="utf-8").read()), is_list)


def list_item(ev, section, first):
    """The short form of a record that the list pages show (same fields as their first page)."""
    cfg = ev.get("Event_Config") or {}
    temple = cfg.get("Temple") or {}
    timeline = cfg.get("Timeline") or {}
    item = {
        "eventID": ev["eventID"],
        "name": ev.get("name"),
        "urlExtension": ev.get("urlExtension"),
        "eventType": ev.get("eventType"),
        "images": ev.get("images") or [],
        "imagesSm": [],
        "imageColor": None,
        "mainBenefit": ev.get("mainBenefit"),
        "participantCount": ev.get("participantCount"),
        "templeName": ev.get("templeName"),
        "Event_Config": {
            "Temple": {"name": temple.get("name"), "city": temple.get("city")},
            "Timeline": {"name": timeline.get("name"), "date": timeline.get("date") or ev.get("date")},
        },
        "UrlParams": ev.get("UrlParams") or [],
        "SubCategory": [],
    }
    if section == "bhet":
        subs = [se for sc in ev.get("SubCategory") or [] for se in sc.get("SubEvents") or []]
        item["SubCategory"] = [{"SubEvents": [
            {"subEventID": se.get("subEventID"), "name": se.get("name"), "images": se.get("images") or []} for se in subs
        ]}] if subs else []
    if first:  # the list page's own copy wins (it has e.g. imageColor)
        item.update({k: v for k, v in first.items() if v is not None})
    return item


# Quick-filter chips about a need ("problem-..."): words in the English name and benefits.
PROBLEMS = {
    "problem-money": r"money|wealth|debt|rin|dhan|lakshmi|laxmi|prosper|financ|kuber|riches",
    "problem-career": r"career|business|job|success|promotion|exam|education|growth|opportunit",
    "problem-protection": r"protect|enem|shatru|evil|nazar|black magic|negative|raksha|kavach|obstacle|court",
    "problem-graha": r"graha|dosh|shani|rahu|ketu|mangal|planet|sade sati|kaal sarp|pitra|navagraha|gochar|transit",
    "problem-family": r"marriage|family|vivah|child|santan|relationship|love|soulmate|husband|wife|couple",
    "problem-health": r"health|peace|disease|rog|shanti|mental|sukh|healing|long life|ayu|stress",
}
STOP = {"shri", "sri", "maa", "ma", "mata", "ji", "dev", "devi", "lord", "bhagwan", "baba", "the", "of", "and"}


def words(text):
    return {w for w in re.findall(r"[a-z]+", (text or "").lower()) if w not in STOP and len(w) > 2}


def facets(ev, labels):
    """What the filters match on, from the English record."""
    cfg = ev.get("Event_Config") or {}
    god = (cfg.get("God") or {}).get("name") or ""
    timeline = (cfg.get("Timeline") or {}).get("name") or ""
    date = (cfg.get("Timeline") or {}).get("date") or ev.get("date")
    text = " ".join([ev.get("name") or "", ev.get("mainBenefit") or "", god, timeline]
                    + [b.get("name") or "" for b in ev.get("Benefits") or []])
    god_words = words(god)
    gods = [gid for gid, name in labels.get("deity", {}).items() if god_words and words(name) & god_words]
    tithis = [tid for tid, name in labels.get("tithi", {}).items() if name.strip().lower() == timeline.strip().lower()]
    text_words = words(text)
    benefits = []
    for ext, name in labels.get("benefit", {}).items():
        need = words(name)
        if need and len(need & text_words) >= max(1, (len(need) * 2 + 2) // 3):
            benefits.append(ext)
    recurring = any(se.get("isRecurring") for sc in ev.get("SubCategory") or [] for se in sc.get("SubEvents") or [])
    weekday = None
    if date:
        d = datetime.fromisoformat(date.replace("Z", "+00:00")).astimezone(IST)
        weekday = (d.weekday() + 1) % 7  # 0 = Sunday
    return {
        "date": date,
        "weekday": weekday,
        "recurring": recurring,
        "gods": gods,
        "tithis": tithis,
        "benefits": benefits,
        "problems": [chip for chip, pattern in PROBLEMS.items() if re.search(pattern, text, re.I)],
        "categories": [p.get("urlParam") for p in ev.get("UrlParams") or [] if p.get("urlParam")],
        "search": text.lower(),
    }


def build(lang, english):
    out = {"language": lang}
    for section, event_type in TYPES.items():
        page = read_list(lang, section)
        events = read_events(lang, section) if lang != "en" else english[section]["events"]
        first = {it["eventID"]: it for it in page["data"]}
        labels = english[section]["page"]["filterLabels"]
        # Same order as the list page: its first page, then by date.
        rest = sorted((e for e in events.values() if e["eventID"] not in first),
                      key=lambda e: ((e.get("Event_Config") or {}).get("Timeline") or {}).get("date") or e.get("date") or "9999")
        ordered = [events.get(eid) or {"eventID": eid} for eid in first] + rest
        items, facet = [], {}
        for ev in ordered:
            eid = ev["eventID"]
            en_ev = english[section]["events"].get(eid)
            items.append(list_item(ev, section, first.get(eid)) if "Event_Config" in ev else first[eid])
            f = facets(en_ev, labels) if en_ev else facets(ev, labels)
            f["search"] = (f["search"] + " " + " ".join([
                ev.get("name") or "", ev.get("mainBenefit") or "",
                ((ev.get("Event_Config") or {}).get("Temple") or {}).get("name") or "",
            ])).lower()
            facet[eid] = f
        own = page["filterLabels"]
        used = lambda key: {v for f in facet.values() for v in f[key]}
        out[section] = {
            "eventType": event_type,
            "items": items,
            "facets": facet,
            "chips": {c["id"]: c["label"] for c in page.get("chips") or []},
            "deityChips": {c["id"]: [gid for gid, name in labels.get("deity", {}).items()
                                     if words(name) & words(english[section]["chipLabels"].get(c["id"], ""))]
                           for c in page.get("chips") or [] if c["id"].startswith("deity-")},
            "filters": {
                "gods": [{"godID": k, "name": v} for k, v in own.get("deity", {}).items() if k in used("gods")],
                "benefits": [{"urlExtension": k, "name": v} for k, v in own.get("benefit", {}).items() if k in used("benefits")],
                "tithis": [{"timelineID": k, "name": v} for k, v in own.get("tithi", {}).items() if k in used("tithis")],
                "templeTypes": [],
                "weeklyDays": [{"value": d} for d in sorted({f["weekday"] for f in facet.values()
                                                              if f["recurring"] and f["weekday"] is not None})],
                "tags": {"astro": []},
            },
        }
        print(f"{lang} {section}: {len(items)} items, {len(out[section]['filters']['gods'])} deities, "
              f"{len(out[section]['filters']['benefits'])} benefits, {len(out[section]['filters']['tithis'])} tithis",
              file=sys.stderr)
    return out


def booking(english, hindi):
    """booking.json: what the checkout page (/puja/registration/<package>) needs to find a
    package of the saved pages in the database. The import (scripts/import-reference.ts)
    made each puja with the page's slug and its packages in page order (sortOrder), and
    each bhet offering with the slug "<seva slug>-<offering name>"."""
    packages, events = {}, {}
    for section in TYPES:
        for eid, ev in english[section]["events"].items():
            hi = hindi[section].get(eid) or {}
            hi_names = {se.get("subEventID"): se.get("name")
                        for sc in hi.get("SubCategory") or [] for se in sc.get("SubEvents") or []}
            cfg = ev.get("Event_Config") or {}
            temple = cfg.get("Temple") or {}
            slug = ev.get("urlExtension")
            items, n = [], 0
            for sc in ev.get("SubCategory") or []:
                for se in sc.get("SubEvents") or []:
                    ext = se.get("urlExtension")
                    items.append({
                        "ext": ext,
                        "index": n,
                        "name": se.get("shortName") or se.get("name"),
                        "nameHi": hi_names.get(se.get("subEventID")),
                        "image": (se.get("images") or [None])[0],
                    })
                    if ext and slug not in packages.setdefault(ext, []):
                        packages[ext].append(slug)  # one package can be in several pujas
                    n += 1
            category = next((p.get("urlParam") for p in ev.get("UrlParams") or [] if p.get("urlParam")), None)
            events[slug] = {
                "section": section,
                "name": ev.get("name"),
                "nameHi": hi.get("name"),
                "image": ((ev.get("images") or [None])[0]),
                "temple": temple.get("name"),
                "city": temple.get("city"),
                "page": f"/{section}/{category}/{slug}" if category else f"/{section}",
                "items": items,
            }
    print(f"booking: {len(packages)} packages in {len(events)} pujas / sevas", file=sys.stderr)
    return {"packages": packages, "events": events}


def main():
    os.makedirs(OUT, exist_ok=True)
    english = {}
    for section in TYPES:
        page = read_list("en", section)
        english[section] = {"page": page, "events": read_events("en", section),
                            "chipLabels": {c["id"]: c["label"] for c in page.get("chips") or []}}
    for lang in ["en", "hi"]:
        data = build(lang, english)
        with open(os.path.join(OUT, f"{lang}.json"), "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    hindi = {section: read_events("hi", section) for section in TYPES}
    with open(os.path.join(OUT, "booking.json"), "w", encoding="utf-8") as f:
        json.dump(booking(english, hindi), f, ensure_ascii=False, separators=(",", ":"))
    print(f"-> {os.path.relpath(OUT, ROOT)}/", file=sys.stderr)


main()
