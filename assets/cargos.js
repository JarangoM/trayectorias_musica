// Grupos de cargos (tipo de actividad) y cargos específicos dentro de cada grupo. Lee MUSICA_DATA.
(function () {
  "use strict";
  const D = MUSICA_DATA, $ = (id) => document.getElementById(id);
  const estado = { vista: location.hash === "#cargos" ? "cargos" : "grupos", coh: "todas", unidad: "exp", nd: false, sel: null, orden: "desc", todos: false };
  const TOP = 15;
  const UNIDADES = [{ id: "exp", label: "Experiencias" }, { id: "grad", label: "Graduados" }];
  const NOMBRE_UNIDAD = { exp: "experiencias", grad: "graduados" };
  const pl = (n, uno, varios) => `${TM.fmt(n)} ${n === 1 ? uno : varios}`;
  const grupo = (id) => D.grupos.find((g) => g.id === id);

  const items = () => D.cargo_datos[estado.coh].items.filter((i) => estado.nd || i.grupo !== "no_determinado");

  function filasCargos(it) {
    const u = estado.unidad, l = it.cargos.map((c) => ({ nombre: c.cargo, valor: c[u], exp: c.exp, grad: c.grad }));
    return l;
  }

  function cabecera() {
    const v = D.cargo_datos[estado.coh];
    $("res-exp").textContent = TM.fmt(v.total.exp);
    $("res-grad").textContent = TM.fmt(v.total.grad);
    $("res-coh").textContent = D.cohortes.find((c) => c.id === estado.coh).label;
    TM.chips($("ctrl-cohorte"), D.cohortes, estado.coh, (id) => { estado.coh = id; dibujar(); });
    TM.chips($("ctrl-unidad"), UNIDADES, estado.unidad, (id) => { estado.unidad = id; dibujar(); });
    $("chk-nd").checked = estado.nd;
    $("lbl-nd").style.display = estado.vista === "grupos" ? "" : "none";
    document.querySelectorAll(".tab").forEach((t) => {
      const a = t.dataset.vista === estado.vista;
      t.classList.toggle("activo", a);
      t.setAttribute("aria-selected", String(a));
    });
    $("vista-grupos").hidden = estado.vista !== "grupos";
    $("vista-cargos").hidden = estado.vista !== "cargos";
  }

  // ── Vista 1: barras de grupos + detalle de cargos ──────────────────────
  function vistaGrupos() {
    const u = estado.unidad;
    const lista = items().slice().sort((a, b) => b[u] - a[u]);
    if (estado.sel && !lista.some((i) => i.grupo === estado.sel)) estado.sel = null;   // sin grupo elegido: top general de cargos
    const suma = lista.reduce((s, i) => s + i[u], 0), max = Math.max(1, ...lista.map((i) => i[u]));
    $("sub-grupos").textContent = `${NOMBRE_UNIDAD[u][0].toUpperCase() + NOMBRE_UNIDAD[u].slice(1)} por tipo de actividad. Haz clic en un grupo para ver sus cargos (otro clic vuelve al top general).`;
    const cont = $("barras-grupos");
    cont.innerHTML = "";
    lista.forEach((i) => {
      const g = grupo(i.grupo), col = TM.color(g);
      const b = TM.el("button", { type: "button", className: "fila-barra btn" + (i.grupo === estado.sel ? " sel" : "") }, cont);
      b.innerHTML = `<div class="nom">${TM.esc(g.nombre)}</div><div class="pista"><div class="relleno" style="width:${(100 * i[u]) / max}%;background:${col}"></div></div><div class="num">${TM.fmt(i[u])}</div>`;
      b.addEventListener("click", () => { estado.sel = estado.sel === i.grupo ? null : i.grupo; estado.todos = false; TM.ocultarTip(); dibujar(); });
      b.addEventListener("mousemove", (e) => TM.mostrarTip(`<strong>${TM.esc(g.nombre)}</strong><br>${TM.fmt(i.exp)} experiencias · ${TM.fmt(i.grad)} graduados<br>${TM.pct(i[u], suma)} de la vista`, e));
      b.addEventListener("mouseleave", TM.ocultarTip);
    });
    detalle(lista);
  }

  function detalle(lista) {
    const cont = $("detalle");
    cont.innerHTML = "";
    const general = !estado.sel;
    const it = general ? D.cargo_datos[estado.coh].general : lista.find((i) => i.grupo === estado.sel);
    const u = estado.unidad;
    $("btn-general").hidden = general;
    $("btn-todos").hidden = true;
    if (!it) { $("t-det").textContent = "Sin datos"; $("det-nota").textContent = ""; return; }
    const g = general ? null : grupo(it.grupo), col = general ? "var(--acento)" : TM.color(g);
    $("det-punto").style.background = col;
    $("t-det").textContent = general ? "Top cargos — todos los grupos" : `Cargos — ${g.nombre}`;
    if (!general && it.grupo === "no_determinado") {
      $("det-sub").textContent = `${TM.fmt(it.exp)} experiencias · ${TM.fmt(it.grad)} graduados.`;
      cont.innerHTML = '<div class="vacio">Son experiencias sin tipo de actividad determinado (por ejemplo, registros de cotización sin cargo). No se detallan cargos.</div>';
      $("det-nota").textContent = "";
      return;
    }
    const aviso = general ? "Cargos ocupados por 2 o más graduados, de los grupos con tipo de actividad determinado." : (it.grupo === "no_musical" ? "Lista completa de ocupaciones no relacionadas con la música." : "Cargos ocupados por 2 o más graduados.");
    $("det-sub").textContent = `${TM.fmt(it.exp)} experiencias · ${TM.fmt(it.grad)} graduados. ${aviso}`;
    if (!it.cargos.length) cont.innerHTML = '<div class="vacio">Ningún cargo de este grupo lo ocupan 2 o más graduados.</div>';
    const base = it.cargos.map((c) => ({ nombre: c.cargo, valor: c[u], exp: c.exp, grad: c.grad, grupo: c.grupo }));
    let lista2 = TM.ordenar(base, estado.orden, (c) => c.valor, (c) => c.nombre);
    const total = lista2.length, recortar = general && !estado.todos && total > TOP;
    if (recortar) lista2 = TM.ordenar(base, "desc", (c) => c.valor, (c) => c.nombre).slice(0, TOP);
    const filas = lista2.map((c) => ({
      nombre: c.nombre, valor: c.valor, color: general ? TM.color(grupo(c.grupo)) : undefined,
      tip: `<strong>${TM.esc(c.nombre)}</strong><br>${TM.fmt(c.exp)} experiencias · ${TM.fmt(c.grad)} graduados${general ? "<br>Grupo: " + TM.esc(grupo(c.grupo).nombre) : ""}`,
    }));
    TM.barras(cont, filas, col);
    const b = $("btn-todos");
    b.hidden = !(general && total > TOP);
    b.textContent = estado.todos ? `Ver solo el top ${TOP}` : `Ver los ${total} cargos`;
    const n = [];
    if (general) n.push("El color de cada barra indica el grupo de cargos (tipo de actividad).");
    if (it.otros_cargos) n.push(`Otros cargos: ${pl(it.otros_cargos.cargos, "denominación", "denominaciones")} con un solo graduado (${pl(it.otros_cargos.exp, "experiencia", "experiencias")}).`);
    if (it.sin_cargo) n.push(`Sin cargo determinado: ${TM.fmt(it.sin_cargo.exp)} experiencias (no se grafican).`);
    $("det-nota").textContent = n.join(" ");
  }

  $("btn-general").addEventListener("click", () => { estado.sel = null; estado.todos = false; dibujar(); });
  $("btn-todos").addEventListener("click", () => { estado.todos = !estado.todos; dibujar(); });

  // ── Vista 2: un donut por grupo con sus cargos ─────────────────────────
  function vistaCargos() {
    const u = estado.unidad, cont = $("vista-cargos");
    cont.innerHTML = "";
    items().filter((i) => i.grupo !== "no_determinado").sort((a, b) => b[u] - a[u]).forEach((it) => {
      const g = grupo(it.grupo), col = TM.color(g);
      const card = TM.el("section", { className: "mini-donut" }, cont);
      const h = TM.el("h2", {}, card);
      h.innerHTML = `<span class="punto" style="background:${col}"></span>${TM.esc(g.nombre)}`;
      TM.el("div", { className: "sub", textContent: `${TM.fmt(it.exp)} experiencias · ${TM.fmt(it.grad)} graduados` }, card);
      const filas = filasCargos(it).sort((a, b) => b.valor - a.valor || a.nombre.localeCompare(b.nombre, "es"));
      if (it.otros_cargos) filas.push({ nombre: `Otros cargos (${it.otros_cargos.cargos})`, valor: it.otros_cargos[u], exp: it.otros_cargos.exp, grad: it.otros_cargos.grad, otros: true });
      const op = (i) => (filas.length > 1 ? Math.max(0.3, 1 - i * (0.7 / (filas.length - 1))) : 1);
      const datos = filas.map((f, i) => ({ id: f.nombre, valor: f.valor, color: f.otros ? "#8a8f9c" : col, opacidad: f.otros ? 0.55 : op(i), etiqueta: f.nombre, f }));
      if (!datos.length) { TM.el("div", { className: "vacio", textContent: "Sin cargos con 2 o más graduados." }, card); return; }
      TM.donut(card, datos, {
        tam: 190, interior: 0.58, centro: [TM.fmt(filas.reduce((s, f) => s + f.valor, 0)), NOMBRE_UNIDAD[u]], aria: "Cargos de " + g.nombre,
        tip: (d, tot) => `<strong>${TM.esc(d.etiqueta)}</strong><br>${TM.fmt(d.f.exp)} experiencias · ${TM.fmt(d.f.grad)} graduados<br>${TM.pct(d.valor, tot)} del grupo`,
      });
      const ley = TM.el("ul", { className: "leyenda" }, card);
      datos.forEach((d) => {
        const b = TM.el("button", { type: "button" }, TM.el("li", {}, ley));
        b.innerHTML = `<span class="punto" style="background:${d.color};opacity:${d.opacidad}"></span><span>${TM.esc(d.etiqueta)}</span><span class="val">${TM.fmt(d.valor)}</span>`;
        b.addEventListener("mousemove", (e) => TM.mostrarTip(`<strong>${TM.esc(d.etiqueta)}</strong><br>${TM.fmt(d.f.exp)} experiencias · ${TM.fmt(d.f.grad)} graduados`, e));
        b.addEventListener("mouseleave", TM.ocultarTip);
      });
    });
  }

  function dibujar() {
    cabecera();
    if (estado.vista === "grupos") vistaGrupos(); else vistaCargos();
  }

  document.querySelectorAll(".tab").forEach((t) => t.addEventListener("click", () => {
    estado.vista = t.dataset.vista;
    history.replaceState(null, "", estado.vista === "cargos" ? "#cargos" : "#grupos");
    dibujar();
  }));
  $("chk-nd").addEventListener("change", (e) => { estado.nd = e.target.checked; dibujar(); });
  $("orden").addEventListener("change", (e) => { estado.orden = e.target.value; dibujar(); });
  TM.redibujar = dibujar;
  dibujar();
})();
