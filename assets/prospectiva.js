// Organizaciones con oportunidades (sectores prospectivos). Lee PROSPECTIVA (datos/prospectiva.js). Filtros en la URL: ?sector=id&ambito=...&q=...
(function () {
  "use strict";
  const P = PROSPECTIVA, $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const sl = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const COLS = ["#0b2559", "#1b5fb4", "#4a90db", "#2f6f9f", "#6b7f9e", "#3e86d6", "#123a80"];
  const SEC = Object.fromEntries(P.sectores.map((s, i) => [s.id, { ...s, color: COLS[i % COLS.length] }]));
  const AMBITOS = ["Medellín y Antioquia", "Resto de Colombia", "Internacional"];
  const q = new URLSearchParams(location.search);
  const est = { sector: SEC[q.get("sector")] ? q.get("sector") : "", ambito: AMBITOS.includes(q.get("ambito")) ? q.get("ambito") : "", texto: q.get("q") || "", ev: q.get("ev") === "1" };

  const opt = (sel, items, val) => { sel.innerHTML = items.map(([v, t]) => `<option value="${esc(v)}"${v === val ? " selected" : ""}>${esc(t)}</option>`).join(""); };
  opt($("f-sector"), [["", "Todos los sectores"]].concat(P.sectores.map((s) => [s.id, `${s.nombre} (${s.organizaciones})`])), est.sector);
  opt($("f-ambito"), [["", "Todas"]].concat(AMBITOS.map((a) => [a, a])), est.ambito);
  $("f-texto").value = est.texto;
  $("f-ev").checked = est.ev;

  function url() {
    const p = new URLSearchParams();
    if (est.sector) p.set("sector", est.sector);
    if (est.ambito) p.set("ambito", est.ambito);
    if (est.texto) p.set("q", est.texto);
    if (est.ev) p.set("ev", "1");
    history.replaceState(null, "", location.pathname + (p.toString() ? "?" + p : ""));
  }

  // graduados que hoy trabajan en el sector equivalente (todas las cohortes)
  function hoy(s) {
    if (!s.hoy || typeof MUSICA_DATA === "undefined") return "";
    const it = MUSICA_DATA.sector_datos.todas.items.find((x) => x.sector === s.hoy);
    return it ? `${it.grad} graduados con experiencia registrada en «${s.hoy}»` : "";
  }

  // Panel lateral: por qué cada sector es una buena oportunidad (todos, o el sector elegido con su detalle)
  function info() {
    const box = $("justif"), lista = est.sector ? [SEC[est.sector]] : P.sectores.map((s) => SEC[s.id]);
    box.innerHTML = `<h2>Por qué son una buena oportunidad</h2><p class="preg">${est.sector ? "Sector elegido" : "Haz clic en un sector para filtrar la lista"}, según el informe de mercado laboral.</p>` +
      lista.map((s) => {
        const h = hoy(s);
        return `<div class="s" style="--c:${s.color}"><button type="button" data-s="${esc(s.id)}">${esc(s.nombre)}</button>
          <div class="meta" style="font-size:.76rem;color:var(--tenue)">${esc(s.estado)} · ${s.organizaciones} organizaciones${h ? " · Hoy: " + esc(h) : ""}</div>
          <p>${esc(s.porque)}</p>` +
          (est.sector ? `<p style="margin-top:8px"><strong>Oportunidades a futuro</strong></p><ul class="lista-s">${s.oportunidades.map((o) => `<li>${esc(o)}</li>`).join("")}</ul>
            <p style="margin-top:8px"><strong>Competencias que pide el sector</strong></p><ul class="lista-s">${s.competencias.map((o) => `<li>${esc(o)}</li>`).join("")}</ul>` : "") +
          `<p class="ojo">${esc(s.ojo)}</p></div>`;
      }).join("") + (est.sector ? '<button type="button" class="chip" id="ver-todos-s">Ver todos los sectores</button>' : "");
    box.querySelectorAll("button[data-s]").forEach((b) => b.addEventListener("click", () => { est.sector = b.dataset.s; $("f-sector").value = est.sector; dibujar(); }));
    const vt = $("ver-todos-s");
    if (vt) vt.addEventListener("click", () => { est.sector = ""; $("f-sector").value = ""; dibujar(); });
  }

  function lista() {
    const t = sl(est.texto.trim());
    const l = P.empresas.filter((e) => (!est.sector || e.sector === est.sector) && (!est.ambito || e.ambito === est.ambito) && (!est.ev || e.evidencia) &&
      (!t || sl([e.organizacion, e.tipo, e.oportunidad, e.lugar, SEC[e.sector].nombre].join(" ")).includes(t)));
    $("conteo").textContent = `${l.length} de ${P.empresas.length} organizaciones`;
    $("orgs").innerHTML = l.length ? l.map((e) => {
      const s = SEC[e.sector], ojo = /^ojo|no es un empleador|no contrata/i.test(e.evidencia + " " + e.oportunidad);
      return `<article class="org" style="--c:${s.color}">
        <h3>${esc(e.organizacion)}</h3>
        <div class="meta">${esc(e.tipo)} · ${esc(e.lugar)}</div>
        <div><span class="pastilla" style="background:${s.color}">${esc(s.nombre)}</span></div>
        <span class="et">Oportunidad para un graduado</span><p>${esc(e.oportunidad)}</p>
        ${e.evidencia ? `<div class="ev${ojo ? " ojo" : ""}">${esc(e.evidencia)}</div>` : ""}
      </article>`;
    }).join("") : '<p class="nota">Ninguna organización cumple los filtros.</p>';
  }

  function dibujar() { url(); info(); lista(); }
  $("f-sector").addEventListener("change", (e) => { est.sector = e.target.value; dibujar(); });
  $("f-ambito").addEventListener("change", (e) => { est.ambito = e.target.value; dibujar(); });
  $("f-texto").addEventListener("input", (e) => { est.texto = e.target.value; dibujar(); });
  $("f-ev").addEventListener("change", (e) => { est.ev = e.target.checked; dibujar(); });
  $("f-limpiar").addEventListener("click", () => { Object.assign(est, { sector: "", ambito: "", texto: "", ev: false }); $("f-sector").value = ""; $("f-ambito").value = ""; $("f-texto").value = ""; $("f-ev").checked = false; dibujar(); });

  $("leyes").innerHTML = `<div class="scroll-x"><table class="tabla"><thead><tr><th>Ley</th><th>Sector</th><th>Qué hace</th><th>Estado</th></tr></thead><tbody>` +
    P.leyes.map((x) => `<tr><td>${esc(x.ley)}</td><td>${esc(x.sector)}</td><td>${esc(x.que)}</td><td>${esc(x.estado)}</td></tr>`).join("") + "</tbody></table></div>";
  $("mercados").innerHTML = P.mercados.map((x) => `<p style="margin:0 0 10px;font-size:.88rem"><strong>${esc(x.mercado)}.</strong> ${esc(x.lectura)}</p>`).join("");
  $("pie").textContent = `Fuente: ${P.fuente} La justificación de cada sector viene del informe; la oportunidad de cada organización se deduce del sector y del tipo de organización; la evidencia puntual, cuando existe, viene del informe. No es una lista de vacantes.`;
  dibujar();
})();
