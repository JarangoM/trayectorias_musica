// Barras de graduados y experiencias por sector + lista de empleadores a un lado. Lee MUSICA_DATA (datos/musica_datos.js).
(function () {
  "use strict";
  const D = MUSICA_DATA, $ = (id) => document.getElementById(id);
  const estado = { coh: "todas", unidad: "grad", nd: true, sel: null, orden: "desc", todos: false };
  const TOP = 15;
  const UNIDADES = [{ id: "grad", label: "Graduados" }, { id: "exp", label: "Experiencias" }];
  const SERIES = [{ id: "grad", color: "#f79646" }, { id: "exp", color: "#4bacc6" }];
  const pl = (n, uno, varios) => `${TM.fmt(n)} ${n === 1 ? uno : varios}`;
  const sector = (id) => D.sectores.find((s) => s.id === id);

  function vista() {
    const v = D.sector_datos[estado.coh];
    const items = v.items.filter((i) => estado.nd || i.sector !== "No determinado");
    return { total: v.total, items: items.slice().sort((a, b) => b.grad - a.grad || b.exp - a.exp) };
  }

  function lineas(texto, max) {
    const out = [];
    texto.split(" ").forEach((p) => {
      const u = out[out.length - 1];
      if (u && (u + " " + p).length <= max) out[out.length - 1] = u + " " + p;
      else out.push(p);
    });
    return out;
  }

  function grafico(v) {
    const caja = $("grafico");
    caja.innerHTML = "";
    const W = 820, H = 420, M = { izq: 58, der: 8, sup: 22, inf: 78 };
    const ancho = W - M.izq - M.der, alto = H - M.sup - M.inf;
    const max = Math.max(1, ...v.items.map((i) => Math.max(i.exp, i.grad)));
    const paso = [1, 2, 5, 10, 20, 25, 50, 100, 200].find((p) => max / p <= 7) || 500;
    const tope = Math.ceil((max * 1.04) / paso) * paso;
    const y = (n) => M.sup + alto - (n / tope) * alto;
    const svg = TM.svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "group", "aria-label": "Graduados y experiencias por sector" }, caja);
    for (let n = 0; n <= tope; n += paso) {
      TM.svg("line", { x1: M.izq, x2: W - M.der, y1: y(n), y2: y(n), stroke: "var(--borde)" }, svg);
      TM.svg("text", { x: M.izq - 8, y: y(n) + 4, class: "eje", "text-anchor": "end" }, svg).textContent = TM.fmt(n);
    }
    TM.svg("text", { class: "eje-titulo", "text-anchor": "middle", transform: `translate(14 ${M.sup + alto / 2}) rotate(-90)` }, svg).textContent = "Número (personas / experiencias)";
    TM.svg("text", { class: "eje-titulo", "text-anchor": "middle", x: M.izq + ancho / 2, y: H - 6 }, svg).textContent = "Sectores económicos";
    const banda = ancho / v.items.length, barra = Math.min(34, banda * 0.32), hueco = 6;
    v.items.forEach((it, k) => {
      const x0 = M.izq + k * banda, centro = x0 + banda / 2;
      const g = TM.svg("g", {
        class: "grupo-barra" + (it.sector === estado.sel ? " sel" : ""), tabindex: 0, role: "button", "aria-pressed": String(it.sector === estado.sel),
        "aria-label": `${it.sector}: ${it.grad} graduados, ${it.exp} experiencias`,
      }, svg);
      TM.svg("rect", { class: "fondo", x: x0 + 2, y: M.sup, width: banda - 4, height: H - M.sup - 24, rx: 8 }, g);
      SERIES.forEach((s, j) => {
        const x = centro + (j === 0 ? -barra - hueco / 2 : hueco / 2);
        TM.svg("rect", { x, y: y(it[s.id]), width: barra, height: M.sup + alto - y(it[s.id]), fill: s.color }, g);
        TM.svg("text", { class: "valor", x: x + barra / 2, y: y(it[s.id]) - 6 }, g).textContent = TM.fmt(it[s.id]);
      });
      lineas(it.sector, 17).forEach((linea, n) => {
        TM.svg("text", { class: "eje", x: centro, y: M.sup + alto + 18 + n * 14, "text-anchor": "middle" }, g).textContent = linea;
      });
      const elegir = () => { estado.sel = estado.sel === it.sector ? null : it.sector; estado.todos = false; TM.ocultarTip(); dibujar(); };
      g.addEventListener("click", elegir);
      g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); elegir(); } });
      g.addEventListener("mousemove", (e) => TM.mostrarTip(`<strong>${TM.esc(it.sector)}</strong><br>${TM.fmt(it.grad)} graduados · ${TM.fmt(it.exp)} experiencias`, e));
      g.addEventListener("mouseleave", TM.ocultarTip);
    });
  }

  function dibujar() {
    const v = vista();
    if (estado.sel && !v.items.some((i) => i.sector === estado.sel)) estado.sel = null;   // sin sector elegido: top general
    $("res-exp").textContent = TM.fmt(v.total.exp);
    $("res-grad").textContent = TM.fmt(v.total.grad);
    $("res-coh").textContent = D.cohortes.find((c) => c.id === estado.coh).label;
    TM.chips($("ctrl-cohorte"), D.cohortes, estado.coh, (id) => { estado.coh = id; dibujar(); });
    TM.chips($("ctrl-unidad"), UNIDADES, estado.unidad, (id) => { estado.unidad = id; dibujar(); });
    $("chk-nd").checked = estado.nd;
    $("sub-sectores").textContent = "Graduados (personas distintas) y experiencias por sector.";
    grafico(v);
    notasSectores(v);
    panel(v);
  }

  // Notas aclaratorias de las categorías que no identifican un sector musical o cultural
  function notasSectores(v) {
    const caja = (tit, x, txt) => `<div class="aclaracion"><strong>${tit}</strong> · ${TM.fmt(x.grad)} graduados, ${TM.fmt(x.exp)} experiencias<br>${txt}</div>`;
    const ot = v.items.find((i) => i.sector === "Otros sectores"), nd = v.items.find((i) => i.sector === "No determinado"), n = [];
    if (ot) n.push(caja("Nota sobre «Otros sectores»", ot, "Reúne empleadores cuya actividad no es musical ni cultural: por ejemplo, centros de contacto, empresas de empleo temporal, plataformas de formación en línea, editoriales y comunidades religiosas, y también empleadores personas naturales. Casi todo proviene de registros de cotización (PILA), que informan el empleador pero no el cargo; por eso no se sabe qué hacía la persona. Incluye algunas categorías de cotización de Comfama que no identifican a un empleador."));
    if (nd) n.push(caja("Nota sobre «No determinado»", nd, "Casi por completo son aportes a seguridad social de trabajadores independientes sin empleador reportado: se sabe que hubo actividad, pero no la organización ni el sector. No significa que el trabajo no sea musical." + (estado.nd ? "" : " Esta categoría está oculta del gráfico; actívala con «Incluir No determinado».")));
    $("notas-sec").innerHTML = n.join("");
  }

  function panel(v) {
    const cont = $("empleadores");
    cont.innerHTML = "";
    const general = !estado.sel;
    const it = general ? D.sector_datos[estado.coh].general : v.items.find((i) => i.sector === estado.sel);
    const u = estado.unidad, col = general ? "var(--acento)" : TM.color(sector(it.sector));
    $("emp-punto").style.background = col;
    $("btn-general").hidden = general;
    $("t-emp").textContent = general ? "Top empleadores — todos los sectores" : `Empleadores — ${it.sector}`;
    $("emp-sub").textContent = `${TM.fmt(it.exp)} experiencias · ${TM.fmt(it.grad)} graduados. Organizaciones con 2 o más graduados.`;
    if (!it.empleadores.length) cont.innerHTML = '<div class="vacio">Ninguna organización vincula a 2 o más graduados en esta vista.</div>';
    let lista = TM.ordenar(it.empleadores, estado.orden, (e) => e[u], (e) => e.nombre);
    const recortar = general && !estado.todos && lista.length > TOP;
    const total = lista.length;
    if (recortar) lista = TM.ordenar(it.empleadores, "desc", (e) => e[u], (e) => e.nombre).slice(0, TOP);
    const filas = lista.map((e) => ({
      nombre: e.nombre, valor: e[u], color: general ? TM.color(sector(e.sector)) : undefined,
      tip: `<strong>${TM.esc(e.nombre)}</strong><br>${TM.fmt(e.exp)} experiencias · ${TM.fmt(e.grad)} graduados${e.sector ? "<br>Sector principal: " + TM.esc(e.sector) : ""}`,
    }));
    TM.barras(cont, filas, col);
    const b = $("btn-todos");
    b.hidden = !(general && total > TOP);
    b.textContent = estado.todos ? `Ver solo el top ${TOP}` : `Ver los ${total} empleadores`;
    const notas = [];
    if (general) notas.push("El color de cada barra indica el sector principal de la organización.");
    if (it.otros_empleadores) notas.push(`Otros empleadores: ${pl(it.otros_empleadores.organizaciones, "organización", "organizaciones")} con un solo graduado (${pl(it.otros_empleadores.exp, "experiencia", "experiencias")}).`);
    if (it.sin_organizacion) notas.push(`Sin organización identificable (independientes, personas naturales o no especificada): ${pl(it.sin_organizacion.exp, "experiencia", "experiencias")}.`);
    $("emp-nota").textContent = notas.join(" ");
  }

  $("btn-general").addEventListener("click", () => { estado.sel = null; estado.todos = false; dibujar(); });
  $("btn-todos").addEventListener("click", () => { estado.todos = !estado.todos; dibujar(); });
  $("chk-nd").addEventListener("change", (e) => { estado.nd = e.target.checked; dibujar(); });
  $("orden").addEventListener("change", (e) => { estado.orden = e.target.value; dibujar(); });
  TM.redibujar = dibujar;
  dibujar();
})();
