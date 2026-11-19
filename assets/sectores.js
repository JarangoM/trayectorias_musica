// Sectores de empleo + lista de empleadores a un lado. Lee MUSICA_DATA (datos/musica_datos.js).
(function () {
  "use strict";
  const D = MUSICA_DATA, $ = (id) => document.getElementById(id);
  const estado = { coh: "todas", unidad: "exp", nd: false, sel: null, orden: "desc" };
  const UNIDADES = [{ id: "exp", label: "Experiencias" }, { id: "grad", label: "Graduados" }];
  const NOMBRE_UNIDAD = { exp: "experiencias", grad: "graduados" };
  const pl = (n, uno, varios) => `${TM.fmt(n)} ${n === 1 ? uno : varios}`;
  const sector = (id) => D.sectores.find((s) => s.id === id);

  function vista() {
    const v = D.sector_datos[estado.coh];
    const items = v.items.filter((i) => estado.nd || i.sector !== "No determinado");
    return { total: v.total, items: items.slice().sort((a, b) => b[estado.unidad] - a[estado.unidad]) };
  }

  function dibujar() {
    const v = vista();
    const u = estado.unidad;
    if (!v.items.some((i) => i.sector === estado.sel)) estado.sel = v.items.length ? v.items[0].sector : null;

    $("res-exp").textContent = TM.fmt(v.total.exp);
    $("res-grad").textContent = TM.fmt(v.total.grad);
    $("res-coh").textContent = D.cohortes.find((c) => c.id === estado.coh).label;
    TM.chips($("ctrl-cohorte"), D.cohortes, estado.coh, (id) => { estado.coh = id; dibujar(); });
    TM.chips($("ctrl-unidad"), UNIDADES, estado.unidad, (id) => { estado.unidad = id; dibujar(); });
    $("chk-nd").checked = estado.nd;

    const suma = v.items.reduce((s, i) => s + i[u], 0);
    $("sub-sectores").textContent = `Porcentaje de ${NOMBRE_UNIDAD[u]} por sector${u === "grad" ? " (una persona cuenta en cada sector donde trabajó)" : ""}.`;
    const caja = $("donut");
    caja.innerHTML = "";
    const items = v.items.map((i) => ({ id: i.sector, valor: i[u], color: TM.color(sector(i.sector)), etiqueta: i.sector }));
    TM.donut(caja, items, {
      tam: 300, interior: 0.58, seleccionado: estado.sel, centro: [TM.fmt(suma), u === "exp" ? "experiencias" : "registros de graduado"], aria: "Sectores de empleo",
      alClic: (id) => { estado.sel = id; dibujar(); },
      tip: (it, tot) => { const x = v.items.find((i) => i.sector === it.id); return `<strong>${TM.esc(it.etiqueta)}</strong><br>${TM.fmt(x.exp)} experiencias · ${TM.fmt(x.grad)} graduados<br>${TM.pct(it.valor, tot)} de la vista`; },
    });
    const ley = TM.el("ul", { className: "leyenda" }, caja);
    v.items.forEach((i) => {
      const li = TM.el("li", {}, ley);
      const b = TM.el("button", { type: "button", className: i.sector === estado.sel ? "sel" : "" }, li);
      b.innerHTML = `<span class="punto" style="background:${TM.color(sector(i.sector))}"></span><span>${TM.esc(i.sector)}</span><span class="val">${TM.fmt(i[u])} · ${TM.pct(i[u], suma)}</span>`;
      b.addEventListener("click", () => { estado.sel = i.sector; dibujar(); });
    });
    panel(v);
  }

  function panel(v) {
    const cont = $("empleadores");
    cont.innerHTML = "";
    const it = v.items.find((i) => i.sector === estado.sel);
    if (!it) { $("t-emp").textContent = "Sin datos"; $("emp-sub").textContent = ""; $("emp-nota").textContent = ""; return; }
    const u = estado.unidad, col = TM.color(sector(it.sector));
    $("emp-punto").style.background = col;
    $("t-emp").textContent = `Empleadores — ${it.sector}`;
    $("emp-sub").textContent = `${TM.fmt(it.exp)} experiencias · ${TM.fmt(it.grad)} graduados. Organizaciones con 2 o más graduados.`;
    if (!it.empleadores.length) cont.innerHTML = '<div class="vacio">Ninguna organización de este sector vincula a 2 o más graduados en esta vista.</div>';
    const filas = TM.ordenar(it.empleadores, estado.orden, (e) => e[u], (e) => e.nombre).map((e) => ({
      nombre: e.nombre, valor: e[u], tip: `<strong>${TM.esc(e.nombre)}</strong><br>${TM.fmt(e.exp)} experiencias · ${TM.fmt(e.grad)} graduados`,
    }));
    TM.barras(cont, filas, col);
    const notas = [];
    if (it.otros_empleadores) notas.push(`Otros empleadores: ${pl(it.otros_empleadores.organizaciones, "organización", "organizaciones")} con un solo graduado (${pl(it.otros_empleadores.exp, "experiencia", "experiencias")}).`);
    if (it.sin_organizacion) notas.push(`Sin organización identificable (independientes, personas naturales o no especificada): ${pl(it.sin_organizacion.exp, "experiencia", "experiencias")}.`);
    $("emp-nota").textContent = notas.join(" ");
  }

  $("chk-nd").addEventListener("change", (e) => { estado.nd = e.target.checked; dibujar(); });
  $("orden").addEventListener("change", (e) => { estado.orden = e.target.value; dibujar(); });
  TM.redibujar = dibujar;
  dibujar();
})();
