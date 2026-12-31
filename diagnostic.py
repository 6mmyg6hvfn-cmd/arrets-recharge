import json, math, collections, maj
maj_aires = json.load(open("site/aires.json", encoding="utf-8"))["aires"]
st = maj.statique(maj_aires)
ou = {p: a for a, d in st.items() for p in d}
zones = {"TAILLY": (46.965, 4.835, 9), "CHAUDENAY": (48.65, 5.82, 14)}
g = collections.defaultdict(list)
for l in maj.lignes(maj.STAT):
    i = (l.get("id_pdc_itinerance") or "").strip(); ll = maj.point(l)
    p = maj.nombre(l.get("puissance_nominale")) or 0
    if p > 1000: p /= 1000
    z = ou.get(i)
    if not z and ll and p >= 50:
        for n, (a, b, r) in zones.items():
            if math.hypot((ll[0]-a)*111, (ll[1]-b)*74) < r: z = "ZONE " + n
    if z and ll: g[(z, l.get("nom_station"), l.get("adresse_station"), l.get("nom_operateur"), l.get("nom_enseigne"), round(ll[0], 4), round(ll[1], 4), l.get("prise_type_combo_ccs"), l.get("id_station_itinerance"))].append((round(p), i))
for k, v in sorted(g.items(), key=lambda x: str(x[0])):
    print("DIAG", "|".join(map(str, k)), "|", len(v), len({x[1] for x in v}), sorted({x[0] for x in v}), v[0][1], v[-1][1])
