/* Diagrama de flujo del árbol (SVG) con el estado de la prueba en curso. */

// Misma organización del flujo final (PDF del 15-12-2026): ruta crítica a la izquierda,
// reporte ordinario a la derecha y las cuatro ramas de perfil en columnas.
const COL = { A: 90, B: 250, C: 410, D: 545, E: 680, F: 815 };
const BOX = { w: 122, h: 40 };
const POS = {
  Na: ["D", 50], N1: ["D", 115],
  // ruta crítica
  E0: ["A", 215], E0a: ["A", 280], E1: ["A", 345], RC1: ["A", 410],
  RC1t: ["A", 480], RC2: ["A", 550], HD: ["A", 625],
  RC4: ["B", 480], RC4a: ["B", 550], RC4b: ["B", 615], RC5: ["B", 680],
  HG: ["B", 800], N11: ["A", 800], N11a: ["A", 865], FINb: ["A", 930], X1: ["B", 930],
  // reporte ordinario
  N2: ["D", 215], FINa: ["F", 215], N3: ["D", 285], N3a: ["D", 355],
  V01: ["C", 435], V02: ["C", 495], V02a: ["C", 555], V03: ["C", 615], V04: ["C", 675], V05: ["C", 735],
  T01: ["D", 435], T02: ["D", 495], T03: ["D", 555], T04: ["D", 615], T05: ["D", 675],
  T06: ["D", 735], T07: ["D", 795], T08: ["D", 855], T08a: ["D", 915], T09: ["D", 975],
  F01: ["E", 435], F02: ["E", 495], F02a: ["E", 555], F03: ["E", 615], F04: ["E", 675],
  F05: ["E", 735], F06: ["E", 795], F07: ["E", 855],
  M01: ["F", 435], M02: ["F", 495], M02a: ["F", 555], M03: ["F", 615], M04: ["F", 675], M05: ["F", 735],
  N0: ["D", 1055], FIN: ["F", 1055],
};
const SHORT = {
  Na: "Bienvenida", N1: "Ayuda urgente", E0: "Datos en riesgo", E0a: "Documento", E1: "Ubicación",
  RC1: "¿Recibir llamada?", RC1t: "Número seguro", RC2: "Recontacto", RC4: "Atención segura",
  RC4a: "Número seguro", RC4b: "Hora de llamada", RC5: "Cierre sin continuar", HD: "¿Agente disponible?",
  HG: "Sin agente: en cola", N11: "Cierre del trámite", N11a: "¿Algo más?", FINb: "Despedida", X1: "Moderación",
  N2: "Autorización datos", FINa: "Fin sin autorización", N3: "Tipo de reporte", N3a: "Ajustes razonables",
  V01: "Nombres", V02: "Apellidos", V02a: "Documento", V03: "Número seguro", V04: "Hora de contacto", V05: "Hechos",
  T01: "¿Anónimo o propio?", T02: "Nombre reportante", T03: "Apellido reportante", T04: "Documento",
  T05: "¿La víctima sabe?", T06: "Nombres víctima", T07: "Apellidos víctima", T08: "Teléfono víctima",
  T08a: "Hora de contacto", T09: "Hechos",
  F01: "Nombre reportante", F02: "Apellido reportante", F02a: "Documento", F03: "Parentesco o vínculo",
  F04: "Teléfono", F05: "Hora de contacto", F06: "Nombres víctima", F07: "Apellidos víctima",
  M01: "Nombre", M02: "Apellido", M02a: "Documento", M03: "Teléfono", M04: "Hora de contacto", M05: "Hechos",
  N0: "Confirmación", FIN: "Fin",
};
const W = 900, H = 1125;

const EDGES = (() => {
  const set = new Set(), out = [];
  const add = (a, b, kind) => { const k = a + ">" + b; if (!set.has(k) && POS[a] && POS[b]) { set.add(k); out.push({ a, b, kind }); } };
  for (const [id, n] of Object.entries(NODES)) (n.opts || []).forEach(o => o.to && add(id, o.to));
  // N3a abre la rama del perfil elegido en N3
  ["T01", "F01", "M01"].forEach(b => add("N3a", b));
  return out;
})();

// Conexiones que cruzarían otros nodos: se muestran como etiqueta «→ destino»
const STUB = new Set(["RC4>HD", "F07>N0", "X1>N1", "X1>E0", "FINb>FIN", "RC5>FIN", "FINa>FIN"]);
const esCiclo = (a, b) => a === "N11a" && b === "N1";

function xy(id) { const [c, y] = POS[id]; return { x: COL[c], y }; }

function isLong(a, b) {
  if (STUB.has(a + ">" + b)) return true;
  const p = xy(a), q = xy(b);
  if (q.y > p.y) return q.y - p.y > 230 || (Math.abs(p.x - q.x) > 300 && q.y - p.y > 120);
  return p.y - q.y > 90;
}

function edgePath(a, b) {
  const p = xy(a), q = xy(b), hw = BOX.w / 2, hh = BOX.h / 2;
  if (esCiclo(a, b)) return `M ${p.x - hw} ${p.y} H 14 V ${q.y - 10} H ${q.x - hw - 2}`;
  if (a === "N1" && b === "E0") return `M ${p.x - hw} ${p.y + 10} H ${q.x} V ${q.y - hh - 2}`;
  if (Math.abs(p.y - q.y) < 30) {
    const s = q.x > p.x ? 1 : -1;
    return `M ${p.x + s * hw} ${p.y} L ${q.x - s * (hw + 2)} ${q.y}`;
  }
  if (q.y > p.y) {
    const y1 = p.y + hh, y2 = q.y - hh - 2, my = (y1 + y2) / 2;
    if (Math.abs(p.x - q.x) < 2) return `M ${p.x} ${y1} L ${q.x} ${y2}`;
    return `M ${p.x} ${y1} C ${p.x} ${my}, ${q.x} ${my}, ${q.x} ${y2}`;
  }
  const s = q.x < p.x || (Math.abs(p.x - q.x) < 10 && POS[a][0] === "E") ? -1 : 1;
  const x1 = p.x + s * hw, x2 = q.x - s * (hw + 2);
  const bulge = Math.abs(p.x - q.x) < 10 ? s * 60 : 0;
  return `M ${x1} ${p.y} C ${x1 + s * 40 + bulge} ${p.y}, ${x2 - s * 40 + bulge} ${q.y}, ${x2} ${q.y}`;
}

/* Números de paso sobre cada nodo: verde = cumple, rojo = no cumple, amarillo = en ejecución */
function badges(id, opts) {
  const list = [...((opts.stepsByNode || {})[id] || []).map(b => ({ ...b, cls: b.ok ? "ok" : "ko" }))];
  if (opts.current === id && opts.currentStep) list.push({ n: opts.currentStep, cls: "cur" });
  if (!list.length) return "";
  const shown = list.length > 3 ? [list[0], { n: "…", cls: "more" }, ...list.slice(-2)] : list;
  return shown.map((b, i) => {
    const cx = BOX.w - 2 - (shown.length - 1 - i) * 21, r = 10;
    return `<g class="bdg ${b.cls}"><circle cx="${cx}" cy="0" r="${r}"/><text x="${cx}" y="3.8" text-anchor="middle">${b.n}</text>${b.ans ? `<title>Paso ${b.n}: ${esc(b.ans)} → ${b.to}</title>` : ""}</g>`;
  }).join("");
}

/* opts: { current, visited: {id:"ok"|"ko"}, travelled: Set("a>b"), route: Set(ids) } */
function flowSVG(opts = {}) {
  const visited = opts.visited || {}, trav = opts.travelled || new Set(), route = opts.route || new Set();
  const out = opts.current ? new Set(EDGES.filter(e => e.a === opts.current).map(e => e.b)) : new Set();
  let s = `<svg class="flow" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Diagrama de flujo del árbol de decisión">
  <defs>
    <marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#cdbfd4"/></marker>
    <marker id="ar-on" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#5a2466"/></marker>
    <marker id="ar-ok" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#2e9e62"/></marker>
    <marker id="ar-cy" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#e0a800"/></marker>
  </defs>`;
  s += `<rect x="4" y="160" width="330" height="${H - 175}" rx="14" class="panel crit"/>
    <text x="112" y="182" class="lane">RUTA CRÍTICA</text>
    <text x="112" y="196" class="sub">necesita ayuda urgente</text>
    <text x="300" y="119" text-anchor="middle" class="elbl">Sí / No lo sé</text>
    <text x="553" y="168" class="elbl">No</text>
    <rect x="342" y="160" width="${W - 346}" height="${H - 175}" rx="14" class="panel ord"/>
    <text x="354" y="182" class="lane ord">REPORTE ORDINARIO</text>
    ${[["C", "1 Víctima"], ["D", "2 Tercero"], ["E", "3 Familiar"], ["F", "4 Hombre"]].map(([c, t]) => `<text x="${COL[c] - BOX.w / 2 + 2}" y="410" class="sub ord">${t}</text>`).join("")}
    <text x="${COL.B}" y="897" text-anchor="middle" class="sub">Moderación (regla global)</text>
    <text x="169" y="1000" text-anchor="middle" class="sub">Reglas globales</text>
    ${GLOBAL_RULES.map((r, i) => `<text x="169" y="${1020 + i * 18}" text-anchor="middle" class="rulep">${esc(r.label)} → ${r.to}</text>`).join("")}`;

  // Conexiones largas: se muestran como etiqueta "→ destino" junto al nodo; si ya se recorrieron, se dibujan completas en verde.
  const stubs = {};
  let top = "";
  EDGES.forEach(e => {
    const k = e.a + ">" + e.b, isTrav = trav.has(k), isOut = e.a === opts.current, cyc = esCiclo(e.a, e.b);
    const cls = isTrav ? "e ok" : isOut ? "e on" : cyc ? "e cy" : "e";
    const mk = isTrav ? "ar-ok" : isOut ? "ar-on" : cyc ? "ar-cy" : "ar";
    const path = `<path d="${edgePath(e.a, e.b)}" class="${cls}${e.kind ? " dash" : ""}" marker-end="url(#${mk})"/>`;
    if (cyc || !isLong(e.a, e.b)) { if (isTrav || isOut) top += path; else s += path; return; }
    if (isTrav) top += path;
    (stubs[e.a] = stubs[e.a] || []).push({ b: e.b, on: isOut, ok: isTrav });
  });
  s += top;
  Object.entries(stubs).forEach(([a, list]) => {
    const p = xy(a);
    list.forEach((t, i) => {
      const lx = p.x - BOX.w / 2 + 6 + i * 40;
      s += `<g class="stub ${t.on ? "on" : ""} ${t.ok ? "ok" : ""}"><rect x="${lx}" y="${p.y + BOX.h / 2 + 3}" width="36" height="15" rx="7"/><text x="${lx + 18}" y="${p.y + BOX.h / 2 + 14}" text-anchor="middle">→${t.b}</text></g>`;
    });
  });
  s += `<text x="20" y="${xy("N1").y - 7}" class="cyl">↺ «Sí, otro reporte» (N11a) vuelve a N1</text>`.replace(`y="${xy("N1").y - 7}"`, `y="${xy("N1").y - 17}"`);

  Object.keys(POS).forEach(id => {
    const { x, y } = xy(id), n = NODES[id];
    const st = id === opts.current ? "cur" : visited[id] === "ko" ? "ko" : visited[id] === "ok" ? "ok" : out.has(id) ? "next" : "";
    const tipo = n ? n.tipo.split(" ")[0].normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase() : "fin";
    s += `<g class="nd ${st} ${route.has(id) ? "route" : ""} t-${tipo}" data-node="${id}" transform="translate(${x - BOX.w / 2},${y - BOX.h / 2})" tabindex="0">
      <title>${id} · ${n ? n.nombre : "Fin del recorrido"}</title>
      <rect width="${BOX.w}" height="${BOX.h}" rx="9"/>
      <rect class="strip" width="5" height="${BOX.h}" rx="2"/>
      <text x="13" y="16" class="id">${id}</text>
      <text x="13" y="31" class="nm">${SHORT[id]}</text>
      ${badges(id, opts)}
    </g>`;
  });
  if (opts.firstNode && POS[opts.firstNode]) {
    const f = xy(opts.firstNode);
    s += `<g class="start-mk"><rect x="${f.x - BOX.w / 2 - 2}" y="${f.y - BOX.h / 2 - 22}" width="52" height="16" rx="8"/><text x="${f.x - BOX.w / 2 + 24}" y="${f.y - BOX.h / 2 - 10.5}" text-anchor="middle">▶ INICIO</text></g>`;
  }
  return s + "</svg>";
}

function runVisual(run) {
  const visited = {}, travelled = new Set(), stepsByNode = {};
  run.steps.forEach((s, i) => {
    visited[s.nodeId] = visited[s.nodeId] === "ko" || s.verdict === "No cumple" ? "ko" : "ok";
    travelled.add(s.nodeId + ">" + s.nextUsed);
    (stepsByNode[s.nodeId] = stepsByNode[s.nodeId] || []).push({ n: i + 1, ok: s.verdict === "Cumple", ans: answerText(s), to: s.nextUsed });
  });
  return { visited, travelled, stepsByNode };
}

function scrollFlowTo(id) {
  const box = document.querySelector(".flow-wrap"), svg = box && box.querySelector("svg");
  if (!svg || !POS[id]) return;
  const k = svg.clientWidth / W;
  box.scrollTop = Math.max(0, xy(id).y * k - box.clientHeight / 2);
}

/* Panel derecho de la gestión: diagrama de flujo o ruta paso a paso */
function sidePanel(run, opts = {}) {
  const mode = localStorage.getItem("salvia-panel") || "diagrama";
  const st = runStats(run);
  const c = findCase(run.caseId);
  const vis = runVisual(run);
  const route = new Set(caseRouteList(c));
  const tabs = `<div class="ptabs">
      <button class="ptab ${mode === "diagrama" ? "on" : ""}" data-panel="diagrama">Diagrama de flujo</button>
      <button class="ptab ${mode === "ruta" ? "on" : ""}" data-panel="ruta">Ruta paso a paso</button>
    </div>`;
  if (mode === "ruta") return `<div class="sidepanel">${tabs}${routeTimeline(run, opts)}</div>`;
  const trail = run.steps.map((s, i) => `<span class="pc ${s.verdict === "Cumple" ? "ok" : "ko"}"><small>${i + 1}</small>${s.nodeId}</span>`).join("<i>›</i>");
  return `<div class="sidepanel">${tabs}
    <section class="card mapcard">
      <div class="map-head">
        <h3>Diagrama de flujo · paso a paso</h3>
        <div class="route-k"><span class="ok">${st.ok} ✓</span><span class="ko">${st.ko} ✗</span><span>${st.shots} 📎</span></div>
      </div>
      <div class="trail plan-chips">${trail}${opts.finished ? "" : `${trail ? "<i>›</i>" : ""}<span class="pc cur"><small>${run.steps.length + 1}</small>${run.current}</span>`}${opts.finished ? `<i>›</i><span class="pc">FIN</span>` : ""}</div>
      <div class="legend">
        <span><b class="lgb">1</b>Número de paso</span><span><i class="lg cur"></i>En ejecución</span><span><i class="lg next"></i>Siguientes posibles</span>
        <span><i class="lg ok"></i>Cumple</span><span><i class="lg ko"></i>No cumple</span>${route.size ? `<span><i class="lg route"></i>Ruta del caso</span>` : ""}
      </div>
      <div class="flow-wrap">${flowSVG({ current: opts.finished ? null : run.current, currentStep: run.steps.length + 1, firstNode: run.steps[0]?.nodeId || run.current, ...vis, route })}</div>
    </section></div>`;
}
