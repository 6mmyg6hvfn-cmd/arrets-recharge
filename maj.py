"""Prépare site/bornes.json à partir de la base nationale IRVE (données ouvertes).
Usage : python maj.py            (variables STATIQUE et DYNAMIQUE pour tester avec des fichiers locaux)"""
import csv, io, json, os, re, statistics, sys, time, unicodedata, urllib.request
from datetime import datetime, timezone
BASE = "https://www.data.gouv.fr/api/1/datasets/r/"
STAT = os.environ.get("STATIQUE", BASE + "4ca78c71-4ea4-475d-bd3a-d4aef88f7bf8")
DYN = os.environ.get("DYNAMIQUE", BASE + "89185b1f-f958-4c5b-9282-399a66ecee97")
CACHE = "cache/statique.json"
csv.field_size_limit(10**7)

def norm(s):
    s = unicodedata.normalize("NFD", (s or "").lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    s = re.sub(r"\bsaint\b", "st", re.sub(r"[^a-z0-9]+", " ", s))
    return s.strip()

def lignes(src):
    f = open(src, "rb") if os.path.exists(src) else urllib.request.urlopen(
        urllib.request.Request(src, headers={"User-Agent": "arrets-recharge (usage perso)"}), timeout=180)
    with f:
        t = io.TextIOWrapper(f, encoding="utf-8-sig", errors="replace", newline="")
        tete = t.readline()
        sep = ";" if tete.count(";") > tete.count(",") else ","
        noms = [c.strip() for c in next(csv.reader([tete], delimiter=sep))]
        yield from csv.DictReader(t, fieldnames=noms, delimiter=sep)

def nombre(x):
    try: return float(str(x).replace(",", "."))
    except ValueError: return None

def point(l):
    for a, b in (("latitude", "longitude"), ("consolidated_latitude", "consolidated_longitude")):
        la, lo = nombre(l.get(a)), nombre(l.get(b))
        if la and lo: return la, lo
    m = re.findall(r"-?\d+(?:\.\d+)?", l.get("coordonneesXY") or "")
    return (float(m[1]), float(m[0])) if len(m) == 2 else None

def statique(aires):
    regles = [(a["id"], re.compile(a["motif"]), re.compile(a["sauf"]) if a.get("sauf") else None, a.get("dep")) for a in aires]
    out, n = {a["id"]: {} for a in aires}, 0
    for l in lignes(STAT):
        n += 1
        p = nombre(l.get("puissance_nominale")) or 0
        if p > 1000: p /= 1000
        if p < 50 or (l.get("prise_type_combo_ccs") or "").strip().lower() not in ("true", "1", "vrai"): continue
        champs = [norm(l.get(c)) for c in ("nom_station", "adresse_station", "nom_enseigne")]
        if re.search(r"camions|trucks|relais les crayeres", champs[0]): continue  # poids lourds, ou hors de l'aire
        # le nom de la station prime sur son adresse, parfois celle de l'aire d'en face
        for i, m, sauf, dep in sorted(regles, key=lambda g: not g[1].search(champs[0])):
            if not any(m.search(c) for c in champs) or (sauf and sauf.search(champs[0])): continue
            ll = point(l)
            # couloir du trajet uniquement : évite les homonymes ailleurs en France
            if not ll or not (45.3 < ll[0] < 49.9 and 3.8 < ll[1] < 6.1): continue
            if dep and dep + "" not in (l.get("code_insee_commune") or "")[:2] and not re.search(r"\b%s\d{3}\b" % dep, l.get("adresse_station") or ""): continue
            out[i][l["id_pdc_itinerance"].strip()] = [l.get("nom_operateur") or l.get("nom_enseigne") or "?", round(p), *ll]
            break
    if n < 1000 and not os.environ.get("STATIQUE"): raise SystemExit(f"Base statique suspecte : {n} lignes")
    return out

def heure(s):
    try:
        d = datetime.fromisoformat((s or "").strip().replace("Z", "+00:00"))
        return int((d if d.tzinfo else d.replace(tzinfo=timezone.utc)).timestamp())
    except ValueError: return 0

def main():
    aires = json.load(open("site/aires.json", encoding="utf-8"))["aires"]
    if os.path.exists(CACHE) and not os.environ.get("STATIQUE"): st = json.load(open(CACHE))
    else:
        st = statique(aires); os.makedirs("cache", exist_ok=True); json.dump(st, open(CACHE, "w"))
    voulus = {p for a in st.values() for p in a}
    dyn = {}
    for l in lignes(DYN):
        i = (l.get("id_pdc_itinerance") or "").strip()
        if i in voulus:
            h = heure(l.get("horodatage"))
            if i not in dyn or h >= dyn[i][2]:
                dyn[i] = [(l.get("etat_pdc") or "").strip(), (l.get("occupation_pdc") or "").strip(), h]
    res = {}
    for a, pdc in st.items():
        if not pdc: continue
        # même borne publiée deux fois sous deux identifiants : on garde celle dont l'état est connu
        vus = {}
        for i in sorted(pdc, key=lambda i: (i in dyn, i)):
            fin = re.search(r"\d{7,}$", i)
            vus[(pdc[i][0], fin.group()) if fin else i] = i
        pdc = {i: pdc[i] for i in vus.values()}
        ops = {}
        for i, (op, kw, la, lo) in pdc.items():
            o = ops.setdefault(op, dict(op=op, kw=0, total=0, connus=0, libres=0, hs=0, maj=0, ids=[]))
            o["kw"] = max(o["kw"], kw); o["total"] += 1; o["ids"].append(i)
            if i in dyn:
                e, occ, h = dyn[i]
                if e == "hors_service": o["hs"] += 1; o["connus"] += 1
                elif occ in ("libre", "occupe", "reserve"):
                    o["connus"] += 1; o["libres"] += occ == "libre"
                o["maj"] = max(o["maj"], h)
        res[a] = dict(ll=[round(statistics.median(v[k] for v in pdc.values()), 5) for k in (2, 3)], ops=sorted(ops.values(), key=lambda o: -o["total"]))
    json.dump(dict(lu=int(time.time()), aires=res), open("site/bornes.json", "w"), ensure_ascii=False)
    for a in aires:
        r = res.get(a["id"])
        print(f'{a["nom"]:32}', "AUCUNE BORNE TROUVEE" if not r else " | ".join(f'{o["op"]} {o["libres"]}/{o["total"]} (état connu : {o["connus"]})' for o in r["ops"]))
if __name__ == "__main__":
    main()
