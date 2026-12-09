"""Genera datos/musica_datos.js (solo datos AGREGADOS) para las visualizaciones a partir de la base consolidada de graduados de Música.

La base (07_base_completa.xlsx) contiene datos personales y NO se publica: ejecuta este script en la carpeta local del proyecto
(el repositorio se puede ubicar dentro de investigacion_graduados_musica/ o pasar --base con la ruta del Excel).

Universo (igual que en 06_resumen_resultados.xlsx): experiencias con identidad `confirmado`, posteriores al grado o sin fecha,
deduplicadas por experience_id, sin las filas «Sin evidencia web verificable».

Protección de datos (Ley 1581): solo se publican conteos. Empleadores y cargos aparecen solo si tienen >= K graduados distintos
en la vista; el resto se agrupa en «Otros». No hay nombres de personas, documentos ni identificadores.

Uso: py _build_data.py [--base ../07_base_completa.xlsx] [--salida datos/musica_datos.js]
"""
import argparse
import json
import re
import time
import unicodedata
from pathlib import Path

import pandas as pd

AQUI = Path(__file__).resolve().parent
K = 2
ap = argparse.ArgumentParser()
ap.add_argument("--base", type=Path, default=AQUI.parent / "07_base_completa.xlsx")
ap.add_argument("--salida", type=Path, default=AQUI / "datos" / "musica_datos.js")
args = ap.parse_args()


def sin_tildes(s):
    return "".join(c for c in unicodedata.normalize("NFD", str(s)) if unicodedata.category(c) != "Mn")


def cohorte(y):
    y = int(y)
    return "2002-2009" if y <= 2009 else "2010-2014" if y <= 2014 else "2015-2019" if y <= 2019 else "2020-2026"


# ------------------------------------------------------------------ datos
d = pd.read_excel(args.base, dtype=str).fillna("")
d["experience_id"] = [e if e else f"MANUAL{i}" for i, e in enumerate(d.experience_id)]
d = d[(d.graduate_id != "") & (d.occupation != "Sin evidencia web verificable")].drop_duplicates("experience_id")
m = d[(d.identity_status == "confirmado") & (d.career_stage != "pre_grado")].copy()
m["cohorte"] = [c if c else cohorte(y) for c, y in zip(m.cohort, m.graduation_year)]
N_EXP, N_GRAD = len(m), m.graduate_id.nunique()

# ---- organizaciones (misma normalización que 14_actualizar_resumen.py)
NO_ORG = ("trabajo independiente", "empleador persona natural", "empleador no reportado", "no especificada", "no reportad", "independiente", "estudiantes particulares",
          "tarifa b", "concierto de")   # «Tarifa B» es una categoría de Comfama (no un empleador); «Concierto de…» es un evento


def norm_org(o):
    if not isinstance(o, str) or not o.strip():
        return None
    s = sin_tildes(o).lower().strip()
    s = re.sub(r"\s*\(.*?\)", "", s)
    if s.startswith(NO_ORG) or "(no especificado)" in o.lower():
        return None
    s = re.sub(r"\s*-\s*(oficial|recital.*|cd .*|proyecto.*)$", "", s)
    s = re.sub(r"^(alcaldia municipal de|alcadia municipal de|alcaldia municipio de|alcaldia de|municipio de)\s+", "municipio de ", s)
    s = re.sub(r"^universidad eafit\s*-\s*(orquesta|sinfonica).*$", "orquesta sinfonica eafit", s)
    s = re.sub(r"^universidad eafit.*|^eafit$", "universidad eafit", s)
    s = re.sub(r"^(orquesta )?sinfonica eafit.*$", "orquesta sinfonica eafit", s)
    s = re.sub(r"^(corporacion )?orquesta filarmonica de medellin$", "orquesta filarmonica de medellin", s)
    s = re.sub(r"^red de (escuelas de )?musicas? de medellin$", "red de musicas de medellin", s)
    s = re.sub(r"^diego echavarria$", "instituto musical diego echavarria", s)
    s = re.sub(r"^cantoalegre$", "corporacion cantoalegre", s)
    s = re.sub(r"^(instituto tecnologico metropolitano|institucion universitaria itm|itm)$", "itm", s)
    s = re.sub(r"colombo britanico", "corporacion educativa colombo britanico", s) if not s.startswith("corporacion educativa") else s
    s = re.sub(r"^(iush|institucion universitaria salazar y herrera)$", "institucion universitaria salazar y herrera", s)
    s = re.sub(r"^(corporacion )?colegio montessori$", "corporacion colegio montessori", s)
    s = re.sub(r"\s+", " ", s).strip(" -.")
    return s or None


MINUS = {"of", "de", "del", "la", "las", "los", "y", "e", "en", "el", "para", "con"}
SIGLAS = {"sas": "S.A.S.", "s.a.s": "S.A.S.", "s.a.s.": "S.A.S.", "sa": "S.A.", "s.a": "S.A.", "eafit": "EAFIT", "itm": "ITM", "iush": "IUSH", "udea": "UdeA", "ese": "ESE", "ips": "IPS", "ltda": "Ltda.", "sena": "SENA"}


def bonito(s):
    s = " ".join(str(s).split())
    if s.isupper() or s.islower():
        w = [(SIGLAS.get(x.lower()) or (x.lower() if i and x.lower() in MINUS else x.capitalize())) for i, x in enumerate(s.split())]
        return " ".join(w)
    return s


m["org_norm"] = m.organization.map(norm_org)
# Reasignaciones de sector acordadas para la visualización (no modifican la base)
m.loc[m.org_norm == "municipio de copacabana", "sector"] = "Gestión y política cultural (pública)"
m.loc[m.organization.map(lambda o: "cantoalegre" in sin_tildes(o).lower()), "sector"] = "Educación"
vis = m[m.org_norm.notna()].groupby("org_norm").organization.agg(lambda s: s.value_counts().index[0])
ACENTOS = {"Fundacion": "Fundación", "Corporacion": "Corporación", "Tecnologico": "Tecnológico", "Tecnologica": "Tecnológica", "Educacion": "Educación", "Compania": "Compañía", "Musica": "Música",
           "Britanico": "Británico", "Medellin": "Medellín", "Filarmonica": "Filarmónica", "Sinfonica": "Sinfónica", "Institucion": "Institución", "Catolica": "Católica",
           "Politecnico": "Politécnico", "Alcaldia": "Alcaldía", "Compensacion": "Compensación", "Jesus": "Jesús", "Ingenieria": "Ingeniería", "Gestion": "Gestión", "Informacion": "Información",
           "Tecnologia": "Tecnología", "Tecnologias": "Tecnologías", "Union": "Unión", "Bogota": "Bogotá", "Camara": "Cámara", "Economia": "Economía", "Comunicacion": "Comunicación",
           "Produccion": "Producción", "Producciones": "Producciones", "Entrerrios": "Entrerríos", "Aleman": "Alemán", "Debora": "Débora", "Echavarria": "Echavarría", "Itagui": "Itagüí",
           "Santuario": "Santuario", "Penol": "Peñol", "Rionegro": "Rionegro", "Jose": "José", "Maria": "María"}
SIGLAS_P = {"S.A.S": "S.A.S.", "S.A": "S.A.", "Itm": "ITM", "Iush": "IUSH", "Eafit": "EAFIT", "Sas": "S.A.S.", "Udea": "UdeA", "Sena": "SENA"}
NOMBRES_FIJOS = {"universidad eafit": "Universidad EAFIT", "orquesta sinfonica eafit": "Orquesta Sinfónica EAFIT", "red de musicas de medellin": "Red de Músicas de Medellín",
                 "itm": "ITM (Instituto Tecnológico Metropolitano)", "orquesta filarmonica de medellin": "Orquesta Filarmónica de Medellín"}


def titulo_es(t):
    out = []
    for i, w in enumerate(t.split()):
        w2 = ACENTOS.get(w.capitalize(), None) if w.isupper() or w.islower() or w.istitle() else None
        w = w2 or w
        w = SIGLAS_P.get(w, w)
        if i and w.lower() in MINUS:
            w = w.lower()
        elif w.islower():
            w = w.capitalize()
        out.append(w)
    return " ".join(out)


def nombre_org(k, v, crudos):
    if k in NOMBRES_FIJOS:
        return NOMBRES_FIJOS[k]
    if k.startswith("municipio de "):
        return "Municipio de " + titulo_es(" ".join(w.capitalize() for w in re.sub(r"\s+antioquia$", "", k[13:].replace("*", "")).split()))
    mixtos = [c for c in crudos if not c.isupper() and not c.islower()]      # preferir una variante bien escrita
    base = pd.Series(mixtos).value_counts().index[0] if mixtos else v
    t = re.sub(r"\s*\(.*?\)", "", bonito(base)).replace("*", "").strip(" -.")
    t = re.sub(r"\s+Comprador$", "", t)   # sufijo del registro SECOP
    return titulo_es(re.sub(r"\s*-\s*oficial$", "", t, flags=re.I))


crudos = m[m.org_norm.notna()].groupby("org_norm").organization.agg(list)
NOMBRE_ORG = {k: nombre_org(k, v, crudos[k]) for k, v in vis.items()}

# ---- cargos normalizados por grupo de actividad
GRUPOS = [  # id, nombre, color claro, color oscuro
    ("musical_docencia", "Docencia musical", "#2563eb", "#5b8dfa"),
    ("musical_creacion_interpretacion", "Creación e interpretación", "#c026d3", "#e167f0"),
    ("musical_direccion", "Dirección Musical", "#ea580c", "#fb8a4a"),
    ("musical_gestion", "Gestión musical y cultural", "#0f9d74", "#2cc79a"),
    ("musical_investigacion", "Investigación musical", "#b45309", "#e0a03a"),
    ("no_musical", "Actividad no musical", "#64748b", "#94a3b8"),
    ("no_determinado", "Tipo de actividad no determinado", "#9ca3af", "#6b7280"),
]
GNOM = {g[0]: g[1] for g in GRUPOS}


def cargo_norm(occ, act):
    """Nombre normalizado del cargo, o None si no está determinado."""
    if act == "no_determinado" or not str(occ).strip():
        return None
    o = sin_tildes(occ).lower().strip()
    if o.startswith("no reportada") or o in ("(no informado)", "sin cargo"):
        return None
    if act == "musical_docencia":
        if "artista formador" in o:
            return "Artista formador"
        if re.search(r"catedra|universitario|pregrado|tiempo completo", o):
            return "Docente universitario"
        if re.search(r"violin|viola|piano|guitarra|canto|instrumento|chelo", o):
            return "Docente de instrumento o canto"
        if o == "docente de musica":
            return "Docente de música"
        if "docente de aula" in o:
            return "Docente de aula"
        return "Docente de música"   # docente sin área especificada: se une a «Docente de música»
    if act == "musical_creacion_interpretacion":
        if "compositor" in o:
            return "Compositor"
        if "arreglista" in o:
            return "Arreglista"
        if "cantante" in o:
            return "Cantante"
        if "productor" in o or "produccion" in o:
            return "Productor musical"
        if re.search(r"ingeniero de sonido|disenador de audio", o):
            return "Ingeniero o diseñador de sonido"
        if re.search(r"tutti|principal|concertino|asistente viol|jefe de chelos|orquesta", o):
            return "Músico de orquesta"
        if "universitario" in o:
            return "Docente universitario"
        return "Intérprete instrumentista"
    if act == "musical_direccion":
        return "Director musical" if "director" in o else ("Docente universitario" if "universitario" in o else None)
    if act == "musical_gestion":
        if "gestor cultural" in o:
            return "Gestor cultural"
        if re.search(r"escuela de (musica|artes)", o) and re.search(r"director|coordinador|promotor", o):
            return "Director o coordinador de escuela de música"
        if re.search(r"director general|subdirector|representante legal|director de cultura", o):
            return "Directivo de organización cultural"
        if "analista" in o:
            return "Analista"
        return "Coordinador o líder de proyectos y programas"
    if act == "musical_investigacion":
        if "investigador" in o:
            return "Investigador"
        return "Escritor" if "escritor" in o else None
    if act == "no_musical":
        if re.search(r"idioma|ingles|profesor|docente", o):
            return "Docente de idiomas u otras áreas"
        return "Otra ocupación no musical"
    return None


CONTRATOS = [  # (texto del objeto contractual, descripción sin empleador)
    ("bienestar institucional", "Apoyo a bienestar institucional"), ("obras de interes patrimonial", "Venta de obras patrimoniales a una biblioteca"),
    ("innovacion educativa", "Apoyo en innovación educativa"), ("derechos de las mujeres", "Promoción de derechos de las mujeres"),
    ("centro de innovacion", "Diseño de proyectos de innovación"), ("infancia adolescencia", "Apoyo en programas de infancia y juventud"),
    ("comunicacionales", "Apoyo en comunicaciones"), ("extension y proyeccion", "Apoyo a extensión y proyección institucional"),
    ("adultos mayores", "Apoyo a programas de adulto mayor")]


def no_musical_detalle(occ, evidencia):
    """Nombre específico de una ocupación no musical (del cargo o, si es genérico, del objeto del contrato)."""
    o = sin_tildes(occ).lower().strip()
    e = " ".join(sin_tildes(evidencia).lower().replace(";", " ").split())
    if o == "otra ocupacion no musical":
        return next((d for t, d in CONTRATOS if t in e), "Otra ocupación (sin descripción)")
    if "ingles" in o or "area «ingles" in e:
        return "Docente de inglés"
    if "area «italiano" in e:
        return "Docente de italiano"
    if "juridicas" in e:
        return "Docente de ciencias jurídicas"
    if "idioma" in o:
        return "Docente de idiomas"
    if "housekeeping" in o:
        return "Servicio de habitaciones en hotel (housekeeping)"
    if o == "administradora":
        return "Administración"
    return occ.strip()


m["cargo"] = [no_musical_detalle(o, e) if a == "no_musical" else cargo_norm(o, a) for o, a, e in zip(m.occupation, m.activity_type, m.evidence_excerpt)]
m["grupo"] = m.activity_type

SECT = [  # id, nombre, color claro, color oscuro  (orden de presentación)
    ("Educación", "#2563eb", "#5b8dfa"),
    ("Gestión y política cultural (pública)", "#0f9d74", "#2cc79a"),
    ("Orquestas y agrupaciones", "#c026d3", "#e167f0"),
    ("Industria musical y de entretenimiento", "#ea580c", "#fb8a4a"),
    ("Sector público no cultural", "#0891b2", "#38bdf8"),
    ("Otros sectores", "#b45309", "#e0a03a"),
    ("No determinado", "#9ca3af", "#6b7280"),
]
COHORTES = [("todas", "Todas las cohortes"), ("2002-2009", "2002-2009"), ("2010-2014", "2010-2014"), ("2015-2019", "2015-2019"), ("2020-2026", "2020-2026")]


def sub(df, coh):
    return df if coh == "todas" else df[df.cohorte == coh]


def cuenta(df):
    return {"exp": int(len(df)), "grad": int(df.graduate_id.nunique())}


def empleadores(df, con_sector=False):
    con = df[df.org_norm.notna()]
    modal = con.groupby("org_norm").sector.agg(lambda s: s.value_counts().index[0])   # sector más frecuente de cada organización
    t = con.groupby("org_norm").agg(exp=("experience_id", "size"), grad=("graduate_id", "nunique")).reset_index()
    vis_ = t[t.grad >= K].sort_values(["grad", "exp", "org_norm"], ascending=[False, False, True])
    res = [{"nombre": NOMBRE_ORG[r.org_norm], "exp": int(r.exp), "grad": int(r.grad), **({"sector": modal[r.org_norm]} if con_sector else {})} for r in vis_.itertuples()]
    resto = con[~con.org_norm.isin(vis_.org_norm)]
    return res, {"organizaciones": int(resto.org_norm.nunique()), **cuenta(resto)} if len(resto) else None, cuenta(df[df.org_norm.isna()]) if df.org_norm.isna().any() else None


sector_datos, cargo_datos = {}, {}
for cid, _ in COHORTES:
    v = sub(m, cid)
    items = []
    for s, _, _ in SECT:
        x = v[v.sector == s]
        if x.empty:
            continue
        emp, otros, sin = empleadores(x)
        items.append({"sector": s, **cuenta(x), "empleadores": emp, "otros_empleadores": otros, "sin_organizacion": sin})
    emp_g, otros_g, sin_g = empleadores(v, con_sector=True)
    sector_datos[cid] = {"total": cuenta(v), "items": items, "general": {**cuenta(v), "empleadores": emp_g, "otros_empleadores": otros_g, "sin_organizacion": sin_g}}
    gi = []
    for g, _, _, _ in GRUPOS:
        x = v[v.grupo == g]
        if x.empty:
            continue
        item = {"grupo": g, **cuenta(x)}
        if g != "no_determinado":
            c = x[x.cargo.notna()]
            t = c.groupby("cargo").agg(exp=("experience_id", "size"), grad=("graduate_id", "nunique")).reset_index()
            vis_ = t[t.grad >= (1 if g == "no_musical" else K)].sort_values(["grad", "exp", "cargo"], ascending=[False, False, True])
            item["cargos"] = [{"cargo": r.cargo, "exp": int(r.exp), "grad": int(r.grad)} for r in vis_.itertuples()]
            resto = c[~c.cargo.isin(vis_.cargo)]
            item["otros_cargos"] = {"cargos": int(resto.cargo.nunique()), **cuenta(resto)} if len(resto) else None
            item["sin_cargo"] = cuenta(x[x.cargo.isna()]) if x.cargo.isna().any() else None
        gi.append(item)
    cg = v[v.cargo.notna() & (v.grupo != "no_determinado")]
    tg = cg.groupby(["grupo", "cargo"]).agg(exp=("experience_id", "size"), grad=("graduate_id", "nunique")).reset_index()
    vis_g = tg[tg.grad >= K].sort_values(["grad", "exp", "cargo"], ascending=[False, False, True])
    resto_g = cg.merge(vis_g[["grupo", "cargo"]], on=["grupo", "cargo"], how="left", indicator=True)
    resto_g = resto_g[resto_g["_merge"] == "left_only"]
    general = {**cuenta(cg), "cargos": [{"cargo": r.cargo, "grupo": r.grupo, "exp": int(r.exp), "grad": int(r.grad)} for r in vis_g.itertuples()],
               "otros_cargos": {"cargos": int(len(resto_g.drop_duplicates(["grupo", "cargo"]))), **cuenta(resto_g)} if len(resto_g) else None,
               "sin_cargo": cuenta(v[v.cargo.isna() & (v.grupo != "no_determinado")]) if (v.cargo.isna() & (v.grupo != "no_determinado")).any() else None}
    cargo_datos[cid] = {"total": cuenta(v), "items": gi, "general": general}

# ------------------------------------------------------------------ caracterización general (solo agregados)
# El género viene del listado administrativo de la universidad (BD_Graduados); se une por documento con el crosswalk PRIVADO y solo salen conteos.
ap_ = Path(args.base).resolve().parent
LISTADO = ap_ / "02_graduados.xlsx"
GEN = ap_.parent / "data" / "Graduados de Música.xlsx"
CROSS = ap_ / "privado" / "crosswalk.csv"
INTERVALOS = [("2002-2 a 2008-1", 20081), ("2008-2 a 2013-2", 20132), ("2014-1 a 2019-2", 20192), ("2020-1 a 2021-2", 20212), ("2022-1 a 2026-2", 99999)]


def intervalo(sem):
    y, t = str(sem).split("-")[:2]
    k = int(y) * 10 + int(t)
    return next(n for n, tope in INTERVALOS if k <= tope)


def sin_expo(x):
    return {"hombres": int((x == "M").sum()), "mujeres": int((x == "F").sum()), "sin_dato": int((~x.isin(["M", "F"])).sum())}


lis = pd.read_excel(LISTADO, dtype=str).fillna("")
bd = pd.read_excel(GEN, sheet_name="BD_Graduados", dtype=str).fillna("")
cw = pd.read_csv(CROSS, dtype=str)
bd["doc"] = bd["Doc ID"].str.strip()
g = lis[["graduate_id", "graduation_year"]].merge(cw[["graduate_id", "doc_id"]], on="graduate_id", how="left").merge(
    bd[["doc", "Género", "semestre_graduacion"]].drop_duplicates("doc"), left_on="doc_id", right_on="doc", how="left")
g["Género"] = g["Género"].fillna("")
g["sem"] = g.semestre_graduacion.fillna("")
g.loc[g["sem"] == "", "sem"] = g.graduation_year + "-2"          # sin semestre: se ubica por año (no afecta los límites de los intervalos salvo 2008 y 2013)
g["intervalo"] = g["sem"].map(intervalo)
g["cohorte"] = g.graduation_year.map(cohorte)
g["con_exp"] = g.graduate_id.isin(set(m.graduate_id))
cual = lambda x: ("mujeres" if x == "F" else "hombres" if x == "M" else "sin_dato")


def resumen_g(x):
    t = len(x)
    return {"graduados": t, **sin_expo(x["Género"]), "con_experiencia": int(x.con_exp.sum()),
            "con_exp_hombres": int((x.con_exp & (x["Género"] == "M")).sum()), "con_exp_mujeres": int((x.con_exp & (x["Género"] == "F")).sum())}


def contar(df, col):
    v = df[col].replace("", "(sin dato)").value_counts()
    return {k: int(n) for k, n in v.items()}


# Grados por intervalo y género, tal como los entrega el equipo desde la base de graduados de la universidad (550 grados; una persona tiene dos grados).
GRADOS_INT = [("2002-2 a 2008-1", 41, 22), ("2008-2 a 2013-2", 63, 28), ("2014-1 a 2019-2", 109, 77), ("2020-1 a 2021-2", 37, 30), ("2022-1 a 2026-2", 87, 56)]
CARACT = {"todas": resumen_g(g), "intervalos": [],
          "grados_intervalos": [{"intervalo": n, "hombres": h, "mujeres": mu, "grados": h + mu} for n, h, mu in GRADOS_INT], "anios": {str(a): int(n) for a, n in g.graduation_year.value_counts().sort_index().items()}}
for coh, _ in COHORTES[1:]:
    CARACT[coh] = resumen_g(g[g.cohorte == coh])
for n, _ in INTERVALOS:
    CARACT["intervalos"].append({"intervalo": n, **resumen_g(g[g.intervalo == n])})
# ubicación y vinculación de las experiencias (graduados distintos; regiones/ciudades solo con K o más)
def vista(coh):
    return m if coh == "todas" else m[m.cohorte == coh]
for coh, _ in COHORTES:
    v = vista(coh)
    ext = v[(v.country != "") & (v.country != "Colombia")].graduate_id.nunique()
    col_ = v[v.country == "Colombia"].graduate_id.nunique()
    vin = v.employment_type.replace("", "(sin dato)").groupby(v.graduate_id).agg(lambda s: set(s))
    vinc = {}
    for s in vin:
        for k in s:
            vinc[k] = vinc.get(k, 0) + 1
    ciu = v[v.city != ""].groupby("city").graduate_id.nunique()
    CARACT[coh]["ubicacion"] = {"colombia": int(col_), "exterior": int(ext), "ciudades": [{"ciudad": c, "graduados": int(n)} for c, n in ciu[ciu >= K].sort_values(ascending=False).head(6).items()]}
    CARACT[coh]["vinculo"] = {k: n for k, n in sorted(vinc.items(), key=lambda kv: -kv[1])}
    CARACT[coh]["fuentes"] = {k: int(n) for k, n in v.groupby("source_family").graduate_id.nunique().sort_values(ascending=False).items()}

salida = {
    "generado": time.strftime("%Y-%m-%dT%H:%M:%S"),
    "programa": "Música · Universidad EAFIT",
    "universo": {"experiencias": N_EXP, "graduados": N_GRAD, "definicion": "Experiencias confirmadas, posteriores al grado o sin fecha, de graduados del pregrado en Música (549 graduados en el listado)."},
    "umbral_k": K,
    "cohortes": [{"id": i, "label": l} for i, l in COHORTES],
    "sectores": [{"id": s, "nombre": s, "colorClaro": a, "colorOscuro": b} for s, a, b in SECT],
    "grupos": [{"id": g, "nombre": n, "colorClaro": a, "colorOscuro": b} for g, n, a, b in GRUPOS],
    "sector_datos": sector_datos,
    "cargo_datos": cargo_datos,
    "caracterizacion": CARACT,
}
args.salida.parent.mkdir(parents=True, exist_ok=True)
args.salida.write_text("// Generado por _build_data.py — datos agregados; no editar a mano.\nconst MUSICA_DATA = " + json.dumps(salida, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
print(f"Universo: {N_EXP} experiencias, {N_GRAD} graduados -> {args.salida}")
for it in sector_datos["todas"]["items"]:
    print(f"  {it['sector']:42s} exp {it['exp']:4d} grad {it['grad']:4d}  empleadores≥{K}: {len(it['empleadores'])}")
for it in cargo_datos["todas"]["items"]:
    print(f"  {GNOM[it['grupo']]:34s} exp {it['exp']:4d} grad {it['grad']:4d}  cargos: {[c['cargo'] + ' ' + str(c['grad']) for c in it.get('cargos', [])]}")
