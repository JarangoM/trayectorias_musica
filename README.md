# Trayectorias de graduados de Música — EAFIT

Visualizaciones interactivas (JavaScript + SVG, sin dependencias ni servidor) de las trayectorias laborales de los graduados del pregrado en Música.

| Página | Qué muestra |
|---|---|
| `index.html` | Observatorio (tablero): resumen ejecutivo, caracterización general, intervalos de graduación por género, sectores, campos funcionales, tipos de cargos y principales empleadores; filtro por cohorte |
| `sectores.html` | Barras de graduados y experiencias por sector del empleador (por cohorte de grado). A un lado se ve el top de empleadores en general (con el color del sector principal de cada organización); al hacer clic en la barra de un sector aparece la lista de sus empleadores |
| `cargos.html` | Pestaña 1: grupos de cargos (tipo de actividad) con el top de cargos general a un lado (y los cargos del grupo al hacer clic en su barra). Pestaña 2 (`#cargos`): un gráfico por grupo con sus cargos |

Se abre directamente `index.html` en el navegador (o con GitHub Pages).

## Datos

`datos/musica_datos.js` contiene **solo datos agregados** (conteos). Se genera con `_build_data.py` a partir de la base consolidada
(`07_base_completa.xlsx`), que contiene datos personales y **no se publica**.

- Universo: experiencias con identidad confirmada, posteriores al grado o sin fecha, deduplicadas por experiencia.
- Los cargos «no reportados» o de actividad no determinada no se detallan.
- Protección de datos (Ley 1581 de 2012): una organización o un cargo aparece individualmente solo si lo comparten 2 o más graduados distintos; el resto se agrupa en «Otros».
- Excepción: en «Actividad no musical» se listan todas las ocupaciones (sin empleador ni nombres).
- Para la visualización, el Municipio de Copacabana se cuenta en «Gestión y política cultural (pública)» y Cantoalegre en «Educación».
- Las frecuencias describen los registros encontrados (web, SECOP, PILA, Comfama y encuesta), no el mercado laboral completo.

Regenerar: `py _build_data.py --base ruta/a/07_base_completa.xlsx`.

## Estructura

```
index.html · sectores.html · cargos.html
assets/   estilos.css · comun.js · sectores.js · cargos.js
datos/    musica_datos.js
_build_data.py
```
