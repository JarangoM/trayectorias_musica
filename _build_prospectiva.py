"""Genera datos/prospectiva.js: sectores prospectivos y organizaciones con oportunidades para graduados de Música.

Insumos (no se publican): el mapeo de organizaciones (empresas_por_sector_musica.xlsx, hoja «Empresas») y el informe
«Mercado laboral para egresados de Música EAFIT» (mercado de musicos.docx). Los textos por sector resumen ese informe; la
justificación de cada organización combina (a) la oportunidad del sector según el informe, (b) el tipo de organización del
mapeo y (c) la evidencia puntual del informe cuando la hay (tabla «Organizaciones a monitorear» y notas). No se agrega
información que no esté en esos documentos.

Uso: py _build_prospectiva.py [--empresas ../insumos/empresas_por_sector_musica.xlsx]
"""
import argparse
import json
import time
import unicodedata
from pathlib import Path

import pandas as pd

AQUI = Path(__file__).resolve().parent
ap = argparse.ArgumentParser()
ap.add_argument("--empresas", type=Path, default=AQUI.parent / "insumos" / "empresas_por_sector_musica.xlsx")
ap.add_argument("--salida", type=Path, default=AQUI / "datos" / "prospectiva.js")
args = ap.parse_args()


def sl(s):
    return "".join(c for c in unicodedata.normalize("NFD", str(s).lower()) if unicodedata.category(c) != "Mn")


# ---------------------------------------------------------------- sectores (resumen del informe)
# hoy: sector equivalente en las trayectorias registradas (datos/musica_datos.js), cuando existe uno claro
SECTORES = [
    dict(id="educacion", nombre="Educación y formación musical", hoy="Educación", estado="Consolidado",
         porque="Fuente sostenida de demanda en docencia, diseño curricular, dirección de agrupaciones formativas y gestión de proyectos educativos; se amplían los programas de iniciación y formación artística en territorios y centros educativos.",
         oportunidades=["Especialización metodológica y creación de materiales didácticos", "Dirección de programas y agrupaciones juveniles", "Coordinación académica y articulación entre universidades, fundaciones y entidades públicas"],
         competencias=["Pedagogía y diseño de procesos de formación", "Gestión educativa y trabajo en red", "Formulación de proyectos para convocatorias"],
         ojo="Algunas entidades (Mincultura, ICPA) financian o convocan estímulos y no contratan directamente."),
    dict(id="eventos", nombre="Gestión cultural, producción y eventos en vivo", hoy="Gestión y política cultural (pública)", estado="En crecimiento",
         porque="El mercado de eventos en vivo gana complejidad técnica y comercial y necesita perfiles que entiendan el lenguaje musical y dominen la planeación, los montajes y la relación con promotores, recintos y públicos. El auge de festivales y promotoras locales de música urbana y electrónica amplía el horizonte.",
         oportunidades=["Producción técnica y logística de espectáculos", "Programación artística y curaduría de ciclos y festivales", "Gestión de artistas y coordinación operativa en escenarios y centros culturales"],
         competencias=["Producción de eventos y sonido", "Gestión cultural y convocatorias", "Dirección escénica"],
         ojo="Amplía las salidas frente a un mercado de interpretación altamente competitivo."),
    dict(id="orquestas", nombre="Orquestas profesionales", hoy="Orquestas y agrupaciones", estado="Consolidado, plazas limitadas",
         porque="Camino más directo hacia el ejercicio orquestal de alto nivel, con repertorio exigente y proyección nacional e internacional.",
         oportunidades=["Audiciones como músico extra, refuerzo o supernumerario", "Programas académicos y de formación orquestal", "Arreglos, transcripciones, gestión orquestal y circulación internacional"],
         competencias=["Preparación de audición (incluida la audición a ciegas) y repertorio de orquesta", "Versatilidad de formatos", "Idiomas para academias y convocatorias en el exterior"],
         ojo="Las plazas estables son limitadas y muy disputadas."),
    dict(id="audiovisual", nombre="Audiovisual", hoy=None, estado="Emergente",
         porque="Productoras, canales y plataformas demandan cada vez más música original y diseño sonoro, con la expansión de series, cine, documentales y streaming producidos o grabados en Colombia.",
         oportunidades=["Composición para imagen y arreglos", "Grabación, mezcla y diseño sonoro", "Supervisión y musicalización de proyectos audiovisuales"],
         competencias=["Herramientas de producción y posproducción", "Trabajo con briefs narrativos y entregas exigentes", "Portafolio audiovisual"],
         ojo="Poco presente en las trayectorias registradas: es un campo a desarrollar."),
    dict(id="videojuegos", nombre="Videojuegos", hoy=None, estado="Emergente",
         porque="Campo en expansión para la música interactiva: los videojuegos requieren composiciones, loops, transiciones dinámicas y paisajes sonoros que responden al jugador; da acceso a un mercado global.",
         oportunidades=["Composición para videojuegos", "Diseño sonoro e implementación de audio interactivo", "Licenciamiento de catálogos musicales"],
         competencias=["Narrativa interactiva y trabajo con desarrolladores", "Modelos de licenciamiento", "Producción y tecnología de sonido"],
         ojo="Poco presente en las trayectorias registradas: es un campo a desarrollar."),
    dict(id="musicoterapia", nombre="Musicoterapia y bienestar", hoy=None, estado="Emergente",
         porque="Conecta la práctica musical con la salud, el acompañamiento terapéutico y el bienestar integral; tiene creciente reconocimiento institucional y clínico.",
         oportunidades=["Formación de posgrado en musicoterapia", "Proyectos de bienestar y acompañamiento comunitario", "Equipos interdisciplinarios con salud y psicología"],
         competencias=["Formación complementaria (especialización o maestría)", "Trabajo con profesionales de la salud", "Empatía y sensibilidad musical"],
         ojo="El ejercicio clínico exige posgrado especializado y habilitación profesional."),
    dict(id="produccion", nombre="Producción musical, estudios y sellos discográficos", hoy="Industria musical y de entretenimiento", estado="En crecimiento",
         porque="Medellín se consolida como nodo exportador de música en América Latina; el ecosistema de músicas populares y comerciales (urbano, electrónico, popular) tiene una demanda dinámica y creciente, mientras orquestas y academia ofrecen plazas acotadas.",
         oportunidades=["Composición comercial, arreglos y dirección musical de espectáculos", "Ingeniería de mezcla, producción de beats y diseño sonoro", "A&R, mercadeo musical y gestión de catálogos, regalías y derechos"],
         competencias=["Producción y tecnología de sonido", "Derechos de autor y gestión de derechos", "Criterio técnico y empresarial"],
         ojo="Algunos roles (A&R, regalías) requieren formación específica adicional."),
]
# Orden de presentación: producción musical en tercer lugar, entre gestión cultural y orquestas
ORDEN = ["educacion", "eventos", "produccion", "orquestas", "audiovisual", "videojuegos", "musicoterapia"]
SECTORES.sort(key=lambda s: ORDEN.index(s["id"]))
SEC_POR_NOMBRE = {s["nombre"]: s for s in SECTORES}


# ---------------------------------------------------------------- oportunidad por tipo de organización
def oportunidad(sector, tipo, org):
    t, o = sl(tipo), sl(org)
    if sector == "educacion":
        if "financia" in t or "convocatorias" in t:
            return "Financia proyectos y estímulos: la oportunidad está en formular y ejecutar proyectos para sus convocatorias."
        if "universidad" in t or "conservatorio" in t:
            return "Docencia, dirección de agrupaciones y coordinación académica."
        if "artes para la paz" in o:
            return "Programas de formación artística en colegios y territorios."
        return "Docencia en programas de iniciación, dirección de agrupaciones formativas y coordinación de proyectos educativos."
    if sector == "eventos":
        if "ticketera" in t:
            return "Coordinación operativa y programación de eventos, con perfiles que entienden el lenguaje musical."
        if "escenario" in t:
            return "Coordinación operativa y producción de montajes de conciertos."
        if "caja de compensacion" in t:
            return "Gestión cultural, programación y producción en centros culturales."
        if "mercado cultural" in t:
            return "Circulación, gestión de catálogos y relación con la industria musical."
        if "festival" in t or "evento de ciudad" in t:
            return "Curaduría, programación y producción técnica de festivales; circulación para artistas."
        return "Producción técnica y logística de espectáculos, programación artística y gestión de artistas."
    if sector == "orquestas":
        return "Audiciones para plazas o como músico extra, programas de formación orquestal, arreglos y gestión orquestal."
    if sector == "audiovisual":
        if "videoclip" in t:
            return "Producción musical y audiovisual de videoclips y contenido musical."
        if "streaming" in t:
            return "Música original, supervisión y musicalización para producciones grabadas en Colombia."
        return "Composición para imagen, arreglos, grabación, mezcla y musicalización."
    if sector == "videojuegos":
        if "inversionista" in t:
            return "Inversionista del ecosistema: no es un empleador directo de músicos."
        if "biblioteca" in t or "licenciamiento" in t:
            return "Licenciamiento de catálogos y música de biblioteca."
        if "cliente" in t:
            return "Proyectos de música y audio por encargo, a través de estudios colombianos."
        return "Composición para videojuegos, diseño sonoro e implementación de audio interactivo."
    if sector == "musicoterapia":
        if "posgrado" in t:
            return "Formación de posgrado que habilita el ejercicio clínico de la musicoterapia."
        if "hospital" in t or "clinica" in t:
            return "Musicoterapia clínica (requiere posgrado y habilitación) en equipos de salud."
        return "Proyectos de bienestar, acompañamiento comunitario y trabajo interdisciplinario."
    if sector == "produccion":
        if "publico" in t or "programa" in t:
            return "Estudio público y programa de desarrollo artístico: producción y acompañamiento a artistas."
        if "beats" in t or ("estudio" in t and "sello" not in t):
            return "Ingeniería de mezcla, producción de beats, grabación y diseño sonoro."
        return "A&R, producción y arreglos, gestión de catálogos, regalías y derechos."
    return ""


# Evidencia puntual del informe (tabla «Organizaciones a monitorear», marco normativo y notas)
EVIDENCIA = [
    ("red de musicas", "Demanda por proyectos recurrente (Red de Músicas y Banco de Formadores), según el informe."),
    ("icpa", "Demanda por proyectos recurrente (La Nave y estímulos), según el informe."),
    ("comfama", "Avisos de empleo fechados y con sueldo; acepta perfiles de gestión cultural, artes escénicas, producción de eventos o ingeniería de sonido."),
    ("orquesta filarmonica de bogota", "Demanda comprobada y recurrente: vacantes y banco de supernumerarios."),
    ("orquesta filarmonica de cali", "Demanda comprobada y recurrente: convocatorias de supernumerarios."),
    ("orquesta sinfonica de cartagena", "Demanda comprobada y recurrente, según el informe."),
    ("filarmed", "Ojo: no se halló convocatoria entre 2021 y 2026."),
    ("filarmonica de santiago", "Bases de convocatoria accesibles a un colombiano."),
    ("sao paulo", "Bases de convocatoria accesibles a un colombiano."),
    ("mincultura", "Financia programas como Orquestas Vivas y convocatorias; no contrata directamente a los músicos."),
    ("festival altavoz", "Convocatoria pública anual de bandas de la Alcaldía de Medellín."),
    ("medellin music lab", "Programa público de la Alcaldía de Medellín."),
    ("artes para la paz", "Ley Artes al Aula y SINEFAC impulsan la formación artística escolar (reglamentación pendiente en parte)."),
]
LEY_SECTOR = {"eventos": "Ley 1493 de 2011: la contribución sobre la boletería financia convocatorias culturales municipales.",
              "orquestas": "Ley 2615 de 2026 (Ley de la música): crea un fondo para el sector, aún sin reglamentar.",
              "audiovisual": "Ley 814 de 2003 y Decreto 0876 de 2026: incentivo tributario al cine; la música entra en la producción.",
              "videojuegos": "Ley 2507 de 2025: reconoce los deportes electrónicos; reglamentación en proyecto."}


def ambito(lugar):
    l = sl(lugar)
    if any(k in l for k in ("medellin", "envigado", "antioquia")):
        return "Medellín y Antioquia"
    if "colombia" not in l or l.startswith(("estados unidos", "mexico", "internacional")):
        return "Internacional"
    return "Resto de Colombia"


emp = pd.read_excel(args.empresas, sheet_name="Empresas").fillna("")
filas = []
for r in emp.itertuples(index=False):
    sector_nom, org, lugar, tipo = [str(x).strip() for x in r]
    s = SEC_POR_NOMBRE[sector_nom]
    ev = next((t for k, t in EVIDENCIA if k in sl(org)), "")
    filas.append({"organizacion": org, "sector": s["id"], "lugar": lugar, "ambito": ambito(lugar), "tipo": tipo,
                  "oportunidad": oportunidad(s["id"], tipo, org), "porque": s["porque"], "evidencia": ev,
                  "norma": LEY_SECTOR.get(s["id"], "")})

filas.sort(key=lambda f: ORDEN.index(f["sector"]))   # lista de organizaciones en el mismo orden de sectores (estable dentro de cada sector)

LEYES = [
    {"ley": "Ley 2615 de 2026, Ley de la música", "sector": "Orquestas, educación y eventos en vivo", "que": "Crea el Fondo Cuenta Especial del Sector de la Música (mínimo 40 % para artistas no masivos) y el Consejo Nacional de Música", "estado": "Vigente desde el 29 jul 2026; sin reglamentar"},
    {"ley": "Ley 1493 de 2011, espectáculos públicos", "sector": "Eventos en vivo y gestión cultural", "que": "Contribución sobre la boletería que se gira al municipio para fines culturales", "estado": "Vigente"},
    {"ley": "Ley 397 de 1997, Ley General de Cultura", "sector": "Todos", "que": "Base legal de los estímulos y del sistema de cultura", "estado": "Vigente, con reformas"},
    {"ley": "Ley 2294 de 2023 (art. 188) y Decreto 458 de 2024", "sector": "Educación musical", "que": "Crean y reglamentan el SINEFAC", "estado": "Vigente"},
    {"ley": "Ley 2555 de 2025, Artes al Aula", "sector": "Educación musical", "que": "Ordena formar docentes en herramientas de artes; no ordena contratarlos", "estado": "Reglamentación pendiente"},
    {"ley": "Ley 814 de 2003 y Decreto 0876 de 2026", "sector": "Audiovisual", "que": "Incentivo tributario para quien invierte en cine; la música entra como parte de la producción", "estado": "Vigente"},
    {"ley": "Ley 1834 de 2017, Ley Naranja", "sector": "Audiovisual y otras industrias creativas", "que": "Política para las industrias creativas; no abre cupos de empleo", "estado": "Vigente"},
    {"ley": "Ley 2507 de 2025, eSports", "sector": "Videojuegos", "que": "Reconoce los deportes electrónicos como actividad deportiva", "estado": "Vigente; reglamentación en proyecto"},
]
MERCADOS = [
    {"mercado": "Chile, Brasil, México", "lectura": "Los más accesibles según las bases de convocatoria."},
    {"mercado": "Argentina, Costa Rica", "lectura": "Demanda comprobada; permiso de trabajo por confirmar."},
    {"mercado": "Europa", "lectura": "La Chancenkarte alemana permite buscar trabajo hasta 12 meses; exige medios de vida y planificación financiera."},
    {"mercado": "Reino Unido", "lectura": "La vía Global Talent exige aval del Arts Council England; la alternativa necesita empleador autorizado."},
    {"mercado": "Estados Unidos", "lectura": "Casi todas las convocatorias piden autorización de trabajo; la visa O-1B pide reconocimiento sostenido."},
]
for s in SECTORES:
    s["organizaciones"] = sum(1 for f in filas if f["sector"] == s["id"])
salida = {"generado": time.strftime("%Y-%m-%dT%H:%M:%S"),
          "fuente": "Informe «Mercado laboral para egresados de Música EAFIT» (fuentes consultadas hasta el 23 de noviembre de 2026) y mapeo de organizaciones del sector musical.",
          "sectores": SECTORES, "empresas": filas, "leyes": LEYES, "mercados": MERCADOS}
args.salida.write_text("// Generado por _build_prospectiva.py — no editar a mano.\nconst PROSPECTIVA = " + json.dumps(salida, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
print(len(filas), "organizaciones ->", args.salida)
for s in SECTORES:
    print(f"  {s['nombre']:52s} {s['organizaciones']}")
print({a: sum(1 for f in filas if f["ambito"] == a) for a in ("Medellín y Antioquia", "Resto de Colombia", "Internacional")})
print("con evidencia puntual:", [f["organizacion"][:30] for f in filas if f["evidencia"]])
