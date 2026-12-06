"""
Builds reference data sheets from the saved reference pages. Reads only the local HTML
in site/; nothing is fetched. Output (git-ignored, in data/reference/):
  pujas.json / pujas.csv   site/puja/**  one object per puja with its packages;
                                         the CSV has one row per package
  bhet.json  / bhet.csv    site/bhet/**  one object per temple seva with its offerings;
                                         the CSV has one row per offering
Usage: python3 scripts/extract-reference.py
"""
import csv, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, "site")
OUT = os.path.join(ROOT, "data", "reference")
PUSH = re.compile(r'self\.__next_f\.push\(\[1,\s*("(?:[^"\\]|\\.)*")\]\)')
ROW = re.compile(rb'([0-9a-zA-Z]*):T([0-9a-f]+),')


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


def find_event(node):
    if isinstance(node, dict):
        if "eventID" in node and "SubCategory" in node:
            return node
        node = list(node.values())
    if isinstance(node, list):
        for v in node:
            found = find_event(v)
            if found:
                return found
    return None


def text(rows, value):
    """Resolve "$61"-style references to text rows."""
    if isinstance(value, str) and re.fullmatch(r"\$[0-9a-f]+", value):
        return rows.get(value[1:], "")
    return value or ""


def money(value):
    try:
        return round(float(value)) if value not in (None, "") else None
    except (TypeError, ValueError):
        return None


def devotees(short_name):
    m = re.search(r"(\d+)\s*Devotee", short_name or "", re.I)
    return int(m.group(1)) if m else 1


def clean(s):
    return re.sub(r"[\U0001F300-\U0001FAFF\u2600-\u27BF\uFE0F]", "", s or "").strip()


def items_of(ev):
    out = []
    for sub in ev.get("SubCategory") or []:
        for se in sub.get("SubEvents") or []:
            temples = se.get("SubEvent_Temples") or [{}]
            detail = (temples[0] or {}).get("SubEv_Temp_Detail") or {}
            price = money(se.get("subEventSellingPrice"))
            mrp = money(se.get("slashedPrice"))
            out.append({
                "group": sub.get("name"),
                "name": se.get("shortName") or se.get("name"),
                "devotees": devotees(se.get("shortName")),
                "price_inr": price,
                "mrp_inr": mrp if mrp and price and mrp > price else None,
                "includes_prasad": bool(detail.get("isPrasad")),
                "description": se.get("description") or "",
                "includes": se.get("descriptionItems") or [],
                "reference_image": (se.get("images") or [None])[0],
            })
    return out


def extract(section):
    base = os.path.join(SITE, section)
    found = {}
    for dirpath, _, files in os.walk(base):
        for fn in sorted(files):
            if not fn.endswith(".html"):
                continue
            path = os.path.join(dirpath, fn)
            rows = payload_rows(open(path, encoding="utf-8").read())
            ev = None
            for value in rows.values():
                if not isinstance(value, str):
                    ev = find_event(value)
                    if ev:
                        break
            if not ev or ev["eventID"] in found:
                continue
            cfg = ev.get("Event_Config") or {}
            temple = cfg.get("Temple") or {}
            rel = os.path.relpath(path, base)
            found[ev["eventID"]] = {
                "slug": ev.get("urlExtension") or os.path.splitext(fn)[0],
                "title": ev.get("name") or "",
                "main_benefit": (ev.get("mainBenefit") or "").strip(),
                "description_markdown": text(rows, ev.get("description")),
                "category": rel.split(os.sep)[0] if os.sep in rel else "general",
                "deity": (cfg.get("God") or {}).get("name"),
                "temple": temple.get("name"),
                "city": temple.get("city"),
                "occasion": (cfg.get("Timeline") or {}).get("name"),
                "date": ev.get("date"),
                "benefits": [{"name": clean(b.get("name")), "description": clean(b.get("description"))} for b in ev.get("Benefits") or []],
                "faqs": [{"q": f.get("question") or "", "a": f.get("answer") or ""} for f in ev.get("Faqs") or []],
                "reference_images": ([ev["highlightImage"]] if ev.get("highlightImage") else []) + (ev.get("images") or []),
                "reference_page": f"/{section}/" + rel[:-5].replace(os.sep, "/"),
                ("packages" if section == "puja" else "offerings"): items_of(ev),
            }
    return sorted(found.values(), key=lambda p: (p["category"], p["title"]))


def write(name, data, items_key, item_label):
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, f"{name}.json"), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    with open(os.path.join(OUT, f"{name}.csv"), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(["slug", "title", "category", "deity", "temple", "city", "occasion", "date", item_label,
                    "devotees", "price_inr", "mrp_inr", "includes_prasad", "main_benefit", "benefits", "faqs", "reference_page"])
        for p in data:
            benefits = " | ".join(b["name"] for b in p["benefits"])
            for k in p[items_key] or [{}]:
                w.writerow([p["slug"], p["title"], p["category"], p["deity"], p["temple"], p["city"], p["occasion"],
                            (p["date"] or "")[:10], k.get("name"), k.get("devotees"), k.get("price_inr"), k.get("mrp_inr"),
                            k.get("includes_prasad"), clean(p["main_benefit"]), benefits, len(p["faqs"]), p["reference_page"]])
    count = sum(len(p[items_key]) for p in data)
    print(f"{name}: {len(data)} entries, {count} {items_key} -> {os.path.relpath(OUT, ROOT)}/{name}.json, .csv", file=sys.stderr)


write("pujas", extract("puja"), "packages", "package")
write("bhet", extract("bhet"), "offerings", "offering")
