# Trayectorias de graduados de Música — EAFIT

Visualizaciones interactivas (JavaScript + SVG, sin dependencias ni servidor) de las trayectorias laborales de los graduados del pregrado en Música.

| Página | Qué muestra |
|---|---|
| `index.html` | Portada con las tres visualizaciones |
| `sectores.html` | Torta de sectores del empleador (por cohorte de grado; experiencias o graduados). Al elegir un sector, la lista de empleadores aparece a un lado |
| `cargos.html` | Pestaña 1: grupos de cargos (tipo de actividad) con el detalle de cargos específicos a un lado. Pestaña 2 (`#cargos`): un gráfico por grupo con sus cargos |

Se abre directamente `index.html` en el navegador (o con GitHub Pages).

## Datos

`datos/musica_datos.js` contiene **solo datos agregados** (conteos). Se genera con `_build_data.py` a partir de la base consolidada
(`07_base_completa.xlsx`), que contiene datos personales y **no se publica**.

- Universo: experiencias con identidad confirmada, posteriores al grado o sin fecha, deduplicadas por experiencia.
- Los cargos «no reportados» o de actividad no determinada no se detallan.
- Protección de datos (Ley 1581 de 2012): una organización o un cargo aparece individualmente solo si lo comparten 2 o más graduados distintos; el resto se agrupa en «Otros».
- Las frecuencias describen los registros encontrados (web, SECOP, PILA, Comfama y encuesta), no el mercado laboral completo.

Regenerar: `py _build_data.py --base ruta/a/07_base_completa.xlsx`.

## Estructura

```
index.html · sectores.html · cargos.html
assets/   estilos.css · comun.js · sectores.js · cargos.js
datos/    musica_datos.js
_build_data.py
```
