import json, math, urllib.request, urllib.parse, time
P = {"taponas":(46.1342,4.7669),"drace":(46.1433,4.7679),"lasalle":(46.4186,4.8653),"albain":(46.4211,4.8651),"ambreuil":(46.691,4.8449),"ferte":(46.6928,4.8434),
"merceuil":(46.9616,4.8385),"tailly":(46.9639,4.8364),"brognon":(47.4213,5.1717),"spoy":(47.425,5.1725),"perrogney":(47.8152,5.2227),"noidant":(47.8134,5.2245),
"orges":(48.0575,4.9613),"valmarnay":(48.0574,4.9591),"montigny":(47.977,5.498),"valdemeuse":(47.9754,5.4985),"trelle":(48.2681,5.8604),"rappes":(48.2674,5.8635),
"dommartin":(48.6607,5.9082),"sommesous_shell":(48.7293,4.2288),"sommesous_engie":(48.7292,4.2264),"reimsnord":(49.1191,4.2459),"reimssud":(49.1198,4.2441),"woinic":(49.5922,4.5047)}
def q(s):
    for u in ("https://overpass-api.de/api/interpreter","https://overpass.kumi.systems/api/interpreter")*2:
        try:
            r = urllib.request.Request(u, data=urllib.parse.urlencode({"data": s}).encode(), headers={"User-Agent":"arrets-recharge (usage perso)"})
            return json.load(urllib.request.urlopen(r, timeout=120))["elements"]
        except Exception as e: print("essai", u, e); time.sleep(8)
    raise SystemExit("Overpass indisponible")
parts = "".join(f'way(around:900,{a},{b})[highway=motorway];' for a,b in P.values())
W = q(f"[out:json][timeout:110];({parts});out tags geom;")
A = q("[out:json][timeout:110];(" + "".join(f'nwr(around:500,{a},{b})[highway~"^(services|rest_area)$"];' for a,b in P.values()) + ");out tags center;")
for n,(a,b) in P.items():
    best = []
    for w in W:
        g = w["geometry"]
        for s,t in zip(g, g[1:]):
            kx = 111.32*math.cos(math.radians(a)); X=lambda p:((p["lon"]-b)*kx,(p["lat"]-a)*111.32)
            (x1,y1),(x2,y2)=X(s),X(t); dx,dy=x2-x1,y2-y1; L=dx*dx+dy*dy or 1e-12
            u=max(0,min(1,-(x1*dx+y1*dy)/L)); d=math.hypot(x1+u*dx,y1+u*dy)
            cote = "droite" if dx*(-y1)-dy*(-x1) < 0 else "gauche"
            best.append((round(d*1000), round(math.degrees(math.atan2(dx,dy))%360), cote, w["tags"].get("ref"), w["id"]))
    best.sort(); vu=set(); out=[]
    for z in best:
        c = z[1]//90 if False else (z[1] > 90 and z[1] < 270)
        if c not in vu: vu.add(c); out.append(z[:4])
    noms = sorted({x["tags"].get("name","?")+" / "+str(x["tags"].get("direction","")) for x in A if math.hypot(((x.get("center") or x)["lat"]-a)*111,((x.get("center") or x)["lon"]-b)*74)<.35})
    print("DIAG", n, out, noms)
