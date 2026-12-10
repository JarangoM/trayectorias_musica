// Observatorio de trayectorias — Música (EAFIT). Vanilla JS + SVG, sin dependencias. Lee MUSICA_DATA (solo agregados).
(function () {
  "use strict";
  const D = MUSICA_DATA, C = D.caracterizacion, NS = "http://www.w3.org/2000/svg";
  const $ = (id) => document.getElementById(id);
  const f = (n) => Number(n).toLocaleString("es-CO");
  const pc = (n, t, d = 1) => (t ? ((100 * n) / t).toFixed(d).replace(".", ",") + " %" : "—");
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const estado = { coh: "todas", unidad: "grad", orden: "desc", nd: false, selSec: null, todosEmp: false, selGrupo: null, todosCar: false };

  // paleta azul institucional (consistente en todas las vistas)
  const COL_SECTOR = { "Educación": "#0b2559", "Orquestas y agrupaciones": "#1b5fb4", "Gestión y política cultural (pública)": "#4a90db", "Industria musical y de entretenimiento": "#8dbbec",
    "Sector público no cultural": "#b9d4f1", "Otros sectores": "#6b7f9e", "No determinado": "#c5cedc" };
  const COL_GRUPO = { musical_docencia: "#0b2559", musical_creacion_interpretacion: "#1b5fb4", musical_direccion: "#4a90db", musical_gestion: "#8dbbec", musical_investigacion: "#b9d4f1",
    no_musical: "#6b7f9e", no_determinado: "#c5cedc" };
  const NOM_GRUPO = Object.fromEntries(D.grupos.map((g) => [g.id, g.nombre]));
  const VINCULO = { empleo_remunerado: "Empleo con vinculación laboral", contrato_prestacion_servicios: "Contrato de prestación de servicios", actividad_artistica_documentada: "Actividad artística documentada",
    participacion_proyecto: "Participación en proyectos", independiente_cotizante: "Independiente cotizante", cargo_institucional: "Cargo institucional", actividad_independiente: "Actividad independiente", "(sin dato)": "Sin dato de vinculación" };
  const FUENTE = { administrativa: "Registros administrativos", web: "Información pública en la web", encuesta: "Encuesta a graduados" };
  const colS = (s) => COL_SECTOR[s] || "#6b7f9e";

  // ── utilidades de gráficos ──
  const sv = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a || {}) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const tip = $("tooltip");
  const showTip = (h, ev) => { tip.innerHTML = h; tip.style.display = "block"; let x = ev.clientX + 14, y = ev.clientY + 14; if (x + tip.offsetWidth + 8 > innerWidth) x = ev.clientX - tip.offsetWidth - 14; if (y + tip.offsetHeight + 8 > innerHeight) y = ev.clientY - tip.offsetHeight - 14; tip.style.left = Math.max(4, x) + "px"; tip.style.top = Math.max(4, y) + "px"; };
  const hideTip = () => { tip.style.display = "none"; };
  const conTip = (el, h) => { el.addEventListener("mousemove", (e) => showTip(h, e)); el.addEventListener("mouseleave", hideTip); };

  // barras horizontales: filas [{n, v, color, txt?, tip}]; ancho relativo al máximo (o a `tope`)
  function hbars(id, filas, tope, op) {
    op = op || {};
    const c = $(id), max = tope || Math.max(1, ...filas.map((r) => r.v));
    c.innerHTML = '<div class="hb"></div>';
    const cont = c.firstChild;
    if (op.sel) cont.classList.add("hay-sel");
    filas.forEach((r) => {
      const fila = document.createElement("div"); fila.className = "f" + (op.onClick ? " clic" : "") + (op.sel && op.sel === r.id ? " sel" : "");
      fila.innerHTML = `<div class="n">${esc(r.n)}</div><div class="p"><i style="width:${(100 * r.v) / max}%;background:${r.color}"></i></div><div class="v">${r.txt != null ? r.txt : f(r.v)}</div>`;
      if (r.tip) conTip(fila, r.tip);
      if (op.onClick) { fila.tabIndex = 0; fila.setAttribute("role", "button"); fila.addEventListener("click", () => { hideTip(); op.onClick(r.id); }); fila.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); op.onClick(r.id); } }); }
      cont.appendChild(fila);
    });
  }
  const ordenar = (l, val, nom) => { const o = estado.orden, x = l.slice(); if (o === "alfa") x.sort((a, b) => nom(a).localeCompare(nom(b), "es")); else x.sort((a, b) => (o === "asc" ? val(a) - val(b) : val(b) - val(a)) || nom(a).localeCompare(nom(b), "es")); return x; };
  const chips = (id, opts, val, cb) => { const c = $(id); c.innerHTML = ""; opts.forEach((o) => { const b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.textContent = o.label; b.setAttribute("aria-pressed", String(o.id === val)); b.addEventListener("click", () => cb(o.id)); c.appendChild(b); }); };
  const UNI = [{ id: "grad", label: "Graduados" }, { id: "exp", label: "Experiencias" }];
  const fv = (n, t) => f(n) + " · " + pc(n, t, 0);

  function punto(cx, cy, r, ang) { const a = ((ang - 90) * Math.PI) / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; }
  function arco(cx, cy, r0, r1, a0, a1) {
    if (a1 - a0 >= 359.99) { const m = a0 + 180; return arco(cx, cy, r0, r1, a0, m - 0.01) + " " + arco(cx, cy, r0, r1, m, a0 + 359.98); }
    const [x0, y0] = punto(cx, cy, r1, a0), [x1, y1] = punto(cx, cy, r1, a1), [x2, y2] = punto(cx, cy, r0, a1), [x3, y3] = punto(cx, cy, r0, a0), g = a1 - a0 > 180 ? 1 : 0;
    return `M${x0},${y0} A${r1},${r1} 0 ${g} 1 ${x1},${y1} L${x2},${y2} A${r0},${r0} 0 ${g} 0 ${x3},${y3} Z`;
  }
  // donut + leyenda. items [{n, v, color}], centro [valor, rótulo]
  function donut(id, items, centro, tam = 170) {
    const c = $(id), total = items.reduce((s, i) => s + i.v, 0), r1 = tam / 2 - 4, r0 = r1 * 0.62, k = tam / 2;
    c.innerHTML = "";
    const svg = sv("svg", { width: tam, height: tam, viewBox: `0 0 ${tam} ${tam}`, role: "img", "aria-label": centro[1] });
    let ang = 0;
    items.forEach((it) => {
      if (!it.v) return;
      const a1 = ang + (it.v / total) * 360;
      const p = sv("path", { d: arco(k, k, r0, r1, ang, a1), fill: it.color, stroke: "#fff", "stroke-width": 2, class: "rebanada" }, svg);
      conTip(p, `<strong>${esc(it.n)}</strong><br>${f(it.v)} · ${pc(it.v, total)}`);
      ang = a1;
    });
    sv("text", { x: k, y: k + 6, class: "cv" }, svg).textContent = centro[0];
    sv("text", { x: k, y: k + 24, class: "cr" }, svg).textContent = centro[1];
    c.appendChild(svg);
    const ley = document.createElement("div"); ley.className = "leyenda";
    ley.innerHTML = items.map((i) => `<div class="it"><span class="sw" style="background:${i.color}"></span><span>${esc(i.n)}</span><b>${pc(i.v, total)}</b></div>`).join("");
    c.appendChild(ley);
  }

  // ── datos de la vista ──
  const SD = () => D.sector_datos[estado.coh], CD = () => D.cargo_datos[estado.coh], CA = () => C[estado.coh];
  const sectoresOrd = () => SD().items.slice().sort((a, b) => b.grad - a.grad);
  const gruposOrd = () => CD().items.filter((g) => g.grupo !== "no_determinado").sort((a, b) => b.grad - a.grad);

  // ── KPIs ──
  const ICO = {
    gente: '<svg viewBox="0 0 48 48" fill="#1b5fb4"><circle cx="17" cy="15" r="7"/><path d="M3 40c0-8 6-13 14-13s14 5 14 13z"/><circle cx="34" cy="17" r="5.5" opacity=".6"/><path d="M33 28c8 0 13 4 13 12H34c0-5-1-9-4-12z" opacity=".6"/></svg>',
    cal: '<svg viewBox="0 0 48 48" fill="none" stroke="#1b5fb4" stroke-width="3"><rect x="6" y="9" width="36" height="32" rx="5"/><path d="M6 19h36M15 5v8M33 5v8"/><circle cx="16" cy="28" r="2" fill="#1b5fb4"/><circle cx="24" cy="28" r="2" fill="#1b5fb4"/><circle cx="32" cy="28" r="2" fill="#1b5fb4"/></svg>',
    capas: '<svg viewBox="0 0 48 48" fill="none" stroke="#1b5fb4" stroke-width="3" stroke-linejoin="round"><path d="M24 6 42 15 24 24 6 15z"/><path d="m6 23 18 9 18-9M6 31l18 9 18-9"/></svg>',
    barras: '<svg viewBox="0 0 48 48" fill="#1b5fb4"><rect x="6" y="26" width="9" height="16" rx="2"/><rect x="19" y="14" width="9" height="28" rx="2" opacity=".75"/><rect x="32" y="6" width="9" height="36" rx="2" opacity=".5"/></svg>',
  };
  function kpis() {
    const a = CA(), campos = gruposOrd().filter((g) => g.grupo !== "no_musical").length, sect = sectoresOrd().filter((s) => s.sector !== "No determinado").length;
    const per = estado.coh === "todas" ? "2002 – 2026" : estado.coh.replace("-", " – ");
    $("kpis").innerHTML = [
      [ICO.gente, f(a.graduados), "Graduados en el listado"],
      [ICO.cal, f(a.con_experiencia), `Con experiencia laboral registrada (${pc(a.con_experiencia, a.graduados, 0)})`],
      [ICO.capas, String(sect), "Sectores económicos de inserción"],
      [ICO.barras, String(campos), "Campos funcionales de desempeño"],
    ].map(([i, n, t]) => `<div class="kpi">${i}<div><b>${n}</b><span>${t}</span></div></div>`).join("");
    $("periodo-lateral").textContent = per;
  }

  // ── resumen ──
  function resumen() {
    const a = CA(), g = gruposOrd(), s = sectoresOrd(), emp = SD().general.empleadores[0];
    const per = estado.coh === "todas" ? "2002–2026" : estado.coh;
    $("resumen-txt").textContent = `Caracterizamos la trayectoria laboral de ${f(a.con_experiencia)} graduados de Música con experiencia registrada (de ${f(a.graduados)} del listado, cohortes ${per}), identificando los campos de desempeño, los sectores de inserción, los cargos más frecuentes y los principales empleadores. La información proviene de registros administrativos, la web y una encuesta.`;
    const tot = SD().total.grad;
    hbars("res-campos", g.filter((x) => x.grupo !== "no_musical").slice(0, 5).map((x) => ({ n: NOM_GRUPO[x.grupo], v: x.grad, color: COL_GRUPO[x.grupo], txt: pc(x.grad, tot), tip: `<strong>${esc(NOM_GRUPO[x.grupo])}</strong><br>${f(x.grad)} graduados · ${f(x.exp)} experiencias` })), tot);
    donut("res-sectores", s.filter((x) => x.sector !== "No determinado").map((x) => ({ n: x.sector, v: x.grad, color: colS(x.sector) })), [f(tot), "graduados"], 150);
    const ndr = s.find((x) => x.sector === "No determinado");
    $("res-sec-nota").textContent = ndr ? `No se incluye «No determinado» (${f(ndr.grad)} graduados, sin sector identificable). «Otros sectores» son empleadores no musicales ni culturales. Detalle en la sección Sectores económicos.` : "";
    evolucion();
    const top = s[0], docs = g[0], ext = a.ubicacion.exterior;
    $("hallazgos").innerHTML = [
      `<strong>${pc(top.grad, tot)}</strong> de los graduados con experiencia ha trabajado en <strong>${esc(top.sector)}</strong>, el sector que más graduados absorbe.`,
      `<strong>${esc(NOM_GRUPO[docs.grupo])}</strong> es el campo funcional más frecuente (${pc(docs.grad, tot)} de los graduados).`,
      emp ? `<strong>${esc(emp.nombre)}</strong> es el principal empleador: ${f(emp.grad)} graduados (${pc(emp.grad, tot)}).` : "",
      `<strong>${f(ext)}</strong> graduados (${pc(ext, tot)}) registran experiencia fuera de Colombia.`,
      `Una misma persona suele combinar actividades: los porcentajes por sector o campo no suman 100 %.`,
    ].filter(Boolean).map((x) => `<li>${x}</li>`).join("");
  }

  function evolucion() {
    const cs = D.cohortes.filter((c) => c.id !== "todas").map((c) => c.id);
    const series = ["Educación", "Orquestas y agrupaciones", "Gestión y política cultural (pública)", "Industria musical y de entretenimiento"];
    const W = 600, H = 250, m = { l: 40, r: 30, t: 12, b: 34 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
    const val = (s, c) => { const it = D.sector_datos[c].items.find((x) => x.sector === s); return it ? (100 * it.grad) / D.sector_datos[c].total.grad : 0; };
    const max = Math.max(20, Math.ceil(Math.max(...series.flatMap((s) => cs.map((c) => val(s, c)))) / 10) * 10);
    const c = $("evolucion"); c.innerHTML = "";
    const svg = sv("svg", { viewBox: `0 0 ${W} ${H}`, width: "100%", role: "img", "aria-label": "Evolución de la inserción por sector y cohorte" }, c);
    const X = (i) => m.l + (iw * i) / (cs.length - 1), Y = (v) => m.t + ih - (ih * v) / max;
    for (let v = 0; v <= max; v += 10) { sv("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), stroke: "#e1ebf8" }, svg); sv("text", { x: m.l - 6, y: Y(v) + 4, "text-anchor": "end", "font-size": 11, fill: "#56637d" }, svg).textContent = v + " %"; }
    cs.forEach((k, i) => { sv("text", { x: X(i), y: H - 10, "text-anchor": "middle", "font-size": 11, fill: "#14213d" }, svg).textContent = k; });
    series.forEach((s) => {
      const col = colS(s), pts = cs.map((k, i) => [X(i), Y(val(s, k)), val(s, k), k]);
      sv("polyline", { points: pts.map((p) => p[0] + "," + p[1]).join(" "), fill: "none", stroke: col, "stroke-width": 2.5 }, svg);
      pts.forEach((p) => { const o = sv("circle", { cx: p[0], cy: p[1], r: 4.5, fill: col, stroke: "#fff", "stroke-width": 1.5 }, svg); conTip(o, `<strong>${esc(s)}</strong><br>Cohorte ${p[3]}: ${p[2].toFixed(1).replace(".", ",")} % de los graduados`); });
    });
    const ley = document.createElement("div"); ley.className = "leyenda"; ley.style.cssText = "grid-template-columns:repeat(auto-fit,minmax(190px,1fr));margin-top:8px";
    ley.innerHTML = series.map((s) => `<div class="it"><span class="sw" style="background:${colS(s)}"></span><span>${esc(s)}</span><b></b></div>`).join("");
    c.appendChild(ley);
  }

  // ── caracterización ──
  function caracterizacion() {
    const a = CA(), mh = a.hombres + a.mujeres;
    donut("c-genero", [{ n: "Hombres", v: a.hombres, color: "#0b2559" }, { n: "Mujeres", v: a.mujeres, color: "#8dbbec" }], [f(a.graduados), "graduados"], 150);
    $("c-genero-nota").textContent = a.sin_dato ? `${f(a.sin_dato)} graduado sin dato de género no se grafica.` : "";
    const sin = a.graduados - a.con_experiencia;
    hbars("c-cobertura", [
      { n: "Con experiencia registrada", v: a.con_experiencia, color: "#1b5fb4", txt: pc(a.con_experiencia, a.graduados, 0), tip: `${f(a.con_experiencia)} de ${f(a.graduados)} graduados` },
      { n: "Sin registro", v: sin, color: "#c5cedc", txt: pc(sin, a.graduados, 0), tip: `${f(sin)} de ${f(a.graduados)} graduados` },
      { n: "Hombres con registro", v: a.con_exp_hombres, color: "#0b2559", txt: pc(a.con_exp_hombres, a.hombres, 0), tip: `${f(a.con_exp_hombres)} de ${f(a.hombres)} hombres` },
      { n: "Mujeres con registro", v: a.con_exp_mujeres, color: "#8dbbec", txt: pc(a.con_exp_mujeres, a.mujeres, 0), tip: `${f(a.con_exp_mujeres)} de ${f(a.mujeres)} mujeres` },
    ], a.graduados);
    const u = a.ubicacion;
    hbars("c-ubicacion", [{ n: "En Colombia", v: u.colombia, color: "#1b5fb4", txt: pc(u.colombia, a.con_experiencia, 0) }, { n: "Fuera de Colombia", v: u.exterior, color: "#8dbbec", txt: pc(u.exterior, a.con_experiencia, 0) }]
      .concat(u.ciudades.slice(0, 4).map((c) => ({ n: c.ciudad, v: c.graduados, color: "#6b7f9e", txt: f(c.graduados) }))), a.con_experiencia);
    hbars("c-vinculo", Object.entries(a.vinculo).map(([k, v]) => ({ n: VINCULO[k] || k, v, color: k === "(sin dato)" ? "#c5cedc" : "#1b5fb4", txt: f(v) + " · " + pc(v, a.con_experiencia, 0) })), a.con_experiencia);
    hbars("c-fuentes", Object.entries(a.fuentes).map(([k, v]) => ({ n: FUENTE[k] || k, v, color: "#4a90db", txt: f(v) + " · " + pc(v, a.con_experiencia, 0) })), a.con_experiencia);
  }

  // ── intervalos (columnas apiladas, como el gráfico de la universidad) ──
  function intervalos() {
    const I = C.grados_intervalos, P = C.intervalos, W = 660, H = 330, m = { l: 46, r: 12, t: 16, b: 58 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
    const max = Math.ceil(Math.max(...I.map((x) => x.grados)) / 40) * 40, Y = (v) => m.t + ih - (ih * v) / max, bw = Math.min(90, iw / I.length - 50);
    const c = $("int-chart"); c.innerHTML = "";
    const svg = sv("svg", { viewBox: `0 0 ${W} ${H}`, width: "100%", role: "img", "aria-label": "Personas graduadas por intervalos, hombres y mujeres" }, c);
    for (let v = 0; v <= max; v += 40) { sv("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), stroke: "#e1ebf8" }, svg); sv("text", { x: m.l - 6, y: Y(v) + 4, "text-anchor": "end", "font-size": 11, fill: "#56637d" }, svg).textContent = v; }
    sv("text", { transform: `translate(13 ${m.t + ih / 2}) rotate(-90)`, "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: "#14213d" }, svg).textContent = "Estudiantes graduados";
    I.forEach((x, i) => {
      const cx = m.l + (iw * (i + 0.5)) / I.length, h = x.hombres, mu = x.mujeres;
      const r1 = sv("rect", { x: cx - bw / 2, y: Y(h), width: bw, height: Y(0) - Y(h), fill: "#0b2559" }, svg);
      const r2 = sv("rect", { x: cx - bw / 2, y: Y(h + mu), width: bw, height: Y(h) - Y(h + mu), fill: "#8dbbec" }, svg);
      sv("text", { x: cx, y: (Y(0) + Y(h)) / 2 + 4, "text-anchor": "middle", "font-size": 13, fill: "#fff" }, svg).textContent = h;
      sv("text", { x: cx, y: (Y(h) + Y(h + mu)) / 2 + 4, "text-anchor": "middle", "font-size": 13, fill: "#0b2559" }, svg).textContent = mu;
      sv("text", { x: cx, y: Y(h + mu) - 6, "text-anchor": "middle", "font-size": 11, "font-weight": 700, fill: "#56637d" }, svg).textContent = f(x.grados);
      sv("text", { x: cx, y: H - 30, "text-anchor": "middle", "font-size": 12, fill: "#14213d" }, svg).textContent = x.intervalo;
      const tp = `<strong>${esc(x.intervalo)}</strong><br>${f(x.grados)} grados<br>Hombres: ${f(h)} · Mujeres: ${f(mu)}`;
      [r1, r2].forEach((r) => conTip(r, tp));
    });
    sv("text", { x: m.l + iw / 2, y: H - 10, "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: "#14213d" }, svg).textContent = "Intervalos de graduación";
    const ley = document.createElement("div"); ley.className = "leyenda"; ley.style.cssText = "grid-template-columns:repeat(2,auto);justify-content:center;gap:22px;margin-top:6px";
    ley.innerHTML = '<div class="it"><span class="sw" style="background:#0b2559"></span><span>Hombres</span><b></b></div><div class="it"><span class="sw" style="background:#8dbbec"></span><span>Mujeres</span><b></b></div>';
    c.appendChild(ley);
    const tot = I.reduce((t, x) => t + x.grados, 0);
    $("int-nota").textContent = `Total: ${f(tot)} grados otorgados a ${f(C.todas.graduados)} personas (una persona tiene dos grados). Los intervalos agrupan semestres de grado (2002-2 a 2026-2). Fuente: base de graduados de la universidad.`;
    $("int-tabla").innerHTML = `<div class="scroll-x"><table class="tabla"><thead><tr><th>Intervalo</th><th class="num">Grados</th><th class="num">% mujeres</th><th class="num">Personas con experiencia</th><th class="num">%</th></tr></thead><tbody>` +
      I.map((x, i) => `<tr><td>${esc(x.intervalo)}</td><td class="num">${f(x.grados)}</td><td class="num">${pc(x.mujeres, x.grados, 0)}</td><td class="num">${f(P[i].con_experiencia)}</td><td class="num">${pc(P[i].con_experiencia, P[i].graduados, 0)}</td></tr>`).join("") +
      `</tbody></table></div><p class="nota">«Personas con experiencia» son graduados con algún registro laboral encontrado (sobre las personas de cada intervalo); no es una tasa de empleo. Los graduados recientes tienen menos tiempo para acumular registros.</p>`;
  }

  // ── sectores (interactivo: clic en un sector → sus empleadores) ──
  function sectores() {
    const u = estado.unidad, v = SD(), tot = v.total[u];
    let s = v.items.filter((x) => estado.nd || x.sector !== "No determinado");
    if (estado.selSec && !s.some((x) => x.sector === estado.selSec)) estado.selSec = null;
    s = ordenar(s, (x) => x[u], (x) => x.sector);
    const un = u === "grad" ? "graduados" : "experiencias";
    hbars("sec-barras", s.map((x) => ({ id: x.sector, n: x.sector, v: x[u], color: colS(x.sector), txt: fv(x[u], tot), tip: `<strong>${esc(x.sector)}</strong><br>${f(x.grad)} graduados · ${f(x.exp)} experiencias` })), tot,
      { sel: estado.selSec, onClick: (id) => { estado.selSec = estado.selSec === id ? null : id; estado.todosEmp = false; sectores(); } });
    const nd = v.items.find((x) => x.sector === "No determinado"), ot = v.items.find((x) => x.sector === "Otros sectores"), n = [];
    const caja = (col, tit, x, txt) => `<div class="aclaracion" style="border-left-color:${col}"><strong>${tit}</strong> · ${f(x.grad)} graduados, ${f(x.exp)} experiencias<br>${txt}</div>`;
    if (ot) n.push(caja(colS("Otros sectores"), "Nota sobre «Otros sectores»", ot, "Reúne empleadores cuya actividad no es musical ni cultural: por ejemplo, centros de contacto, empresas de empleo temporal, plataformas de formación en línea, editoriales y comunidades religiosas, y también empleadores personas naturales. Casi todo proviene de registros de cotización (PILA), que informan el empleador pero no el cargo; por eso no se sabe qué hacía la persona. Incluye algunas categorías de cotización de Comfama que no identifican a un empleador."));
    if (nd) n.push(caja(colS("No determinado"), "Nota sobre «No determinado»", nd, "Casi por completo son aportes a seguridad social de trabajadores independientes sin empleador reportado: se sabe que hubo actividad, pero no la organización ni el sector. No significa que el trabajo no sea musical." + (estado.nd ? "" : " Esta categoría está oculta del gráfico; actívala con «Incluir No determinado».")));
    $("sec-notas").innerHTML = n.join("");
    // panel de empleadores
    const it = estado.selSec ? v.items.find((x) => x.sector === estado.selSec) : null, G = it || v.general;
    $("sec-back").hidden = !it;
    $("sec-emp-t").textContent = it ? `Empleadores — ${it.sector}` : "Top de empleadores — todos los sectores";
    $("sec-emp-s").textContent = `${f(G.exp)} experiencias · ${f(G.grad)} graduados. Organizaciones con 2 o más graduados${it ? "" : " (color = sector)"}.`;
    const lista = ordenar(G.empleadores, (x) => x[u], (x) => x.nombre), cap = 12, rec = !estado.todosEmp && lista.length > cap, mostrar = rec ? ordenar(G.empleadores, (x) => x[u], (x) => x.nombre).sort((a, b) => b[u] - a[u]).slice(0, cap) : lista;
    if (!lista.length) $("sec-emp").innerHTML = '<p class="nota">Ninguna organización de este sector tiene 2 o más graduados.</p>';
    else hbars("sec-emp", mostrar.map((x) => ({ n: x.nombre, v: x[u], color: colS(x.sector || (it && it.sector)), txt: f(x[u]), tip: `<strong>${esc(x.nombre)}</strong>${x.sector ? "<br>" + esc(x.sector) : ""}<br>${f(x.grad)} graduados · ${f(x.exp)} experiencias` })));
    const b = $("sec-todos"); b.hidden = lista.length <= cap; b.textContent = estado.todosEmp ? `Ver solo el top ${cap}` : `Ver los ${lista.length} empleadores`;
    const nn = [];
    if (G.otros_empleadores) nn.push(`Otros empleadores: ${f(G.otros_empleadores.organizaciones)} organizaciones con un solo graduado (${f(G.otros_empleadores.exp)} experiencias).`);
    if (G.sin_organizacion) nn.push(`Sin organización identificable (independientes, personas naturales o no especificada): ${f(G.sin_organizacion.exp)} experiencias.`);
    $("sec-emp-nota").textContent = nn.join(" ");
  }

  // ── lista de cargos reutilizable (campos funcionales y tipos de cargos) ──
  function listaCargos(contId, cap, todos) {
    const u = estado.unidad, sel = estado.selGrupo, it = sel ? CD().items.find((x) => x.grupo === sel) : null, base = it ? it.cargos || [] : CD().general.cargos;
    const l = ordenar(base, (x) => x[u], (x) => x.cargo), rec = !todos && l.length > cap, m = rec ? base.slice().sort((a, b) => b[u] - a[u] || a.cargo.localeCompare(b.cargo, "es")).slice(0, cap) : l;
    if (!l.length) $(contId).innerHTML = '<p class="nota">Ningún cargo de este campo lo ocupan 2 o más graduados.</p>';
    else hbars(contId, m.map((x) => ({ n: x.cargo, v: x[u], color: COL_GRUPO[x.grupo || sel], txt: f(x[u]), tip: `<strong>${esc(x.cargo)}</strong><br>${esc(NOM_GRUPO[x.grupo || sel])}<br>${f(x.grad)} graduados · ${f(x.exp)} experiencias` })));
    return { total: l.length, it };
  }

  // ── campos funcionales (interactivo: clic en un campo → sus cargos) ──
  function campos() {
    const u = estado.unidad, tot = CD().total[u];
    let g = gruposOrd();
    if (estado.selGrupo && !g.some((x) => x.grupo === estado.selGrupo)) estado.selGrupo = null;
    g = ordenar(g, (x) => x[u], (x) => NOM_GRUPO[x.grupo]);
    hbars("cam-barras", g.map((x) => ({ id: x.grupo, n: NOM_GRUPO[x.grupo], v: x[u], color: COL_GRUPO[x.grupo], txt: fv(x[u], tot), tip: `<strong>${esc(NOM_GRUPO[x.grupo])}</strong><br>${f(x.grad)} graduados · ${f(x.exp)} experiencias` })), tot,
      { sel: estado.selGrupo, onClick: (id) => { estado.selGrupo = estado.selGrupo === id ? null : id; estado.todosCar = false; campos(); cargos(); } });
    const nd = CD().items.find((x) => x.grupo === "no_determinado");
    $("cam-nota").textContent = nd ? `No se muestran ${f(nd.exp)} experiencias sin tipo de actividad determinado (por ejemplo, registros de cotización sin cargo), de ${f(nd.grad)} graduados.` : "";
    donut("cam-donut", g.map((x) => ({ n: NOM_GRUPO[x.grupo], v: x.exp, color: COL_GRUPO[x.grupo] })), [f(g.reduce((s, x) => s + x.exp, 0)), "experiencias"], 170);
    const r = listaCargos("cam-cargos", 8, false), it = r.it;
    $("cam-back").hidden = !it;
    $("cam-c-t").textContent = it ? `Cargos — ${NOM_GRUPO[it.grupo]}` : "Top cargos — todos los campos";
    $("cam-c-s").textContent = it ? `${f(it.exp)} experiencias · ${f(it.grad)} graduados. ${it.grupo === "no_musical" ? "Lista completa de ocupaciones no relacionadas con la música." : "Cargos ocupados por 2 o más graduados."}` : "El color indica el campo funcional. Cargos ocupados por 2 o más graduados.";
    $("cam-c-nota").textContent = r.total > 8 ? `Se muestran los 8 principales de ${r.total}; la lista completa está en «Tipos de cargos».` : "";
  }

  // ── tipos de cargos (filtro por campo funcional) ──
  function cargos() {
    const grupos = [{ id: "", label: "Todos los campos" }].concat(gruposOrd().map((g) => ({ id: g.grupo, label: NOM_GRUPO[g.grupo] })));
    chips("car-chips", grupos.map((x) => ({ id: x.id, label: x.label })), estado.selGrupo || "", (id) => { estado.selGrupo = id || null; estado.todosCar = false; campos(); cargos(); });
    const r = listaCargos("car-barras", 12, estado.todosCar), it = r.it;
    $("car-t").textContent = it ? `Cargos — ${NOM_GRUPO[it.grupo]}` : "Cargos más frecuentes";
    $("car-s").textContent = it ? `${f(it.exp)} experiencias · ${f(it.grad)} graduados.` : "Cargos ocupados por 2 o más graduados; el color indica el campo funcional.";
    const b = $("car-todos"); b.hidden = r.total <= 12; b.textContent = estado.todosCar ? "Ver solo el top 12" : `Ver los ${r.total} cargos`;
    const G = it || CD().general, nn = [];
    if (G.otros_cargos) nn.push(`Otros cargos: ${f(G.otros_cargos.cargos)} denominaciones con un solo graduado (${f(G.otros_cargos.exp)} experiencias).`);
    if (G.sin_cargo) nn.push(`Sin cargo determinado: ${f(G.sin_cargo.exp)} experiencias (no se grafican).`);
    $("car-nota").textContent = nn.join(" ");
    $("car-grupos").innerHTML = gruposOrd().filter((g) => g.grupo !== "no_musical" && g.cargos && g.cargos.length).map((g) =>
      `<div style="margin-bottom:12px"><div style="display:flex;gap:8px;align-items:center;font-weight:600;font-size:.88rem"><span class="pastilla" style="background:${COL_GRUPO[g.grupo]};${["musical_gestion", "musical_investigacion"].includes(g.grupo) ? "color:#0b2559" : ""}">${esc(NOM_GRUPO[g.grupo])}</span><span style="color:var(--tenue);font-weight:400">${f(g.grad)} graduados</span></div>` +
      `<div style="font-size:.84rem;color:var(--tenue);margin-top:3px">${g.cargos.slice(0, 4).map((x) => esc(x.cargo) + " (" + x.grad + ")").join(" · ")}</div></div>`).join("");
  }

  // ── empleadores y oportunidades ──
  function empleadores() {
    const e = SD().general.empleadores.slice(0, 8), tot = SD().total.grad;
    $("emp-tabla").innerHTML = `<div class="scroll-x"><table class="tabla"><thead><tr><th>Empleador</th><th>Sector</th><th class="num">Graduados</th></tr></thead><tbody>` +
      e.map((x) => `<tr><td>${esc(x.nombre)}</td><td><span class="pastilla" style="background:${colS(x.sector)};${["Industria musical y de entretenimiento", "Sector público no cultural"].includes(x.sector) ? "color:#0b2559" : ""}">${esc(x.sector)}</span></td><td class="num">${f(x.grad)}</td></tr>`).join("") + `</tbody></table></div>`;
    const s = sectoresOrd(), edu = s.find((x) => x.sector === "Educación"), gp = s.find((x) => x.sector.startsWith("Gestión")), ind = s.find((x) => x.sector.startsWith("Industria")), orq = s.find((x) => x.sector.startsWith("Orquestas"));
    const ex = CA().ubicacion.exterior, top = SD().general.empleadores[0];
    const eg = (edu ? edu.grad : 0) + (gp ? gp.grad : 0);
    $("oportunidades").innerHTML = `<p style="margin:0 0 8px">Lo que muestran las trayectorias registradas:</p><ul style="margin:0;padding-left:18px">` + [
      edu && gp ? `La demanda se concentra en <strong>educación</strong> (${pc(edu.grad, tot, 0)}) y <strong>gestión cultural pública</strong> (${pc(gp.grad, tot, 0)}): por eso la docencia y la gestión de proyectos aparecen con frecuencia en las trayectorias.` : "",
      orq ? `Las <strong>orquestas y agrupaciones</strong> emplean a ${pc(orq.grad, tot, 0)}; ${top ? "el principal empleador individual es " + esc(top.nombre) + "." : ""}` : "",
      ind ? `La <strong>industria musical</strong> es un sector menor (${pc(ind.grad, tot, 0)}) pero con presencia de trayectorias internacionales (${f(ex)} graduados con experiencia fuera de Colombia).` : "",
      `Las combinaciones son frecuentes: muchos graduados reúnen <strong>más de una actividad</strong> (docencia, interpretación, gestión o producción).`,
    ].filter(Boolean).map((x) => `<li style="margin:6px 0">${x}</li>`).join("") + `</ul>`;
  }

  // ── sectores prospectivos (informe de mercado laboral) ──
  function prospectiva() {
    if (typeof PROSPECTIVA === "undefined") return;
    const P = PROSPECTIVA, COLS = ["#0b2559", "#1b5fb4", "#4a90db", "#2f6f9f", "#6b7f9e", "#3e86d6", "#123a80"];
    $("prosp").innerHTML = P.sectores.map((s, i) => {
      const it = s.hoy ? SD().items.find((x) => x.sector === s.hoy) : null;
      const hoyTxt = it ? `Hoy: <strong>${f(it.grad)}</strong> graduados con experiencia en «${esc(s.hoy)}»` : `Hoy: ${esc(s.ojo)}`;
      const ej = P.empresas.filter((e) => e.sector === s.id).slice(0, 4).map((e) => esc(e.organizacion.replace(/\s*\(.*\)$/, ""))).join(" · ");
      return `<div class="tarjeta prosp" style="--c:${COLS[i % COLS.length]}"><span class="est">${esc(s.estado)}</span><h3>${esc(s.nombre)}</h3>
        <p class="preg" style="color:var(--texto);margin:6px 0 0">${esc(s.porque)}</p>
        <ul>${s.oportunidades.map((o) => `<li>${esc(o)}</li>`).join("")}</ul>
        <div class="hoy">${hoyTxt}</div><div class="orgs-m">Ej.: ${ej}</div><div class="esp"></div>
        <a class="boton" href="prospectiva.html?sector=${encodeURIComponent(s.id)}">Ver las ${s.organizaciones} organizaciones →</a></div>`;
    }).join("");
  }

  function dibujar() { chips("ctrl-unidad", UNI, estado.unidad, (id) => { estado.unidad = id; dibujar(); }); kpis(); resumen(); caracterizacion(); sectores(); campos(); cargos(); empleadores(); prospectiva(); }

  // ── arranque ──
  const sel = $("f-coh");
  D.cohortes.forEach((c) => { const o = document.createElement("option"); o.value = c.id; o.textContent = c.label; sel.appendChild(o); });
  sel.addEventListener("change", () => { estado.coh = sel.value; dibujar(); });
  $("f-orden").addEventListener("change", (e) => { estado.orden = e.target.value; dibujar(); });
  $("chk-nd").addEventListener("change", (e) => { estado.nd = e.target.checked; sectores(); });
  $("sec-back").addEventListener("click", () => { estado.selSec = null; estado.todosEmp = false; sectores(); });
  $("sec-todos").addEventListener("click", () => { estado.todosEmp = !estado.todosEmp; sectores(); });
  $("cam-back").addEventListener("click", () => { estado.selGrupo = null; campos(); cargos(); });
  $("car-todos").addEventListener("click", () => { estado.todosCar = !estado.todosCar; cargos(); });
  intervalos();
  dibujar();
  $("pie-dato").textContent = `Datos generados el ${D.generado.slice(0, 10)}. ${D.universo.definicion} Umbral de privacidad: organizaciones y cargos con ${D.umbral_k} o más graduados.`;

  // enlace activo del menú al desplazarse
  const links = [...document.querySelectorAll("#nav a")], secs = links.map((a) => document.querySelector(a.getAttribute("href")));
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) links.forEach((a) => a.classList.toggle("activo", a.getAttribute("href") === "#" + e.target.id)); }), { rootMargin: "-20% 0px -70% 0px" });
    secs.forEach((s) => s && io.observe(s));
  }
})();
