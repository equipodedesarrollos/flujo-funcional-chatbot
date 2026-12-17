/* Pestaña «Seguimiento»: métricas de las pruebas funcionales.
   Todo se calcula en vivo con las pruebas guardadas, con filtros por árbol, canal,
   persona y fechas. Los gráficos son SVG/HTML simples, sin librerías. */

let SEG_FILTRO = { arbol: "actual", canal: "", persona: "", desde: "", hasta: "" };

const personaDe = (r) => r.usuario ? r.usuario.nombre : (r.tester || "Sin nombre");
const diaDe = (iso) => (iso || "").slice(0, 10);
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const minutos = (r) => {
  const fin = r.end || r.steps.at(-1)?.at;
  return fin ? Math.max(0, (new Date(fin) - new Date(r.start)) / 60000) : null;
};

function segFiltrar(todas) {
  const f = SEG_FILTRO;
  return todas.filter(r =>
    (f.arbol === "todos" || (f.arbol === "actual" ? esArbolActual(r) : !esArbolActual(r))) &&
    (!f.canal || r.canal === f.canal) &&
    (!f.persona || personaDe(r) === f.persona) &&
    (!f.desde || diaDe(r.start) >= f.desde) &&
    (!f.hasta || diaDe(r.start) <= f.hasta));
}

function segMetricas(runs) {
  const steps = runs.flatMap(r => r.steps.map(s => ({ ...s, run: r })));
  const ok = steps.filter(s => s.verdict === "Cumple").length, ko = steps.length - ok;
  const cerradas = runs.filter(r => r.status !== "en curso");
  // último resultado de cada caso
  const porCaso = {};
  cerradas.filter(r => r.caseId).sort((a, b) => a.start.localeCompare(b.start)).forEach(r => porCaso[r.caseId] = r.result);
  const plan = SEG_FILTRO.arbol === "anterior" ? CASES_PREV : CASES;
  const enPlan = Object.keys(porCaso).filter(id => plan.some(c => c.id === id));
  const pasan = enPlan.filter(id => porCaso[id] === "Pasa").length;
  const criticos = plan.filter(c => c.prioridad === "Crítica");
  const critPasa = criticos.filter(c => porCaso[c.id] === "Pasa").length;
  // la cobertura solo tiene sentido dentro de un mismo árbol: con «Todos» se mide sobre el vigente
  const nodos = new Set(steps.filter(s => SEG_FILTRO.arbol !== "todos" || esArbolActual(s.run)).map(s => s.nodeId));
  const totalNodos = SEG_FILTRO.arbol === "anterior" ? Object.keys(NODES_PREV).length : NODE_ORDER.length;
  const tiempos = cerradas.map(minutos).filter(t => t !== null && t < 600);
  const defMap = typeof loadMap === "function" ? loadMap(DEF_KEY) : {};
  const defectos = (typeof VAL !== "undefined" ? VAL.defectos : []).map(d => ({ ...d, estado: defMap[d.id] || d.estado }));

  // por día
  const dias = {};
  steps.forEach(s => { const d = diaDe(s.at || s.run.start); (dias[d] = dias[d] || { ok: 0, ko: 0, pruebas: new Set() }); dias[d][s.verdict === "Cumple" ? "ok" : "ko"]++; dias[d].pruebas.add(s.run.id); });
  // por módulo del plan
  const modulos = [...new Set(plan.map(c => c.modulo))].map(m => {
    const cs = plan.filter(c => c.modulo === m);
    const ej = cs.filter(c => porCaso[c.id]);
    return { m, total: cs.length, ejec: ej.length, pasa: ej.filter(c => porCaso[c.id] === "Pasa").length, falla: ej.filter(c => porCaso[c.id] === "Falla").length };
  });
  // por persona y por canal
  const agrupar = (clave, fijas = []) => {
    const g = {};
    // las claves fijas aparecen aunque todavía no tengan pruebas (por ejemplo, un canal nuevo)
    fijas.forEach(k => g[k] = { pruebas: 0, cerradas: 0, pasan: 0, pasos: 0, ok: 0, min: [] });
    runs.forEach(r => {
      const k = clave(r); g[k] = g[k] || { pruebas: 0, cerradas: 0, pasan: 0, pasos: 0, ok: 0, min: [] };
      const x = g[k]; x.pruebas++; x.pasos += r.steps.length; x.ok += r.steps.filter(s => s.verdict === "Cumple").length;
      if (r.status !== "en curso") { x.cerradas++; if (r.result === "Pasa") x.pasan++; const t = minutos(r); if (t !== null && t < 600) x.min.push(t); }
    });
    return Object.entries(g).sort((a, b) => b[1].pasos - a[1].pasos || b[1].pruebas - a[1].pruebas);
  };
  // nodos con más «No cumple»
  const fallas = {};
  steps.filter(s => s.verdict === "No cumple").forEach(s => { const k = s.nodeId + "|" + (esArbolActual(s.run) ? TREE_VERSION : "v0.6"); fallas[k] = (fallas[k] || 0) + 1; });
  const topFallas = Object.entries(fallas).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => { const [id, ver] = k.split("|"); return { id, ver, n }; });

  return {
    pruebas: runs.length, enCurso: runs.length - cerradas.length, pasos: steps.length, ok, ko,
    casos: enPlan.length, planTotal: plan.length, pasan, criticos: criticos.length, critPasa,
    nodos: nodos.size, totalNodos, evidencias: steps.reduce((n, s) => n + (s.shots || []).length, 0),
    tiempoProm: tiempos.length ? tiempos.reduce((a, b) => a + b, 0) / tiempos.length : null,
    defAbiertos: defectos.filter(d => !["Cerrado", "No aplica"].includes(d.estado)),
    dias: Object.entries(dias).sort(), modulos, porPersona: agrupar(personaDe), porCanal: agrupar(r => r.canal, SEG_FILTRO.canal ? [] : ["WhatsApp", "Chat web", "Página web"]), topFallas,
  };
}

/* Barras apiladas por día: cumple / no cumple */
function segGraficoDias(dias) {
  if (!dias.length) return `<p class="muted">No hay pasos registrados con estos filtros.</p>`;
  const max = Math.max(...dias.map(([, v]) => v.ok + v.ko));
  const W = Math.max(320, dias.length * 64), H = 190, base = 160, alto = 130;
  const bw = Math.min(36, W / dias.length - 14);
  const fmt = (d) => new Date(d + "T12:00:00").toLocaleDateString("es-CO", { day: "numeric", month: "short" });
  const barras = dias.map(([d, v], i) => {
    const x = (i + 0.5) * (W / dias.length) - bw / 2;
    const hOk = v.ok / max * alto, hKo = v.ko / max * alto;
    return `<g class="sg-bar"><title>${fmt(d)}: ${v.ok} cumplen, ${v.ko} no cumplen · ${v.pruebas.size} prueba${v.pruebas.size === 1 ? "" : "s"}</title>
      <rect x="${x - 6}" y="10" width="${bw + 12}" height="${base - 10}" class="hit"/>
      ${v.ok ? `<rect x="${x}" y="${base - hOk}" width="${bw}" height="${Math.max(hOk - (v.ko ? 2 : 0), 1)}" rx="3" class="ok"/>` : ""}
      ${v.ko ? `<rect x="${x}" y="${base - hOk - hKo}" width="${bw}" height="${Math.max(hKo - 2, 1)}" rx="3" class="ko"/>` : ""}
      <text x="${x + bw / 2}" y="${base - hOk - hKo - 6}" text-anchor="middle" class="val">${v.ok + v.ko}</text>
      <text x="${x + bw / 2}" y="${base + 16}" text-anchor="middle" class="lbl">${fmt(d)}</text></g>`;
  }).join("");
  return `<div class="sg-scroll"><svg class="sg-chart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Pasos por día">
    <line x1="0" x2="${W}" y1="${base}" y2="${base}" class="axis"/>${barras}</svg></div>`;
}

/* Fila de barra horizontal en HTML */
const segFila = (etq, partes, total, detalle) => `<div class="sg-row">
  <div class="sg-etq">${etq}</div>
  <div class="sg-track" title="${esc(detalle)}">${partes.map(([v, cls]) => v ? `<span class="${cls}" style="width:${total ? v / total * 100 : 0}%"></span>` : "").join("")}</div>
  <div class="sg-num">${detalle}</div></div>`;

async function viewSeguimiento() {
  const todas = await DB.all();
  const runs = segFiltrar(todas);
  const m = segMetricas(runs);
  const f = SEG_FILTRO;
  const canales = [...new Set([...CANALES, ...todas.map(r => r.canal)])];
  const personas = [...new Set(todas.map(personaDe))].sort();
  const sev = (s) => m.defAbiertos.filter(d => d.sev === s).length;
  const t = m.tiempoProm;
  const kpi = (v, l, s = "") => `<div class="kpi"><b>${v}</b><span>${l}</span>${s ? `<small>${s}</small>` : ""}</div>`;

  return `<div class="stack seg">
    <section class="card">
      <div class="row"><h2 style="margin:0">Seguimiento de las pruebas funcionales</h2><span class="spacer"></span>
        ${Auth.can("exportar") ? `<button class="btn small" id="seg-csv">Exportar métricas (CSV)</button>` : ""}</div>
      <div class="seg-filtros">
        <label class="f">Árbol <select id="sf-arbol">
          <option value="actual" ${f.arbol === "actual" ? "selected" : ""}>Árbol actual</option>
          <option value="anterior" ${f.arbol === "anterior" ? "selected" : ""}>Árbol anterior (v0.6)</option>
          <option value="todos" ${f.arbol === "todos" ? "selected" : ""}>Todos</option></select></label>
        <label class="f">Canal <select id="sf-canal"><option value="">Todos</option>${canales.map(c => `<option ${c === f.canal ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></label>
        <label class="f">Persona <select id="sf-persona"><option value="">Todas</option>${personas.map(p => `<option ${p === f.persona ? "selected" : ""}>${esc(p)}</option>`).join("")}</select></label>
        <label class="f">Desde <input type="date" id="sf-desde" value="${f.desde}"></label>
        <label class="f">Hasta <input type="date" id="sf-hasta" value="${f.hasta}"></label>
      </div>
      <div class="kpis sk">
        ${kpi(`${pct(m.casos, m.planTotal)}%`, "avance del plan", `${m.casos} de ${m.planTotal} casos`)}
        ${kpi(`${pct(m.pasan, m.casos)}%`, "casos que pasan", `${m.pasan} de ${m.casos} ejecutados`)}
        ${kpi(`${m.critPasa}/${m.criticos}`, "críticos en «Pasa»", "meta: todos")}
        ${kpi(`${pct(m.ok, m.pasos)}%`, "pasos que cumplen", `${m.ok} de ${m.pasos} pasos`)}
        ${kpi(`${pct(m.nodos, m.totalNodos)}%`, `cobertura de nodos${f.arbol === "todos" ? ` (${TREE_VERSION})` : ""}`, `${m.nodos} de ${m.totalNodos}`)}
        ${kpi(m.pruebas, "pruebas", `${m.enCurso} en curso`)}
        ${kpi(m.evidencias, "pantallazos")}
        ${kpi(t === null ? "—" : t < 1 ? "< 1 min" : `${Math.round(t)} min`, "duración promedio", "por prueba cerrada")}
        ${kpi(m.defAbiertos.length, "defectos abiertos", `${sev("Crítica")} críticos · ${sev("Alta")} altos`)}
      </div>
    </section>

    <section class="card">
      <h3>Pasos registrados por día</h3>
      <div class="sg-leyenda"><span><i class="ok"></i>Cumple</span><span><i class="ko"></i>No cumple</span></div>
      ${segGraficoDias(m.dias)}
    </section>

    <div class="seg-grid">
      <section class="card">
        <h3>Avance del plan por módulo</h3>
        <div class="sg-leyenda"><span><i class="ok"></i>Pasa</span><span><i class="ko"></i>Falla</span><span><i class="otro"></i>Otro resultado</span><span><i class="vacio"></i>Sin ejecutar</span></div>
        ${m.modulos.map(x => segFila(esc(x.m), [[x.pasa, "ok"], [x.falla, "ko"], [x.ejec - x.pasa - x.falla, "otro"]], x.total, `${x.ejec}/${x.total}`)).join("")}
      </section>
      <section class="card">
        <h3>Nodos con más «No cumple»</h3>
        ${m.topFallas.length ? m.topFallas.map(x => segFila(`<b>${x.id}</b> <span class="muted">${esc(nodeName(x.id, x.ver))}</span>${f.arbol === "todos" ? ` <span class="ver ${x.ver === TREE_VERSION ? "actual" : "anterior"}">${x.ver}</span>` : ""}`, [[x.n, "ko"]], m.topFallas[0].n, `${x.n}`)).join("")
          : `<p class="muted">Ningún paso marcado «No cumple» con estos filtros.</p>`}
      </section>
    </div>

    <section class="card">
      <h3>Por persona</h3>
      ${m.porPersona.length ? `<table><thead><tr><th>Persona</th><th>Pruebas</th><th>Cerradas</th><th>Pasan</th><th>Pasos</th><th>% pasos que cumplen</th><th>Duración promedio</th></tr></thead><tbody>
        ${m.porPersona.map(([p, x]) => `<tr><td><b>${esc(p)}</b></td><td>${x.pruebas}</td><td>${x.cerradas}</td><td>${x.pasan}</td><td>${x.pasos}</td><td>${pct(x.ok, x.pasos)}%</td><td>${x.min.length ? Math.round(x.min.reduce((a, b) => a + b, 0) / x.min.length) + " min" : "—"}</td></tr>`).join("")}
      </tbody></table>` : `<p class="muted">Sin pruebas con estos filtros.</p>`}
    </section>

    <section class="card">
      <h3>Por canal</h3>
      ${m.porCanal.length ? m.porCanal.map(([c, x]) => segFila(`<b>${esc(c)}</b> <span class="muted">${x.pruebas} prueba${x.pruebas === 1 ? "" : "s"}</span>`, [[x.ok, "ok"], [x.pasos - x.ok, "ko"]], x.pasos, x.pasos ? `${pct(x.ok, x.pasos)}% cumple` : "sin pruebas")).join("")
        : `<p class="muted">Sin pruebas con estos filtros.</p>`}
    </section>

    <section class="card">
      <h3>Defectos abiertos</h3>
      ${m.defAbiertos.length ? `<table><thead><tr><th>ID</th><th>Severidad</th><th>Nodo</th><th>Descripción</th><th>Estado</th></tr></thead><tbody>
        ${m.defAbiertos.map(d => `<tr><td><b>${d.id}</b></td><td><span class="peso ${["Crítica", "Alta"].includes(d.sev) ? "Crítica" : "Moderada"}">${d.sev}</span></td><td>${esc(d.nodo3 || d.nodo)}</td><td>${esc(d.desc)}</td><td>${esc(d.estado)}</td></tr>`).join("")}
      </tbody></table>` : `<p class="muted">No hay defectos abiertos.</p>`}
    </section>
  </div>`;
}

function bindSeguimiento() {
  const upd = () => {
    SEG_FILTRO = { arbol: $("#sf-arbol").value, canal: $("#sf-canal").value, persona: $("#sf-persona").value, desde: $("#sf-desde").value, hasta: $("#sf-hasta").value };
    const y = window.scrollY; render().then(() => window.scrollTo(0, y));
  };
  ["#sf-arbol", "#sf-canal", "#sf-persona", "#sf-desde", "#sf-hasta"].forEach(s => { const el = $(s); if (el) el.onchange = upd; });
  const csv = $("#seg-csv");
  if (csv) csv.onclick = async () => {
    const runs = segFiltrar(await DB.all()), m = segMetricas(runs);
    const rows = [["seccion", "elemento", "metrica", "valor"],
      ["general", "", "pruebas", m.pruebas], ["general", "", "pasos", m.pasos], ["general", "", "pasos_cumple", m.ok], ["general", "", "pasos_no_cumple", m.ko],
      ["general", "", "casos_ejecutados", m.casos], ["general", "", "casos_plan", m.planTotal], ["general", "", "casos_pasan", m.pasan],
      ["general", "", "criticos_pasan", m.critPasa], ["general", "", "criticos_plan", m.criticos], ["general", "", "nodos_probados", m.nodos], ["general", "", "nodos_arbol", m.totalNodos],
      ["general", "", "defectos_abiertos", m.defAbiertos.length],
      ...m.dias.flatMap(([d, v]) => [["dia", d, "pasos_cumple", v.ok], ["dia", d, "pasos_no_cumple", v.ko]]),
      ...m.modulos.flatMap(x => [["modulo", x.m, "casos", x.total], ["modulo", x.m, "ejecutados", x.ejec], ["modulo", x.m, "pasan", x.pasa]]),
      ...m.porPersona.flatMap(([p, x]) => [["persona", p, "pruebas", x.pruebas], ["persona", p, "pasos", x.pasos], ["persona", p, "pasos_cumple", x.ok]]),
      ...m.porCanal.flatMap(([c, x]) => [["canal", c, "pruebas", x.pruebas], ["canal", c, "pasos", x.pasos], ["canal", c, "pasos_cumple", x.ok]])];
    download(`salvia_seguimiento_${new Date().toISOString().slice(0, 10)}.csv`, "\ufeff" + rows.map(r => r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n"), "text/csv");
    logEvent("Métricas exportadas", `Filtros: ${JSON.stringify(SEG_FILTRO)}`);
  };
}
