/* App de pruebas del chatbot SALVIA
   Recorre el árbol de decisión nodo por nodo. En cada paso el tester registra
   la opción usada en el chatbot real, si el bot cumple o no y los pantallazos. */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const fmtDate = (iso) => iso ? new Date(iso).toLocaleString("es-CO", { dateStyle: "short", timeStyle: "short" }) : "";
const CANALES = ["WhatsApp", "Página web"];
// Versiones del bot que se pueden probar; la más reciente va primero
const VERSIONES_BOT = ["ID_BOT_15_12_2026"];
const AMBIENTES = ["Pruebas", "Producción"];
const horaActual = () => { const d = new Date(); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
const FLAG_LABELS = {
  modoSilencioso: "Modo silencioso", psicosocial: "Equipo psicosocial", sinDatos: "Sin autorización de datos",
  tercero: "Modo tercero", prioridad1: "Prioridad 1 (VS 72 h)", incumplio: "Incumplió medidas",
  medidasEmergencia: "Medidas de emergencia",
  victima: "Perfil: víctima", familiar: "Perfil: familiar", hombre: "Perfil: hombre",
};
FLAG_LABELS.tercero = "Perfil: tercero";

let VIEW = ["ejecutar", "validacion", "historial", "cobertura", "seguimiento", "trazabilidad"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "ejecutar";
let RUN = null;        // ejecución en curso
let ALL_RUNS = [];     // todas las pruebas guardadas (para comentarios por nodo)
let DRAFT = null;      // paso en edición

/* ------------------------------------------------------------------ util */
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.classList.remove("hidden");
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.add("hidden"), 2600);
}
function modal(html) { $("#modal-body").innerHTML = html; $("#modal").classList.remove("hidden"); }
function closeModal() { if ($("#modal").dataset.bloqueado) return; $("#modal").classList.add("hidden"); }
function showImage(src) { modal(`<img class="full" src="${src}" alt="Pantallazo">`); }
/* Cuando la app se abre dentro de un visor embebido (iframe) no hay descargas ni diálogos del navegador: se usan diálogos propios */
const EMBEDDED = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
function ask(msg) {
  return new Promise(res => {
    const d = document.createElement("div");
    d.className = "modal"; d.style.zIndex = 80;
    d.innerHTML = `<div class="modal-box ask-box"><p class="ask-kicker">Confirmar</p><p class="ask-msg"></p>
      <div class="row"><span class="spacer"></span><button class="btn" data-a="0">Cancelar</button><button class="btn primary" data-a="1">Aceptar</button></div></div>`;
    d.querySelector(".ask-msg").textContent = msg;
    d.querySelectorAll("[data-a]").forEach(b => b.onclick = () => { d.remove(); res(b.dataset.a === "1"); });
    document.body.appendChild(d); d.querySelector('[data-a="1"]').focus();
  });
}
function download(name, content, type) {
  if (EMBEDDED && typeof content === "string") {
    const isHtml = (type || "").includes("html");
    modal(`<h2 style="margin-top:0">${name.replace(/[<>&]/g, "")}</h2>
      <p class="muted">En la versión web las descargas están bloqueadas. ${isHtml ? "Aquí está el informe; use «Copiar HTML» y guárdelo como archivo .html, o abra la app local para descargarlo." : "Copie el contenido y guárdelo como archivo, o abra la app local para descargarlo."}</p>
      <div class="row" style="margin-bottom:10px"><span class="spacer"></span><button class="btn primary" id="dl-copy">Copiar ${isHtml ? "HTML" : "contenido"}</button></div>
      ${isHtml ? `<iframe id="dl-frame" style="width:min(1000px,90vw);height:65vh;border:1px solid #ddd;border-radius:10px"></iframe>` : `<textarea id="dl-text" readonly style="width:min(1000px,90vw);height:55vh;font:12px monospace"></textarea>`}`);
    if (isHtml) $("#dl-frame").srcdoc = content; else $("#dl-text").value = content;
    $("#dl-copy").onclick = async () => { try { await navigator.clipboard.writeText(content); toast("Copiado"); } catch (e) { toast("No se pudo copiar"); } };
    return;
  }
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function nodeLabel(id, ver) { return id === "FIN" ? "FIN" : `${id} · ${nodeName(id, ver)}`; }

/* Reduce el pantallazo a máx. 1600 px y JPEG para que el almacenamiento no crezca demasiado */
function compressImage(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 1600, k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        res({ name: file.name || "pantallazo.png", data: c.toDataURL("image/jpeg", 0.85), at: new Date().toISOString() });
      };
      img.onerror = rej; img.src = r.result;
    };
    r.onerror = rej; r.readAsDataURL(file);
  });
}

/* ------------------------------------------------------------------ lógica de ruta */
function expectedNext(nodeId, d, run) {
  const node = NODES[nodeId];
  if (d.rule) return GLOBAL_RULES.find(r => r.id === d.rule).to;
  let to = null;
  if (node.questions) {
    if (!node.qs.every(q => d.answers[q.id])) return null;
    to = nodeId === "P1" ? ["H1", "H2", "N9"][prioridadP1(d.answers) - 1] : node.route(d.answers, { ...run });
  } else if (node.multi) {
    if (!d.selected.length) return null;
    to = node.route(d.selected, run);
  } else {
    const o = node.opts.find(o => o.label === d.selected[0]);
    if (!o) return null;
    to = o.to;
  }
  if (node.redirect) to = node.redirect(run) || to;
  return to;
}

function answerText(step) {
  if (step.rule) return "Regla global: " + GLOBAL_RULES.find(r => r.id === step.rule).label;
  if (step.answers && Object.keys(step.answers).length)
    return Object.entries(step.answers).map(([k, v]) => `${k}: ${v}`).join(" · ");
  return step.selected.join(", ");
}

function newDraft(nodeId) {
  const d = { nodeId, selected: [], answers: {}, rule: null, verdict: null, note: "", realNode: "", followReal: true, shots: [] };
  if (nodeId === "P1" && RUN.flags.incumplio) d.answers.A5 = "Sí";
  return d;
}

function runStats(run) {
  const ok = run.steps.filter(s => s.verdict === "Cumple").length;
  const ko = run.steps.filter(s => s.verdict === "No cumple").length;
  const shots = run.steps.reduce((n, s) => n + s.shots.length, 0) + (run.finalShots?.length || 0);
  return { ok, ko, shots, total: run.steps.length };
}

/* ------------------------------------------------------------------ vistas */
async function render() {
  const app = $("#app");
  // sin sesión solo se muestra el ingreso
  document.body.classList.toggle("sin-sesion", !Auth.user);
  $("#userbox").innerHTML = userBox();
  if (!Auth.user) { app.innerHTML = viewLogin(); bindLogin(); return; }
  Auth.touch();
  const mc = $("#mi-clave"); if (mc) mc.onclick = () => pedirCambioClave(false);
  const nc = $("#nube-conectar"); if (nc) nc.onclick = () => Nube.pedirConexion(true);
  const lo = $("#logout"); if (lo) lo.onclick = async () => { saveDraftFields(); if (RUN) await persist(); await Auth.logout(); RUN = null; DRAFT = null; render(); };
  const vistas = Auth.vistas();
  if (!vistas.includes(VIEW)) VIEW = vistas[0];
  $$(".tab").forEach(t => { t.classList.toggle("active", t.dataset.view === VIEW); t.hidden = !vistas.includes(t.dataset.view); });
  if (VIEW === "ejecutar") { try { ALL_RUNS = await DB.all(); } catch { ALL_RUNS = []; } }
  if (VIEW === "ejecutar") app.innerHTML = !Auth.can("ejecutar") ? viewSoloConsulta() : RUN ? (RUN.current === "FIN" ? viewFinish() : viewRun()) : viewSetup();
  if (VIEW === "trazabilidad") app.innerHTML = await viewTrazabilidad();
  if (VIEW === "seguimiento") app.innerHTML = await viewSeguimiento();
  if (VIEW === "validacion") app.innerHTML = await viewValidacion();
  if (VIEW === "historial") app.innerHTML = await viewHistory();
  if (VIEW === "cobertura") app.innerHTML = await viewCoverage();
  bindView();
  $$("[data-zoom]").forEach(i => i.onclick = () => showImage(i.src));
  bindPanel();
  if (VIEW === "validacion") bindValidacion();
  if (VIEW === "trazabilidad") bindTrazabilidad();
  if (VIEW === "seguimiento") bindSeguimiento();
  const tabAct = $(".tab.active"); if (tabAct) { const nav = tabAct.parentElement; if (nav.scrollWidth > nav.clientWidth) nav.scrollLeft = tabAct.offsetLeft - (nav.clientWidth - tabAct.offsetWidth) / 2; }
  const chipCur = $(".rb-chips .cur"); if (chipCur) { const box = chipCur.parentElement; box.scrollLeft = chipCur.offsetLeft - box.clientWidth / 2; }
  if (VIEW === "ejecutar") { scrollTimeline(); if (RUN) scrollFlowTo(RUN.current === "FIN" ? (RUN.steps.at(-1)?.nodeId || "Na") : RUN.current); }
}

function bindPanel() {
  $$("[data-panel]").forEach(b => b.onclick = () => { saveDraftFields(); localStorage.setItem("salvia-panel", b.dataset.panel); render(); });
  $$(".flow .nd").forEach(g => {
    const open = () => {
      const id = g.dataset.node, n = NODES[id];
      if (!n) return;
      const steps = RUN ? RUN.steps.map((s, i) => ({ ...s, i })).filter(s => s.nodeId === id) : [];
      const dest = n.opts && !n.multi ? n.opts.map(o => `<li>${esc(o.label)} <b>→ ${o.to}</b></li>`).join("") : `<li>${esc(n.rutaTexto || "")}</li>`;
      modal(`<div class="step" style="max-width:640px">
        <div class="node-head"><span class="node-id">${id}</span><div><div class="node-name">${esc(n.nombre)}</div><div class="muted small">${esc(n.tipo)} · ${esc(stageName(id))}</div></div></div>
        <div class="bubble"><span class="bubble-lbl">El bot debe decir</span>${esc(n.msg)}</div>
        <dl class="meta"><dt>Regla</dt><dd>${esc(n.regla)}</dd><dt>Dato a guardar</dt><dd>${esc(n.datos)}</dd></dl>
        <div class="section-title">Opciones y destinos</div><ul class="optlist">${dest}</ul>
        ${steps.length ? `<div class="section-title">En esta prueba</div>${steps.map(s => `<p><span class="pill ${s.verdict === "Cumple" ? "Pasa" : "Falla"}">${s.verdict}</span> Paso ${s.i + 1}: ${esc(answerText(s))} → ${s.nextUsed}${s.note ? `<br><span class="muted small">${esc(s.note)}</span>` : ""}</p>${s.shots.map(sh => `<img src="${sh.data}" style="height:90px;border-radius:6px;margin:2px">`).join("")}`).join("")}` : ""}
      </div>`);
    };
    g.onclick = open; g.onkeydown = (e) => { if (e.key === "Enter") open(); };
  });
}

/* --- rol de consulta */
function viewSoloConsulta() {
  return `<section class="card empty"><img src="logo-flor.png" alt="">
    <h2>Ingresó con rol de consulta</h2>
    <p class="muted">Puede revisar la validación del bot, el historial, la cobertura y la trazabilidad. Para registrar pruebas, ingrese con un usuario de rol Tester o Coordinación.</p>
    <div class="row" style="justify-content:center"><button class="btn primary" data-goto="validacion">Ver la validación del bot</button><button class="btn" data-goto="historial">Ver el historial</button></div>
  </section>`;
}

/* --- configurar prueba */
function viewSetup() {
  const last = JSON.parse(localStorage.getItem("salvia-tester") || "{}");
  const mods = [...new Set(CASES.map(c => c.modulo))];
  const pend = ALL_RUNS.filter(r => r.status === "en curso" && esArbolActual(r) && r.usuario && r.usuario.correo === Auth.user.correo);
  const caseOpts = mods.map(m => `<optgroup label="${esc(m)}">${CASES.filter(c => c.modulo === m).map(c => `<option value="${c.id}">${c.id} · ${esc(c.pasos.slice(0, 80))}</option>`).join("")}</optgroup>`).join("");
  // último resultado de cada caso con el árbol vigente, para saber qué falta por probar
  const ultimo = {};
  ALL_RUNS.filter(r => r.caseId && r.status !== "en curso" && esArbolActual(r)).sort((a, b) => a.start.localeCompare(b.start)).forEach(r => ultimo[r.caseId] = r.result);
  const estadoDe = (id) => ultimo[id] === "Pasa" ? "pasa" : ultimo[id] ? "falla" : "pendiente";
  const nPend = CASES.filter(c => estadoDe(c.id) === "pendiente").length;
  const nFalla = CASES.filter(c => estadoDe(c.id) === "falla").length;
  const ETQ = { pendiente: "Sin probar", pasa: "Pasa", falla: "Falla" };
  // la plataforma asigna sola la siguiente prueba del plan, en orden: primero las que faltan, luego las que fallaron
  const ocupados = new Set(ALL_RUNS.filter(r => r.status === "en curso" && r.caseId).map(r => r.caseId));
  const sigCaso = CASES.find(c => estadoDe(c.id) === "pendiente" && !ocupados.has(c.id))
    || CASES.find(c => estadoDe(c.id) === "falla" && !ocupados.has(c.id)) || null;
  const hechos = CASES.length - nPend;
  const puedeElegir = ["Administrador", "Coordinación"].includes(Auth.user.rol);
  const pickItems = mods.map(m => `<li class="pk-mod">${esc(m)}</li>` + CASES.filter(c => c.modulo === m).map(c => {
    const st = estadoDe(c.id);
    return `<li><button type="button" class="pk-item" data-pick="${c.id}" data-estado="${st}" data-crit="${c.prioridad === "Crítica" ? 1 : 0}"
      data-texto="${esc((c.id + " " + c.modulo + " " + c.pasos + " " + c.ruta).toLowerCase())}">
      <b>${c.id}</b><span class="pk-txt">${esc(c.pasos)}</span>
      <span class="pk-tags">${c.prioridad === "Crítica" ? `<i class="pk-crit">Crítica</i>` : ""}<i class="pk-st ${st}">${ETQ[st]}</i></span>
    </button></li>`; }).join("")).join("");
  const nodeOpts = NODE_ORDER.map(id => `<option value="${id}" ${id === "Na" ? "selected" : ""}>${esc(nodeLabel(id))}</option>`).join("");
  return `
  ${cycleBar(null, [])}
  <div class="run-grid">
    <section class="card stack">
      <div>
        <h2>Nueva prueba</h2>
        <p class="muted">Recorra el árbol al mismo tiempo que conversa con el chatbot real. En cada nodo registre la respuesta, si el bot <b>cumple</b> o <b>no cumple</b> y el pantallazo.</p>
        ${pend.length ? `<p class="pend">Tiene ${pend.length} prueba${pend.length === 1 ? "" : "s"} en curso: ${pend.map(r => `<button class="link" data-resume="${r.id}">${esc(r.caseId || "libre")} · ${fmtDate(r.start)}</button>`).join(" · ")}</p>` : ""}
      </div>
      <form id="setup" class="form">
        <div class="full siguiente">
          ${sigCaso ? `
          <div class="sg-head"><span>Siguiente prueba del plan</span><b>${hechos} de ${CASES.length} probadas</b></div>
          <div class="sg-bar"><i style="width:${Math.round(hechos / CASES.length * 100)}%"></i></div>
          <div class="sg-case"><b>${sigCaso.id}</b><span>${esc(sigCaso.modulo)}</span>${sigCaso.prioridad === "Crítica" ? `<i class="pk-crit">Crítica</i>` : ""}${estadoDe(sigCaso.id) === "falla" ? `<i class="pk-st falla">Repetir: falló</i>` : ""}</div>
          <p class="muted small">La plataforma toma los casos en orden; al terminar éste sigue con el próximo.</p>`
          : `<div class="sg-head"><span>Plan de pruebas</span><b>Todas las pruebas están hechas y pasan</b></div><p class="muted small">Puede hacer un recorrido libre.</p>`}
        </div>
        <details class="full picker-d ${puedeElegir ? "" : "hidden"}"><summary>Elegir otro caso (coordinación)</summary>
        <div class="picker">
          <div class="pk-head">
            <span class="pk-lbl">Caso del plan de pruebas</span>
            ${nPend ? `<button type="button" class="btn small" id="pk-next">Tomar el siguiente pendiente</button>` : ""}
          </div>
          <select name="caseId" class="hidden" aria-hidden="true" tabindex="-1"><option value="">— Recorrido libre (sin caso) —</option>${caseOpts}</select>
          <div class="pk-tools">
            <input type="search" id="pk-buscar" placeholder="Buscar por código, nodo o texto (ej. RC1, ubicación)">
            <div class="pk-chips" role="group" aria-label="Filtrar casos">
              <button type="button" data-pkf="pendiente" class="${nPend ? "on" : ""}">Sin probar <span>${nPend}</span></button>
              <button type="button" data-pkf="crit">Críticos <span>${CASES.filter(c => c.prioridad === "Crítica").length}</span></button>
              <button type="button" data-pkf="falla">Con falla <span>${nFalla}</span></button>
              <button type="button" data-pkf="todos" class="${nPend ? "" : "on"}">Todos <span>${CASES.length}</span></button>
            </div>
          </div>
          <ul class="pk-list" id="pk-list">
            <li><button type="button" class="pk-item pk-libre" data-pick="" data-estado="libre" data-crit="0" data-texto="recorrido libre"><b>Libre</b><span class="pk-txt">Recorrido libre, sin caso del plan</span></button></li>
            ${pickItems}
          </ul>
          <p class="pk-vacio hidden" id="pk-vacio">No hay casos con ese filtro.</p>
        </div></details>
        <div class="full" id="case-preview"></div>
        <label class="f">Tester <input name="tester" required readonly value="${esc(Auth.user.nombre)}" title="Se toma de la sesión"></label>
        <label class="f">Canal
          <select name="canal">${CANALES.map(c => `<option ${c === last.canal ? "selected" : ""}>${c}</option>`).join("")}</select>
        </label>
        <div class="full canal-web ${last.canal === "Página web" ? "" : "hidden"}" id="canal-web">
          <p class="cw-tit">Prueba desde la página web</p>
          <ol class="cw-pasos">
            <li>Abra la página donde está publicado el chatbot.</li>
            <li>Pulse el botón del chatbot para abrir la conversación.</li>
            <li>Converse como lo haría una persona y registre aquí cada nodo, igual que en WhatsApp.</li>
          </ol>
          <div class="cw-url">
            <label class="f">Dirección de la página <input name="url" type="url" value="${esc(last.url || "")}" placeholder="https://..."></label>
            <a class="btn small" id="cw-abrir" target="_blank" rel="noopener" href="${esc(last.url || "#")}">Abrir la página</a>
          </div>
        </div>
        <label class="f">Versión del bot
          <select name="version">${VERSIONES_BOT.map(v => `<option ${v === last.version ? "selected" : ""}>${v}</option>`).join("")}</select>
        </label>
        <label class="f">Ambiente
          <select name="ambiente">${AMBIENTES.map(a => `<option ${a === last.ambiente ? "selected" : ""}>${a}</option>`).join("")}</select>
        </label>
        <label class="f">Iniciar en el nodo <select name="start">${nodeOpts}</select></label>
        <label class="f">Hora de la prueba <input name="hora" type="time" value="${horaActual()}" title="Se toma la hora actual; cámbiela solo si la prueba simula otra hora"></label>
        <div class="full"><button class="btn primary big" type="submit">Iniciar recorrido →</button></div>
      </form>
    </section>
    <div class="sidepanel" id="setup-side">${setupSide(null)}</div>
  </div>`;
}

function setupSide(c) {
  const plan = caseRouteList(c);
  const first = plan[0] || "Na";
  return `<section class="card mapcard setup-map">
      <div class="map-head">
        <h3>Ciclo del árbol</h3>
        <div class="legend">
          <span><i class="lg cur"></i>Nodo actual</span><span><i class="lg next"></i>Siguientes posibles</span>
          <span><i class="lg ok"></i>Cumple</span><span><i class="lg ko"></i>No cumple</span><span><i class="lg route"></i>Ruta del caso</span>
        </div>
      </div>
      <details class="how-d"><summary>Cómo se diligencia</summary>
        <ol class="how">
          <li><b>Escoja el caso</b> del plan o haga un recorrido libre.</li>
          <li><b>Converse con el chatbot real</b> y, en cada paso, marque la respuesta que usó.</li>
          <li><b>Marque si cumple o no</b>: el mensaje, las opciones y el destino coinciden con el árbol.</li>
          <li><b>Adjunte el pantallazo</b> y continúe. El diagrama numera cada paso.</li>
          <li>Al final, <b>guarde el resultado</b> y descargue el informe con las evidencias.</li>
        </ol>
      </details>
      ${c ? `<div class="trail plan-chips"><span class="muted small" style="margin-right:6px">Ruta esperada ${c.id}:</span>${plan.map((id, i) => `${i ? "<i>›</i>" : ""}<span class="pc">${id}</span>`).join("")}</div>` : ""}
      <div class="flow-wrap">${flowSVG({ current: first, route: new Set(plan) })}</div>
    </section>`;
}

function caseBox(c) {
  if (!c) return "";
  return `<div class="case-box">
    <div class="row"><b>${c.id}</b><span class="muted">${esc(c.modulo)}</span><span class="peso ${c.prioridad === "Crítica" ? "Crítica" : "Moderada"}">${c.prioridad}</span>${c.cp ? `<span class="muted">${c.cp}</span>` : ""}${c.hz ? `<span class="muted">${c.hz}</span>` : ""}</div>
    <p><b>Ruta:</b> ${esc(c.ruta)}</p>
    ${c.precondicion && c.precondicion !== "—" ? `<p><b>Precondición:</b> ${esc(c.precondicion)}</p>` : ""}
    <p><b>Pasos:</b> ${esc(c.pasos)}</p>
    <p><b>Esperado:</b> ${esc(c.esperado)}</p>
    <p class="muted"><b>Datos:</b> ${esc(c.datos)} · <b>Canal:</b> ${esc(c.canal)}</p>
  </div>`;
}

function statusBar() {
  const st = runStats(RUN), c = findCase(RUN.caseId);
  const flags = Object.keys(RUN.flags).filter(f => f !== "prioridad1");
  return `<div class="statusbar">
    <div class="sb-case"><span class="muted">Caso</span><b>${c ? c.id : "Libre"}</b>${c ? `<button class="link" id="toggle-case">ver detalle</button>` : ""}</div>
    <div><span class="muted">Tester</span><b>${esc(RUN.usuario ? RUN.usuario.nombre : RUN.tester || "—")}</b></div>
    <div><span class="muted">Canal</span><b>${esc(RUN.canal)}</b></div>
    <div class="sb-k ok"><b>${st.ok}</b><span>cumple</span></div>
    <div class="sb-k ko"><b>${st.ko}</b><span>no cumple</span></div>
    <div class="sb-k"><b>${st.shots}</b><span>pantallazos</span></div>
    <button class="btn small newrun" id="new-run">+ Nueva prueba</button>
    <div class="flags">${flags.map(f => `<span class="flag">${FLAG_LABELS[f] || f}</span>`).join("")}${RUN.prioridad ? `<span class="flag p${RUN.prioridad}">Prioridad ${RUN.prioridad}</span>` : ""}</div>
  </div>
  <div id="case-detail" class="${RUN._showCase ? "" : "hidden"}">${caseBox(c)}</div>`;
}

/* Barra fija de la prueba en curso: caso, ruta esperada con avance, conteos y acciones */
function runBar(finished) {
  const st = runStats(RUN), c = findCase(RUN.caseId);
  const plan = caseRouteList(c);
  const visited = {};
  RUN.steps.forEach(s => visited[s.nodeId] = visited[s.nodeId] === "ko" || s.verdict === "No cumple" ? "ko" : "ok");
  const chips = plan.length ? plan : [...new Set([...RUN.steps.map(s => s.nodeId), ...(finished ? [] : [RUN.current])])];
  const pctRuta = plan.length ? Math.round(plan.filter(id => visited[id]).length / plan.length * 100) : null;
  const flags = Object.keys(RUN.flags).filter(f => f !== "prioridad1");
  return `<div class="runbar">
    <div class="rb-case"><span>Caso</span><b>${c ? c.id : "Libre"}</b>${c ? `<button class="link" id="toggle-case">${RUN._showCase ? "ocultar" : "ver detalle"}</button>` : ""}${RUN.url ? `<a class="link rb-web" href="${esc(RUN.url)}" target="_blank" rel="noopener">abrir la página</a>` : ""}</div>
    <div class="rb-route">
      <div class="rb-head"><span>${finished ? "Recorrido terminado" : `Paso ${RUN.steps.length + 1} · ${esc(stageName(RUN.current) || "")}`}</span>
        ${pctRuta !== null ? `<b>${pctRuta}% de la ruta del caso</b>` : `<b>Recorrido libre</b>`}
        ${flags.map(f => `<span class="flag">${FLAG_LABELS[f] || f}</span>`).join("")}</div>
      <div class="rb-chips">${chips.map((id, i) => { const k = RUN.steps.map(s => s.nodeId).lastIndexOf(id); const cls = `pc ${!finished && id === RUN.current ? "cur" : visited[id] || ""}`;
        return `${i ? "<i>›</i>" : ""}${k >= 0 && (finished || id !== RUN.current) ? `<button type="button" class="${cls}" data-volver="${k}" title="Volver a ${id} para revisarlo">${id}</button>` : `<span class="${cls}">${id}</span>`}`; }).join("")}</div>
    </div>
    <div class="rb-k" >${conteos(st)}</div>
    <div class="rb-btns">${!finished ? `<button class="btn small rb-corr" id="btn-corregir" title="Cambiar caso, canal, versión, ambiente u hora">Corregir datos</button>` : ""}<button class="btn small rb-new" id="new-run">+ Nueva</button></div>
  </div>
  <div id="case-detail" class="${RUN._showCase ? "" : "hidden"}">${caseBox(c)}</div>`;
}

/* --- recorrido */
function viewRun() {
  const node = NODES[RUN.current];
  const d = DRAFT;
  const exp = expectedNext(RUN.current, d, RUN);
  const c = findCase(RUN.caseId);

  let answerHtml = "";
  if (node.questions) {
    answerHtml = node.qs.map(q => `
      <div class="q">
        <div class="q-text">${q.id.length <= 2 ? `<b>${q.id}.</b> ` : ""}${esc(q.text)}${q.peso ? `<span class="peso ${q.peso}">${q.peso}</span>` : ""}
          ${RUN.current === "P1" && q.id === "A5" && RUN.flags.incumplio ? `<span class="muted"> · precargada desde N8a</span>` : ""}</div>
        <div class="opts">${q.answers.map(a => `<button class="opt ${d.answers[q.id] === a ? "sel" : ""}" data-q="${q.id}" data-a="${esc(a)}">${esc(a)}</button>`).join("")}</div>
      </div>`).join("");
    if (RUN.current === "P1" && node.qs.every(q => d.answers[q.id])) {
      const npnd = Object.values(d.answers).filter(v => v === "Prefiero no decir").length;
      answerHtml += `<div class="note-calc">Prioridad calculada: <b>${prioridadP1(d.answers)}</b>${npnd ? ` · ${npnd} «Prefiero no decir» (regla no definida en el árbol)` : ""}</div>`;
    }
  } else {
    answerHtml = `<div class="opts">${node.opts.map(o => {
      const sel = d.selected.includes(o.label);
      return `<button class="opt ${sel ? "sel" : ""}" data-opt="${esc(o.label)}">${node.multi ? `<i class="chk">${sel ? "✓" : ""}</i>` : ""}${esc(o.label)}${node.multi ? "" : `<small>→ ${node.redirect ? "según el perfil de N3" : o.to}</small>`}</button>`;
    }).join("")}</div>
    ${node.multi ? `<p class="muted small">Puede elegir varias · ${esc(node.rutaTexto)}</p>` : ""}`;
  }
  const realOpts = ["", ...NODE_ORDER, "FIN"].map(id => `<option value="${id}" ${d.realNode === id ? "selected" : ""}>${id ? esc(nodeLabel(id)) : "— Igual al esperado —"}</option>`).join("");

  return `
  ${runBar(false)}
  <div class="run-grid">
    <section class="card step">
      <div class="node-head">
        <span class="node-id">${RUN.current}</span>
        <div><div class="node-name">${esc(node.nombre)}</div><div class="muted small">${esc(node.tipo)} · ${esc(stageName(RUN.current))}</div></div>
      </div>
      ${(() => { const c = findCase(RUN.caseId); if (!c) return "";
        return `<div class="que-prueba">
          <p class="qp-tit">Lo que dice la prueba ${c.id}${c.prioridad === "Crítica" ? ` <i class="pk-crit">Crítica</i>` : ""}</p>
          <p><b>Qué hacer:</b> ${esc(c.pasos)}</p>
          <p><b>Resultado esperado:</b> ${esc(c.esperado)}</p>
          ${c.datos ? `<p class="muted small"><b>Datos a verificar:</b> ${esc(c.datos)}</p>` : ""}
        </div>`; })()}
      <div class="chat-bot">
        <span class="bubble-lbl">Texto que debe mostrar el bot en ${RUN.current}</span>
        <div class="bubble">${esc(node.msg)}</div>
        ${(() => { const bot = node.opts.filter(o => !/^Responde con texto libre/i.test(o.label)); return bot.length ? `<div class="chat-opts">${bot.map(o => `<span>${esc(o.label)}</span>`).join("")}</div>` : ""; })()}
      </div>
      <details class="meta-d"><summary>Regla y dato a verificar</summary>
        <dl class="meta"><dt>Regla</dt><dd>${esc(node.regla)}</dd><dt>Dato a guardar</dt><dd>${esc(node.datos)}</dd></dl>
      </details>

      <div class="stepblock">
        <div class="section-title"><span>1</span>¿Qué respondió en el chatbot?</div>
        ${answerHtml}
        <p class="cambiar-hint">Puede cambiar la respuesta o la evaluación las veces que necesite antes de guardar: toque otra opción, o la misma para quitarla.</p>
        <div class="expected ${exp ? "" : "pending"}"><span>Según el árbol, el bot debe ir a</span><b>${exp ? esc(nodeLabel(exp)) : "—"}</b>
          ${exp && NODES[exp] && NODES[exp].msg ? `<div class="exp-msg"><small>Y debe mostrar este texto</small>«${esc(NODES[exp].msg)}»</div>` : ""}</div>
      </div>

      <div class="stepblock">
        <div class="section-title"><span>2</span>¿El bot cumple?</div>
        <div class="verdict">
          <button class="vbtn ok ${d.verdict === "Cumple" ? "sel" : ""}" data-v="Cumple">Cumple</button>
          <button class="vbtn ko ${d.verdict === "No cumple" ? "sel" : ""}" data-v="No cumple">No cumple</button>
        </div>
        ${d.verdict === "No cumple" ? `
          <div class="form" style="margin-top:10px">
            <label class="f full">¿A qué nodo fue realmente el bot? <select id="realNode">${realOpts}</select></label>
            <label class="chkline full"><input type="checkbox" id="followReal" ${d.followReal ? "checked" : ""}> Continuar la prueba desde ese nodo</label>
          </div>` : ""}
      </div>

      <div class="stepblock">
        <div class="section-title"><span>3</span>Evidencia</div>
        <div class="evid" id="dropzone">
          <button class="btn primary" id="btn-attach">Adjuntar pantallazo</button>
          <input type="file" id="file" accept="image/*" multiple hidden>
          <div class="muted small">o pegue con Ctrl + V / arrastre la imagen aquí</div>
          ${d.shots.length ? `<div class="thumbs">${d.shots.map((s, i) => `<div class="thumb"><img src="${s.data}" data-full="${i}" alt="Pantallazo ${i + 1}"><button data-del="${i}" title="Quitar">×</button></div>`).join("")}</div>` : ""}
        </div>
        <div class="note-row"><button class="btn small" id="gen-note" type="button">Generar comentario</button><span class="muted small">Redacta la observación según la respuesta, el resultado y el destino; puede editarla.</span></div>
        <textarea id="note" placeholder="Observaciones: qué se vio, diferencias con el árbol, textos incorrectos…">${esc(d.note)}</textarea>
      </div>

      <div class="stepblock">
        ${Auth.user && Auth.user.rol === "Administrador" ? `<details class="node-hist"><summary>Pruebas y comentarios de ${RUN.current} en el flujo</summary>${nodeHistory(RUN.current)}</details>` : ""}
      </div>

      <div class="actions sticky-actions">
        ${RUN.steps.length ? `<button class="btn ghost" id="btn-undo">Deshacer paso</button>` : `<button class="btn ghost" id="btn-cancelar" title="Descarta esta prueba y vuelve a elegir el caso">Deshacer prueba</button>`}
        <button class="btn ghost danger" id="btn-end">Terminar aquí</button>
        <span class="spacer"></span>
        <button class="btn primary big" id="btn-next">Guardar y continuar →</button>
      </div>
    </section>
    ${sidePanel(RUN, { draft: d, expected: exp })}
  </div>`;
}

/* Pruebas, comentarios, recorridos, defectos y hallazgos que tocan un nodo */
function nodeHistory(id) {
  const prev = [];
  // solo pruebas del árbol vigente: los IDs del árbol anterior significan otra cosa
  ALL_RUNS.filter(esArbolActual).forEach(r => r.steps.forEach((s, i) => { if (s.nodeId === id && !(RUN && r.id === RUN.id && i >= RUN.steps.length)) prev.push({ ...s, run: r, n: i + 1 }); }));
  const recs = (typeof VAL !== "undefined" ? VAL.recorridos : []).filter(r => r.obtenido.split(" > ").includes(id));
  // los defectos de la primera versión se ubican en la versión final con «nodo3»
  const defs = (typeof VAL !== "undefined" ? VAL.defectos : []).filter(d => d.estado !== "No aplica"
    && ((d.arbol && d.arbol !== TREE_VERSION) ? (d.nodo3 || "") : d.nodo).split(/[ ,→]+/).includes(id));
  const hzs = (typeof VAL !== "undefined" ? VAL.hallazgos : []).filter(h => (h.nodo.match(/\b[A-Z]+\d+[a-z]?\b/g) || []).includes(id));
  const blk = (t, n, body) => `<div class="nh-blk"><div class="nh-t">${t} <span class="muted small">(${n})</span></div>${body}</div>`;
  let html = "";
  html += blk("Pruebas anteriores en el bot", prev.length, prev.length ? prev.slice(-6).reverse().map(s => `<div class="nh-item">
      <span class="pill ${s.verdict === "Cumple" ? "Pasa" : "Falla"}">${s.verdict}</span>
      <b>${esc(s.run.caseId || "libre")}</b> <span class="muted small">${esc(s.run.canal)} · ${fmtDate(s.at || s.run.start)}</span>
      <div class="small">${esc(answerText(s))} → ${s.realNode && s.realNode !== s.expected ? `${s.realNode} (esperado ${s.expected})` : esc(s.nextUsed || "")}</div>
      ${s.note ? `<div class="nh-note">«${esc(s.note)}»</div>` : ""}
      ${(s.shots || []).length ? `<div class="tl-shots">${s.shots.map(x => `<img src="${x.data}" data-zoom alt="Pantallazo">`).join("")}</div>` : ""}
    </div>`).join("") : `<p class="muted small">Este nodo aún no se ha probado en el bot.</p>`);
  html += blk("Recorridos de verificación del proceso", recs.length, recs.length ? `<div class="nh-recs">${recs.map(r => `<span class="pc ${r.ok ? "ok" : "ko"}" title="${esc(r.obtenido)}">${r.id} · ${esc(r.nombre)}</span>`).join("")}</div>` : `<p class="muted small">Ningún recorrido pasa por este nodo.</p>`);
  if (defs.length) html += blk("Defectos abiertos", defs.length, defs.map(d => `<div class="nh-item"><span class="peso ${["Crítica", "Alta"].includes(d.sev) ? "Crítica" : "Moderada"}">${d.sev}</span> <b>${d.id}</b> <span class="small">${esc(d.desc)}</span></div>`).join(""));
  if (hzs.length) html += blk("Hallazgos del árbol", hzs.length, hzs.map(h => `<div class="nh-item"><b>${h.id}</b> <span class="small">${esc(h.hallazgo)}</span></div>`).join(""));
  return html;
}

function generateNote() {
  const node = NODES[RUN.current], d = DRAFT;
  const exp = expectedNext(RUN.current, d, RUN);
  const ans = d.rule ? `la regla global «${GLOBAL_RULES.find(r => r.id === d.rule).label}»` : `«${answerText(d)}»`;
  const dest = exp ? `${exp}${NODES[exp] ? ` (${NODES[exp].nombre})` : ""}` : "el siguiente nodo";
  if (!exp) return "Pendiente: marque la respuesta usada en el chatbot para generar el comentario.";
  if (d.verdict === "Cumple") return `El bot mostró el mensaje de ${RUN.current} (${node.nombre}) y, con ${ans}, pasó a ${dest}, como indica la versión final del árbol. El dato «${node.datos}» debe quedar guardado.`;
  if (d.verdict === "No cumple") {
    const real = d.realNode ? `y fue a ${d.realNode}${NODES[d.realNode] ? ` (${NODES[d.realNode].nombre})` : ""}` : "y no avanzó (sin respuesta o con un mensaje distinto)";
    return `No cumple: con ${ans} el bot debía ir a ${dest} ${real}. Revisar el mensaje y la regla de ${RUN.current}: «${node.regla}».`;
  }
  return `Con ${ans} el destino esperado es ${dest}. Falta marcar si el bot cumple.`;
}

/* --- cierre */
function viewFinish() {
  const st = runStats(RUN);
  const auto = st.ko ? "Falla" : "Pasa";
  if (!RUN.result) RUN.result = auto;
  const c = findCase(RUN.caseId);
  return `
  ${runBar(true)}
  <div class="run-grid">
    <section class="card step stack">
      <div class="done-head ${auto}">
        <div><p class="dh-kicker">Fin del recorrido</p><h2>${auto === "Pasa" ? "El bot siguió el árbol" : "El bot no siguió el árbol en todos los pasos"}</h2>
        <p class="muted">${st.total} paso${st.total === 1 ? "" : "s"} · ${st.ok} cumple${st.ok === 1 ? "" : "n"} · ${st.ko} no cumple${st.ko === 1 ? "" : "n"}</p></div>
        <span class="dh-res">${auto}</span></div>
      ${caseBox(c)}
      <div class="form">
        <label class="f">Resultado del caso
          <select id="result">${["Pasa", "Falla", "Bloqueado"].map(r => `<option ${RUN.result === r ? "selected" : ""}>${r}</option>`).join("")}</select>
          <span class="muted small">Sugerido según los pasos: ${auto}</span>
        </label>
        <label class="f">ID de defecto (si falla) <input id="defect" value="${esc(RUN.defect || "")}" placeholder="DEF-001"></label>
        <label class="f full">Conclusión <textarea id="final-note">${esc(RUN.finalNote || "")}</textarea></label>
      </div>
      <div class="evid" id="dropzone">
        <button class="btn primary" id="btn-attach">Adjuntar pantallazo final</button>
        <input type="file" id="file" accept="image/*" multiple hidden>
        ${(RUN.finalShots || []).length ? `<div class="thumbs">${RUN.finalShots.map((s, i) => `<div class="thumb"><img src="${s.data}" data-full="${i}"><button data-del="${i}">×</button></div>`).join("")}</div>` : ""}
      </div>
      <div class="actions">
        <button class="btn ghost" id="btn-undo">Volver al último paso</button>
        <span class="spacer"></span>
        <button class="btn primary big" id="btn-save">Guardar y seguir con la siguiente prueba →</button>
      </div>
    </section>
    ${sidePanel(RUN, { finished: true })}
  </div>`;
}

async function startAt(id) {
  if (RUN && !await ask("Hay una prueba en curso. Quedará guardada «en curso» en el Historial. ¿Iniciar una nueva desde " + id + "?")) return;
  const last = JSON.parse(localStorage.getItem("salvia-tester") || "{}");
  startRun({ caseId: "", tester: Auth.user.nombre, canal: CANALES.includes(last.canal) ? last.canal : CANALES[0], version: VERSIONES_BOT.includes(last.version) ? last.version : VERSIONES_BOT[0], ambiente: AMBIENTES.includes(last.ambiente) ? last.ambiente : AMBIENTES[0], hora: horaActual(), start: id });
}

/* --- historial */
async function viewHistory() {
  const runs = (await DB.all()).sort((a, b) => b.start.localeCompare(a.start));
  if (!runs.length) return `<div class="card empty"><img src="logo-flor.png" alt=""><p>Aún no hay pruebas guardadas.</p></div>`;
  return `
  <section class="card">
    <div class="row" style="margin-bottom:12px">
      <h2 style="margin:0">Historial de pruebas</h2><span class="spacer"></span>
      ${Auth.can("exportar") ? `<span class="exp-fecha">Exportar
        <select id="exp-rango" title="Fecha de las pruebas a exportar"><option value="hoy"${EXP.fecha === "hoy" ? " selected" : ""}>Hoy</option><option value="dia"${EXP.fecha === "dia" ? " selected" : ""}>Un día…</option><option value="rango"${EXP.fecha === "rango" ? " selected" : ""}>Entre fechas…</option><option value="todas"${EXP.fecha === "todas" ? " selected" : ""}>Todas las fechas</option></select>
        <input type="date" id="exp-desde" title="${EXP.fecha === "rango" ? "Desde" : "Día"}" value="${EXP.desde}"${["dia", "rango"].includes(EXP.fecha) ? "" : " hidden"}>
        <span id="exp-a"${EXP.fecha === "rango" ? "" : " hidden"}>a</span>
        <input type="date" id="exp-hasta" title="Hasta" value="${EXP.hasta}"${EXP.fecha === "rango" ? "" : " hidden"}>
        <select id="exp-version" title="Versión del árbol"><option value="todas"${EXP.version === "todas" ? " selected" : ""}>Ambas versiones</option><option value="primera"${EXP.version === "primera" ? " selected" : ""}>Primera versión</option><option value="final"${EXP.version === "final" ? " selected" : ""}>Versión final</option></select></span>
      <button class="btn small" id="exp-csv">Exportar CSV</button>
      <button class="btn small" id="exp-json">${Auth.user.rol === "Tester" ? "Descargar mis pruebas" : "Respaldo (JSON)"}</button>` : ""}
      ${Auth.can("admin") ? `<label class="btn small">Importar respaldo<input type="file" id="imp-json" accept=".json" hidden></label>
      <button class="btn small danger" id="clear-all">Limpiar todo</button>` : ""}
    </div>
    <table class="hist">
      <thead><tr><th>Fecha</th><th>Caso</th><th>Registrada por</th><th>Canal</th><th>Pasos</th><th>Cumple / No</th><th>Pantallazos</th><th>Resultado</th><th></th></tr></thead>
      <tbody>
        ${runs.map(r => { const s = runStats(r); return `<tr>
          <td class="h-fecha">${(() => { const d = new Date(r.start); return `<b>${d.getDate()} ${["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"][d.getMonth()]} ${d.getFullYear()}</b><span>${d.toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" })}</span>`; })()}</td>
          <td>${r.caseId || "<span class='muted'>libre</span>"}</td>
          <td>${esc(r.usuario ? r.usuario.nombre : r.tester)}${r.usuario ? `<br><span class="muted small">${esc(r.usuario.rol)}</span>` : ""}</td><td>${esc(r.canal)}</td>
          <td><div class="h-ruta">${r.steps.slice(0, 6).map(x => `<span class="${x.verdict === "No cumple" ? "ko" : x.verdict === "Cumple" ? "ok" : ""}">${x.nodeId}</span>`).join("")}${r.steps.length > 6 ? `<span class="mas">+${r.steps.length - 6}</span>` : ""}</div></td>
          <td class="h-num"><span class="ok">${s.ok}</span> / <span class="ko">${s.ko}</span></td><td class="h-num">${s.shots}</td>
          <td>${r.status === "en curso" ? `<span class="pill curso">En curso</span>` : `<span class="pill ${r.result}">${r.result}</span>`}</td>
          <td class="h-acts">
            ${r.status === "en curso" && esArbolActual(r) && Auth.can("ejecutar") && (Auth.can("admin") || (r.usuario && r.usuario.correo === Auth.user.correo)) ? `<button class="btn small" data-resume="${r.id}">Reanudar</button>` : ""}
            <button class="btn small" data-detail="${r.id}">Ver</button>
            ${Auth.can("exportar") || Auth.can("verInforme") ? `<button class="btn small" data-report="${r.id}">Informe</button>` : ""}
            ${Auth.can("eliminar", r) ? `<button class="btn small danger icono" data-delete="${r.id}" title="Eliminar esta prueba" aria-label="Eliminar"><svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button>` : ""}
          </td></tr>`; }).join("")}
      </tbody>
    </table>
  </section>`;
}

/* --- cobertura */
async function viewCoverage() {
  const todas = await DB.all();
  const runs = todas.filter(esArbolActual);
  const anteriores = todas.length - runs.length;
  const visits = {};
  NODE_ORDER.forEach(id => visits[id] = { n: 0, ko: 0 });
  runs.forEach(r => (r.steps || []).forEach(s => { if (!visits[s.nodeId]) return; visits[s.nodeId].n++; if (s.verdict === "No cumple") visits[s.nodeId].ko++; }));
  const covered = NODE_ORDER.filter(id => visits[id].n).length;
  const byCase = {};
  runs.filter(r => r.caseId && r.status !== "en curso").sort((a, b) => a.start.localeCompare(b.start)).forEach(r => byCase[r.caseId] = r.result);
  const ejec = Object.keys(byCase).length, pasa = Object.values(byCase).filter(v => v === "Pasa").length;
  const crit = CASES.filter(c => c.prioridad === "Crítica");
  const critPasa = crit.filter(c => byCase[c.id] === "Pasa").length;
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  const mods = [...new Set(CASES.map(c => c.modulo))];
  return `
  <div class="stack">
    <section class="card">
      <h2>Pruebas a desarrollar</h2>
      ${anteriores ? `<p class="muted">${anteriores} prueba${anteriores === 1 ? "" : "s"} de la primera versión del árbol se conservan en el Historial y no cuentan aquí: los nodos cambiaron.</p>` : ""}
      <div class="kpis" style="grid-template-columns:repeat(4,1fr)">
        <div class="kpi"><b>${covered}/${NODE_ORDER.length}</b><span>Nodos recorridos</span></div>
        <div class="kpi"><b>${ejec}/${CASES.length}</b><span>Casos ejecutados</span></div>
        <div class="kpi"><b>${pct(pasa, ejec)}%</b><span>Casos que pasan</span></div>
        <div class="kpi"><b>${critPasa}/${crit.length}</b><span>Críticos en «Pasa»</span></div>
      </div>
      <div class="bar"><div style="width:${pct(covered, NODE_ORDER.length)}%"></div></div>
    </section>
    <section class="card">
      <h3>Nodos del árbol</h3>
      <p class="muted">Verde: recorrido y cumple · Rojo: al menos un «No cumple» · Blanco: sin recorrer.</p>
      <div class="nodegrid">${NODE_ORDER.map(id => { const v = visits[id]; return `<div class="nodechip ${v.ko ? "ko" : v.n ? "ok" : ""}" title="${esc(NODES[id].nombre)}"><div class="nc-top"><b>${id}</b><span class="nc-n">${v.n ? `${v.n} visita${v.n === 1 ? "" : "s"}` : "sin recorrer"}${v.ko ? ` · ${v.ko} no cumple` : ""}</span></div><span class="nc-name">${esc(NODES[id].nombre)}</span><small>${esc(stageName(id) || "")}</small></div>`; }).join("")}</div>
    </section>
    <section class="card">
      <h3>Casos por módulo</h3>
      <table><thead><tr><th>Módulo</th><th>Casos</th><th>Ejecutados</th><th>Pasa</th><th>Falla</th><th>Bloqueado</th><th style="width:30%">Avance</th></tr></thead><tbody>
      ${mods.map(m => { const cs = CASES.filter(c => c.modulo === m); const e = cs.filter(c => byCase[c.id]);
        const n = (r) => cs.filter(c => byCase[c.id] === r).length;
        return `<tr><td>${esc(m)}</td><td>${cs.length}</td><td>${e.length}</td><td>${n("Pasa")}</td><td>${n("Falla")}</td><td>${n("Bloqueado")}</td><td><div class="bar"><div style="width:${pct(e.length, cs.length)}%"></div></div></td></tr>`; }).join("")}
      </tbody></table>
    </section>
  </div>`;
}

/* ------------------------------------------------------------------ eventos */
async function addShots(files) {
  const imgs = [...files].filter(f => f.type.startsWith("image/"));
  if (!imgs.length) return;
  const target = RUN.current === "FIN" ? (RUN.finalShots = RUN.finalShots || []) : DRAFT.shots;
  for (const f of imgs) target.push(await compressImage(f));
  if (RUN.current !== "FIN") saveDraftFields();
  await persist();
  render();
  toast(imgs.length === 1 ? "Pantallazo adjuntado" : `${imgs.length} pantallazos adjuntados`);
}

function saveDraftFields() {
  if (!DRAFT) return;
  const n = $("#note"); if (n) DRAFT.note = n.value;
  const rn = $("#realNode"); if (rn) DRAFT.realNode = rn.value;
  const fr = $("#followReal"); if (fr) DRAFT.followReal = fr.checked;
}

async function persist() {
  if (!RUN) return;
  RUN.draft = DRAFT;
  await DB.put(RUN);
}

async function startRun(meta) {
  const usuario = { correo: Auth.user.correo, nombre: Auth.user.nombre, rol: Auth.user.rol };
  RUN = { id: uid(), ...meta, tester: usuario.nombre, usuario, treeVersion: TREE_VERSION, start: new Date().toISOString(), steps: [], current: meta.start, flags: {}, prioridad: null, status: "en curso" };
  DRAFT = newDraft(RUN.current);
  await persist();
  await logEvent("Prueba iniciada", `${RUN.caseId ? "Caso " + RUN.caseId : "Recorrido libre"} · ${RUN.canal} · ${RUN.ambiente || ""} · inicia en ${RUN.current} · versión final`, RUN);
  VIEW = "ejecutar";
  render();
}

function bindView() {
  // configurar
  const setup = $("#setup");
  if (setup) {
    const sel = setup.caseId;
    const showCase = () => {
      const c = CASES.find(c => c.id === sel.value);
      $("#case-preview").innerHTML = caseBox(c);
      $("#setup-side").innerHTML = setupSide(c);
      bindPanel(); scrollFlowTo(caseRouteList(c)[0] || "Na");
    };
    // selector de casos: búsqueda, filtros y «siguiente pendiente»
    let filtro = $("[data-pkf].on")?.dataset.pkf || "todos";
    const filtrar = () => {
      const q = ($("#pk-buscar").value || "").trim().toLowerCase();
      let vis = 0;
      $$("#pk-list .pk-item").forEach(b => {
        const ok = b.dataset.estado === "libre"
          ? (q ? b.dataset.texto.includes(q) : filtro === "todos")
          : (filtro === "todos" || (filtro === "crit" ? b.dataset.crit === "1" : b.dataset.estado === filtro)) && (!q || b.dataset.texto.includes(q));
        b.parentElement.hidden = !ok; if (ok && b.dataset.pick) vis++;
      });
      $$("#pk-list .pk-mod").forEach(li => { let n = li.nextElementSibling, alguno = false; while (n && !n.classList.contains("pk-mod")) { if (!n.hidden) alguno = true; n = n.nextElementSibling; } li.hidden = !alguno; });
      $("#pk-vacio").classList.toggle("hidden", vis > 0);
    };
    const marcar = () => $$("#pk-list .pk-item").forEach(b => b.classList.toggle("sel", b.dataset.pick === sel.value));
    $$("[data-pkf]").forEach(b => b.onclick = () => { filtro = b.dataset.pkf; $$("[data-pkf]").forEach(x => x.classList.toggle("on", x === b)); filtrar(); });
    $("#pk-buscar").oninput = filtrar;
    $$("#pk-list .pk-item").forEach(b => b.onclick = () => { sel.value = b.dataset.pick; sel.onchange(); });
    const nx = $("#pk-next");
    if (nx) nx.onclick = () => {
      const b = $$("#pk-list .pk-item").find(x => x.dataset.estado === "pendiente" && x.dataset.pick !== sel.value && (!sel.value || CASES.findIndex(c => c.id === x.dataset.pick) > CASES.findIndex(c => c.id === sel.value)))
        || $$("#pk-list .pk-item").find(x => x.dataset.estado === "pendiente");
      if (b) { sel.value = b.dataset.pick; sel.onchange(); b.parentElement.hidden = false; b.scrollIntoView({ block: "nearest" }); }
    };
    filtrar(); marcar();
    // al abrir, queda listo el siguiente caso del plan
    const sig = $(".sg-case b")?.textContent;
    if (sig && !sel.value) { sel.value = sig; setTimeout(() => sel.onchange(), 0); }
    sel.onchange = () => {
      marcar();
      showCase();
      const c = CASES.find(x => x.id === sel.value);
      const first = c && c.ruta.split(/[ >/]+/).find(t => NODES[t]);
      if (first) setup.start.value = first;
    };
    // con el canal «Página web» se muestran los pasos y la dirección de la página
    const last = () => { try { return JSON.parse(localStorage.getItem("salvia-tester") || "{}"); } catch { return {}; } };
    const cw = $("#canal-web");
    setup.canal.onchange = () => cw.classList.toggle("hidden", setup.canal.value !== "Página web");
    setup.url.oninput = () => { const ok = /^https?:\/\//i.test(setup.url.value.trim()); $("#cw-abrir").href = ok ? setup.url.value.trim() : "#"; };
    $("#cw-abrir").onclick = (e) => { if ($("#cw-abrir").getAttribute("href") === "#") { e.preventDefault(); toast("Primero escriba la dirección de la página."); } };
    // la hora se mantiene al día mientras nadie la cambie a mano
    setup.hora.oninput = () => setup.hora.dataset.manual = "1";
    setup.onsubmit = (e) => {
      e.preventDefault();
      if (!setup.hora.dataset.manual) setup.hora.value = horaActual();
      const f = Object.fromEntries(new FormData(setup));
      const url = f.canal === "Página web" ? (f.url || "").trim() : "";
      if (f.canal === "Página web" && !/^https?:\/\//i.test(url)) { toast("Escriba la dirección de la página donde está el chatbot."); setup.url.focus(); return; }
      localStorage.setItem("salvia-tester", JSON.stringify({ tester: f.tester, canal: f.canal, version: f.version, ambiente: f.ambiente, url: url || (last().url || "") }));
      startRun({ caseId: f.caseId, tester: f.tester, canal: f.canal, url, version: f.version, ambiente: f.ambiente, hora: f.hora, start: f.start });
    };
  }

  // recorrido
  if (RUN && VIEW === "ejecutar") {
    $$("[data-opt]").forEach(b => b.onclick = () => {
      saveDraftFields();
      const node = NODES[RUN.current], v = b.dataset.opt;
      DRAFT.rule = null;
      if (node.multi) {
        DRAFT.selected = DRAFT.selected.includes(v) ? DRAFT.selected.filter(x => x !== v) : [...DRAFT.selected, v];
        if (v === "Omitir" || v === "No") DRAFT.selected = DRAFT.selected.includes(v) ? [v] : DRAFT.selected;
        else DRAFT.selected = DRAFT.selected.filter(x => x !== "Omitir" && !(RUN.current === "N8a" && x === "No"));
      } else DRAFT.selected = DRAFT.selected.length === 1 && DRAFT.selected[0] === v ? [] : [v];
      render();
    });
    $$("[data-q]").forEach(b => b.onclick = () => { saveDraftFields(); DRAFT.rule = null; DRAFT.answers[b.dataset.q] = b.dataset.a; render(); });
    $$("[data-rule]").forEach(b => b.onclick = () => { saveDraftFields(); DRAFT.rule = DRAFT.rule === b.dataset.rule ? null : b.dataset.rule; render(); });
    $$("[data-v]").forEach(b => b.onclick = () => { saveDraftFields(); DRAFT.verdict = DRAFT.verdict === b.dataset.v ? null : b.dataset.v; render(); });

    const file = $("#file");
    if (file) {
      $("#btn-attach").onclick = () => file.click();
      file.onchange = () => addShots(file.files);
      const dz = $("#dropzone");
      dz.ondragover = (e) => { e.preventDefault(); dz.classList.add("drag"); };
      dz.ondragleave = () => dz.classList.remove("drag");
      dz.ondrop = (e) => { e.preventDefault(); dz.classList.remove("drag"); addShots(e.dataTransfer.files); };
      $$("[data-full]").forEach(i => i.onclick = () => showImage(i.src));
      $$("[data-del]").forEach(b => b.onclick = async () => {
        const arr = RUN.current === "FIN" ? RUN.finalShots : DRAFT.shots;
        saveDraftFields(); arr.splice(+b.dataset.del, 1); await persist(); render();
      });
    }

    const next = $("#btn-next");
    if (next) next.onclick = async () => {
      saveDraftFields();
      const exp = expectedNext(RUN.current, DRAFT, RUN);
      if (!exp) return toast("Elija la respuesta usada en el chatbot.");
      if (!DRAFT.verdict) return toast("Marque si el bot cumple o no cumple.");
      if (DRAFT.verdict === "No cumple" && !DRAFT.shots.length && !await ask("Marcó «No cumple» sin pantallazo. ¿Continuar sin evidencia?")) return;
      const node = NODES[RUN.current];
      // banderas y prioridad
      const prevFlags = { ...RUN.flags }, prevPrio = RUN.prioridad;
      if (!DRAFT.rule) {
        (node.opts || []).filter(o => o.flag && DRAFT.selected.includes(o.label)).forEach(o => RUN.flags[o.flag] = true);
        if (RUN.flags.prioridad1) RUN.prioridad = 1;
        if (RUN.current === "P1") RUN.prioridad = Math.min(RUN.prioridad || 3, prioridadP1(DRAFT.answers));
      }
      const useReal = DRAFT.verdict === "No cumple" && DRAFT.realNode && DRAFT.followReal;
      const nextUsed = useReal ? DRAFT.realNode : exp;
      RUN.steps.push({ ...DRAFT, expected: exp, nextUsed, at: new Date().toISOString(), por: Auth.user.correo, porNombre: Auth.user.nombre, prevFlags, prevPrio });
      const pasoN = RUN.steps.length, st = RUN.steps[pasoN - 1];
      logEvent("Paso registrado", `Paso ${pasoN} · ${st.nodeId}: ${answerText(st)} → ${nextUsed} · ${st.verdict}${st.shots.length ? ` · ${st.shots.length} pantallazo${st.shots.length === 1 ? "" : "s"}` : ""}`, RUN);
      RUN.current = nextUsed;
      DRAFT = nextUsed === "FIN" ? null : newDraft(nextUsed);
      await persist();
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    };

    // deshace el último paso y lo deja abierto para corregirlo
    const deshacerUno = () => {
      const last = RUN.steps.pop(); if (!last) return null;
      logEvent("Paso deshecho", `Paso ${RUN.steps.length + 1} · ${last.nodeId}`, RUN);
      RUN.flags = last.prevFlags; RUN.prioridad = last.prevPrio;
      RUN.current = last.nodeId; RUN.result = null;
      DRAFT = { ...last }; delete DRAFT.expected; delete DRAFT.nextUsed; delete DRAFT.prevFlags; delete DRAFT.prevPrio;
      return last;
    };
    const undo = $("#btn-undo");
    if (undo) undo.onclick = async () => { if (deshacerUno()) { await persist(); render(); } };
    // volver a un paso ya registrado para revisarlo: los pasos posteriores se vuelven a registrar
    $$("[data-volver]").forEach(b => b.onclick = async () => {
      const idx = +b.dataset.volver, st = RUN.steps[idx]; if (!st) return;
      const despues = RUN.steps.length - idx - 1;
      if (despues > 0 && !await ask(`¿Volver a ${st.nodeId} para revisarlo? ${despues === 1 ? "El paso registrado después se quita" : `Los ${despues} pasos registrados después se quitan`} y se vuelven a registrar desde ahí.`)) return;
      while (RUN.steps.length > idx) deshacerUno();
      await persist(); render(); window.scrollTo({ top: 0, behavior: "smooth" });
    });

    const end = $("#btn-end");
    if (end) end.onclick = async () => {
      if (!await ask("¿Terminar el recorrido en este nodo? El paso actual no se guarda.")) return;
      RUN.endedAt = RUN.current; RUN.current = "FIN"; DRAFT = null; await persist();
      logEvent("Recorrido terminado manualmente", `En ${RUN.endedAt}`, RUN); render();
    };

    const save = $("#btn-save");
    if (save) save.onclick = async () => {
      RUN.result = $("#result").value; RUN.defect = $("#defect").value; RUN.finalNote = $("#final-note").value;
      RUN.status = "finalizada"; RUN.end = new Date().toISOString(); RUN.draft = null;
      RUN.cerradaPor = { correo: Auth.user.correo, nombre: Auth.user.nombre, rol: Auth.user.rol };
      await DB.put(RUN);
      await logEvent("Prueba guardada", `Resultado: ${RUN.result}${RUN.defect ? " · " + RUN.defect : ""} · ${RUN.steps.length} pasos`, RUN);
      const id = RUN.id; RUN = null; DRAFT = null;
      toast("Prueba guardada. Quedó lista la siguiente prueba del plan.");
      VIEW = "ejecutar"; await render(); window.scrollTo({ top: 0, behavior: "smooth" });
      if (await ask("¿Descargar el informe de esta prueba con los pantallazos?")) report(id);
    };
    ["#result", "#defect", "#final-note"].forEach(s => { const el = $(s); if (el) el.onchange = () => { RUN.result = $("#result").value; RUN.defect = $("#defect").value; RUN.finalNote = $("#final-note").value; persist(); }; });
  }

  // historial
  $$("[data-resume]").forEach(b => b.onclick = async () => {
    saveDraftFields(); if (RUN) await persist();
    RUN = await DB.get(b.dataset.resume); DRAFT = RUN.draft || (RUN.current !== "FIN" ? newDraft(RUN.current) : null); VIEW = "ejecutar";
    await logEvent("Prueba reanudada", `En ${RUN.current}`, RUN); render();
  });
  $$("[data-goto]").forEach(b => b.onclick = () => { VIEW = b.dataset.goto; render(); });
  $$("[data-detail]").forEach(b => b.onclick = async () => detail(await DB.get(b.dataset.detail)));
  $$("[data-report]").forEach(b => b.onclick = () => report(b.dataset.report));
  $$("[data-delete]").forEach(b => b.onclick = async () => {
    if (!await ask("¿Eliminar esta prueba y sus pantallazos? No se puede deshacer. Quedará constancia en la bitácora.")) return;
    const r = await DB.get(b.dataset.delete);
    await logEvent("Prueba eliminada", `${r.caseId || "libre"} del ${fmtDate(r.start)} · ${r.steps.length} pasos · registrada por ${r.usuario ? r.usuario.nombre : r.tester}`, r);
    await DB.del(b.dataset.delete); if (RUN && RUN.id === b.dataset.delete) { RUN = null; DRAFT = null; } render();
  });
  const ej = $("#exp-json"); if (ej) ej.onclick = async () => {
    const tester = Auth.user.rol === "Tester";
    // el tester descarga solo lo suyo, para enviarlo a administración
    const pruebas = filtroExport(await DB.all()).filter(r => !tester || (r.usuario && r.usuario.correo === Auth.user.correo));
    if (!pruebas.length) return toast(`${tester ? "En este navegador no hay pruebas suyas" : "No hay pruebas"} para exportar (${textoExport()}).`);
    await logEvent("Respaldo exportado", `${pruebas.length} pruebas · ${textoExport()}`);
    const data = { formato: "salvia-respaldo-2", exportado: new Date().toISOString(), por: Auth.user.nombre, arbol: TREE_VERSION, pruebas, bitacora: await DB.log.all() };
    const quien = tester ? "_" + Auth.user.correo.split("@")[0] : "";
    download(`salvia_pruebas${tester ? "" : "_respaldo"}${quien}_${etiquetaExport()}.json`, JSON.stringify(tester ? { ...data, bitacora: (data.bitacora || []).filter(e => e.correo === Auth.user.correo || e.usuario === Auth.user.correo) } : data), "application/json");
    if (tester) toast("Archivo descargado: envíelo a administración");
  };
  const ca = $("#clear-all"); if (ca) ca.onclick = async () => {
    if (!await ask("¿Borrar TODAS las pruebas y pantallazos guardados en este navegador? Descargue antes un respaldo si lo necesita.")) return;
    await clearAll(); await logEvent("Limpieza de pruebas", "Se borraron todas las pruebas de este navegador"); toast("Sistema limpio"); VIEW = "ejecutar"; render();
  };
  const ec = $("#exp-csv"); if (ec) ec.onclick = exportCSV;
  const er = $("#exp-rango");
  if (er) {
    const vis = () => { $("#exp-desde").hidden = !["dia", "rango"].includes(EXP.fecha); $("#exp-a").hidden = $("#exp-hasta").hidden = EXP.fecha !== "rango"; $("#exp-desde").title = EXP.fecha === "rango" ? "Desde" : "Día"; };
    er.onchange = () => { EXP.fecha = er.value; vis(); };
    $("#exp-desde").onchange = (e) => { if (e.target.value) EXP.desde = e.target.value; if (EXP.hasta < EXP.desde) { EXP.hasta = EXP.desde; $("#exp-hasta").value = EXP.hasta; } };
    $("#exp-hasta").onchange = (e) => { if (e.target.value) EXP.hasta = e.target.value; if (EXP.hasta < EXP.desde) { EXP.desde = EXP.hasta; $("#exp-desde").value = EXP.desde; } };
    $("#exp-version").onchange = (e) => { EXP.version = e.target.value; };
  }
  const ij = $("#imp-json"); if (ij) ij.onchange = async () => {
    try {
      const data = JSON.parse(await ij.files[0].text());
      const pruebas = Array.isArray(data) ? data : data.pruebas || [];
      for (const r of pruebas) await DB.put(r);
      let ev = 0;
      for (const e of (data.bitacora || [])) { try { await DB.log.add(e); ev++; } catch { /* ya estaba */ } }
      await logEvent("Respaldo importado", `${pruebas.length} pruebas y ${ev} eventos de bitácora${data.por ? " · exportado por " + data.por : ""}`);
      // las pruebas del equipo que vienen en el respaldo pasan también al seguimiento en línea
      const enviadas = await Nube.subirDeRespaldo(pruebas);
      toast(`${pruebas.length} pruebas importadas${enviadas ? ` · ${enviadas} enviadas al seguimiento del equipo` : ""}`); render();
    } catch { toast("El archivo no es un respaldo válido."); }
  };

  // árbol
  $$("[data-startat]").forEach(b => b.onclick = () => startAt(b.dataset.startat));
  const gn = $("#gen-note"); if (gn) gn.onclick = () => {
    saveDraftFields();
    const t = generateNote();
    DRAFT.note = DRAFT.note && !DRAFT.note.startsWith("Pendiente") ? DRAFT.note + "\n" + t : t;
    $("#note").value = DRAFT.note; persist();
  };
  const nr = $("#new-run"); if (nr) nr.onclick = async () => {
    saveDraftFields(); await persist();
    RUN = null; DRAFT = null; VIEW = "ejecutar"; render();
    toast("La prueba anterior quedó guardada «en curso» en el Historial");
  };
  // deshacer al iniciar: sin pasos registrados, la prueba se descarta y se vuelve a elegir
  const cx = $("#btn-cancelar"); if (cx) cx.onclick = async () => {
    if (!await ask("¿Deshacer esta prueba y volver a elegir el caso? Todavía no tiene pasos registrados.")) return;
    logEvent("Prueba deshecha al iniciar", RUN.caseId || "Recorrido libre", RUN);
    await DB.del(RUN.id); RUN = null; DRAFT = null; VIEW = "ejecutar"; render();
  };
  // corregir los datos con que se inició la prueba
  const cg = $("#btn-corregir"); if (cg) cg.onclick = () => {
    const sinPasos = !RUN.steps.length;
    modal(`<h3>Corregir datos de la prueba</h3>
      <form id="corregir" class="form">
        ${sinPasos ? `<label class="f full">Caso del plan <select name="caseId"><option value="">Recorrido libre</option>${CASES.map(c => `<option value="${c.id}" ${c.id === RUN.caseId ? "selected" : ""}>${c.id} · ${esc(c.pasos.slice(0, 70))}</option>`).join("")}</select></label>`
          : `<p class="muted small full">El caso ya no se puede cambiar porque hay pasos registrados. Si lo necesita, deshaga los pasos primero.</p>`}
        <label class="f">Canal <select name="canal">${CANALES.map(c => `<option ${c === RUN.canal ? "selected" : ""}>${c}</option>`).join("")}</select></label>
        <label class="f">Versión del bot <select name="version">${VERSIONES_BOT.map(v => `<option ${v === RUN.version ? "selected" : ""}>${v}</option>`).join("")}</select></label>
        <label class="f">Ambiente <select name="ambiente">${AMBIENTES.map(a => `<option ${a === RUN.ambiente ? "selected" : ""}>${a}</option>`).join("")}</select></label>
        <label class="f">Hora de la prueba <input name="hora" type="time" value="${esc(RUN.hora || horaActual())}"></label>
        <label class="f full ${RUN.canal === "Página web" ? "" : "hidden"}" id="cg-url">Dirección de la página <input name="url" type="url" value="${esc(RUN.url || "")}" placeholder="https://..."></label>
        <div class="full row"><button class="btn primary" type="submit">Guardar cambios</button></div>
      </form>`);
    const f = $("#corregir");
    f.canal.onchange = () => $("#cg-url").classList.toggle("hidden", f.canal.value !== "Página web");
    f.onsubmit = async (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(f));
      if (v.canal === "Página web" && !/^https?:\/\//i.test((v.url || "").trim())) return toast("Escriba la dirección de la página donde está el chatbot.");
      const antes = `${RUN.caseId || "libre"} · ${RUN.canal} · ${RUN.version} · ${RUN.ambiente} · ${RUN.hora || ""}`;
      if (sinPasos && "caseId" in v && v.caseId !== (RUN.caseId || "")) {
        RUN.caseId = v.caseId || null;
        const c = findCase(RUN.caseId);
        const first = c && c.ruta.split(/[ >/]+/).find(t => NODES[t]);
        if (first) { RUN.current = first; DRAFT = newDraft(first); }
      }
      Object.assign(RUN, { canal: v.canal, version: v.version, ambiente: v.ambiente, hora: v.hora, url: v.canal === "Página web" ? v.url.trim() : "" });
      logEvent("Datos de la prueba corregidos", `${antes} → ${RUN.caseId || "libre"} · ${RUN.canal} · ${RUN.version} · ${RUN.ambiente} · ${RUN.hora}`, RUN);
      await persist(); closeModal(); render(); toast("Datos corregidos");
    };
  };
  const tc = $("#toggle-case"); if (tc) tc.onclick = () => { RUN._showCase = !RUN._showCase; $("#case-detail").classList.toggle("hidden"); tc.textContent = RUN._showCase ? "ocultar" : "ver detalle"; };
}

/* ------------------------------------------------------------------ detalle, informe, CSV */
function stepsTable(r, forReport) {
  return `<table><thead><tr><th>#</th><th>Nodo</th><th>Respuesta</th><th>Esperado</th><th>Real</th><th>Resultado</th><th>Observaciones</th><th>Pantallazos</th></tr></thead><tbody>
  ${r.steps.map((s, i) => `<tr>
    <td>${i + 1}</td><td><b>${s.nodeId}</b><br><span class="muted">${esc(nodeName(s.nodeId, r.treeVersion))}</span></td>
    <td>${esc(answerText(s))}</td><td>${s.expected}</td><td>${s.realNode || s.expected}</td>
    <td><span class="pill ${s.verdict === "Cumple" ? "Pasa" : "Falla"}">${s.verdict}</span></td>
    <td>${esc(s.note)}</td>
    <td>${s.shots.map(sh => forReport ? `<img src="${sh.data}" class="shot">` : `<img src="${sh.data}" class="mini" data-zoom style="height:60px;border-radius:6px;cursor:zoom-in;margin:2px">`).join("")}</td>
  </tr>`).join("")}</tbody></table>`;
}

function runHeader(r) {
  const s = runStats(r); const c = findCase(r.caseId);
  return `<p><b>Caso:</b> ${c ? `${c.id} – ${esc(c.pasos)}` : "Recorrido libre"}<br>
  ${c ? `<b>Resultado esperado del caso:</b> ${esc(c.esperado)}<br>` : ""}
  <b>Registrada por:</b> ${esc(r.usuario ? `${r.usuario.nombre} (${r.usuario.rol}, ${r.usuario.correo || "sin correo"})` : r.tester)}${r.cerradaPor && r.usuario && r.cerradaPor.correo !== r.usuario.correo ? ` · <b>Cerrada por:</b> ${esc(r.cerradaPor.nombre)}` : ""} · <b>Canal:</b> ${esc(r.canal)} · <b>Versión bot:</b> ${esc(r.version || "—")} · <b>Ambiente:</b> ${esc(r.ambiente || "—")}${r.hora ? ` · <b>Hora simulada:</b> ${r.hora}` : ""}<br>
  <b>Inicio:</b> ${fmtDate(r.start)} · <b>Fin:</b> ${fmtDate(r.end)} · <b>Árbol:</b> ${nombreVersion(r.treeVersion)}<br>
  <b>Pasos:</b> ${s.total} · <b>Cumple:</b> ${s.ok} · <b>No cumple:</b> ${s.ko} · <b>Resultado:</b> ${r.result || "En curso"}${r.defect ? ` · <b>Defecto:</b> ${esc(r.defect)}` : ""}${r.endedAt ? ` · <b>Terminado manualmente en:</b> ${r.endedAt}` : ""}</p>
  ${r.finalNote ? `<p><b>Conclusión:</b> ${esc(r.finalNote)}</p>` : ""}`;
}

function trazaTable(ev) {
  if (!ev.length) return `<p class="muted">Sin eventos en la bitácora (prueba registrada antes del inicio de sesión).</p>`;
  return `<table><thead><tr><th>Fecha y hora</th><th>Persona</th><th>Acción</th><th>Detalle</th></tr></thead><tbody>
    ${ev.map(e => `<tr><td>${fmtDateSec(e.fecha)}</td><td>${esc(e.nombre)}${e.rol ? ` <span class="muted">(${esc(e.rol)})</span>` : ""}</td><td>${esc(e.accion)}</td><td>${esc(e.detalle)}</td></tr>`).join("")}</tbody></table>`;
}

async function detail(r) {
  const ev = await eventosDe(r.id);
  modal(`<h2>Detalle de la prueba</h2>${runHeader(r)}${stepsTable(r, false)}
    <h3>Trazabilidad</h3>${trazaTable(ev)}
    ${(r.finalShots || []).length ? `<h3>Pantallazos finales</h3>${r.finalShots.map(s => `<img src="${s.data}" data-zoom style="height:90px;margin:4px;border-radius:6px;cursor:zoom-in">`).join("")}` : ""}
    <div class="row" style="margin-top:14px"><span class="spacer"></span><button class="btn primary" id="detail-report">Descargar informe</button></div>`);
  $$("[data-zoom]").forEach(i => i.onclick = () => showImage(i.src));
  $("#detail-report").onclick = () => report(r.id);
}

async function report(id) {
  const r = await DB.get(id);
  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Informe de prueba ${r.caseId || ""} – SALVIA</title>
  <style>
    body{font-family:"Nunito Sans","Segoe UI",Arial,sans-serif;color:#23182a;margin:28px;font-size:13px}
    header{display:flex;align-items:center;gap:18px;border-bottom:4px solid #c7a4d1;padding-bottom:10px;margin-bottom:16px}
    header img{height:64px} h1{color:#3e0b47;font-size:20px;margin:0} h2,h3{color:#3e0b47}
    table{width:100%;border-collapse:collapse} th{background:#3e0b47;color:#fff;text-align:left;padding:6px;font-size:12px}
    td{border-bottom:1px solid #e2d7e6;padding:6px;vertical-align:top} .muted{color:#6d6472}
    .pill{padding:2px 8px;border-radius:999px;font-weight:bold;font-size:11px}.Pasa{background:#e3f4ea;color:#1f7a4a}.Falla{background:#fbe5e3;color:#b3261e}
    img.shot{max-width:320px;max-height:420px;display:block;margin:4px 0;border:1px solid #ddd}
    tr{page-break-inside:avoid}
  </style></head><body>
  <header><img src="${LOGO_DATA_URL}" alt="SALVIA"><div><h1>Informe de prueba del chatbot</h1><div class="muted">Generado ${fmtDate(new Date().toISOString())}</div></div></header>
  ${runHeader(r)}
  <h3>Recorrido</h3>${stepsTable(r, true)}
  <h3>Trazabilidad</h3>${trazaTable(await eventosDe(r.id))}
  ${(r.finalShots || []).length ? `<h3>Pantallazos finales</h3>${r.finalShots.map(s => `<img class="shot" src="${s.data}">`).join("")}` : ""}
  </body></html>`;
  download(`Informe_prueba_${r.caseId || "libre"}_${r.start.slice(0, 10)}.html`, html, "text/html");
  logEvent("Informe descargado", "", r);
}

/* Fecha de exportación: «hoy» (por defecto), «todas» o un día AAAA-MM-DD, según la hora local */
const fechaLocal = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("en-CA"); };
const HOY = () => fechaLocal(new Date().toISOString());
// Exportación: fecha (hoy, un día, entre fechas o todas) y versión del árbol (primera, final o ambas)
const EXP = { fecha: "hoy", desde: HOY(), hasta: HOY(), version: "todas" };
function filtroExport(runs, F = EXP) {
  const [ini, fin] = F.fecha === "hoy" ? [HOY(), HOY()] : F.fecha === "dia" ? [F.desde, F.desde] : F.fecha === "rango" ? [F.desde, F.hasta] : [null, null];
  const enRango = (iso) => { const d = iso && fechaLocal(iso); return !!d && d >= ini && d <= fin; };
  return runs
    .filter(r => !F.version || F.version === "todas" || (F.version === "final") === esArbolActual(r))
    // cuenta la prueba si empezó en esas fechas o si se registró algún paso en ellas
    .filter(r => !ini || enRango(r.start) || (r.steps || []).some(s => enRango(s.at)));
}
const etiquetaExport = () => {
  const f = EXP.fecha === "hoy" ? HOY() : EXP.fecha === "dia" ? EXP.desde : EXP.fecha === "rango" ? `${EXP.desde}_a_${EXP.hasta}` : "todas_las_fechas";
  return f + (EXP.version === "primera" ? "_primera_version" : EXP.version === "final" ? "_version_final" : "");
};
const textoExport = () => `${EXP.fecha === "todas" ? "todas las fechas" : etiquetaExport().split("_primera")[0].split("_version")[0].replace("_a_", " a ")} · ${EXP.version === "todas" ? "ambas versiones" : EXP.version === "primera" ? "primera versión" : "versión final"}`;

async function exportCSV() {
  const runs = filtroExport(await DB.all());
  if (!runs.length) return toast(`No hay pruebas para exportar (${textoExport()}).`);
  const head = ["id_prueba", "arbol", "caso", "registrada_por", "correo", "canal", "version_bot", "ambiente", "inicio", "resultado_caso", "defecto", "paso", "nodo", "respuesta", "destino_esperado", "destino_real", "resultado_paso", "observaciones", "num_pantallazos", "paso_registrado_por", "fecha_paso"];
  const rows = [head];
  // una prueba sin pasos registrados también sale, con una fila sin paso
  runs.forEach(r => (r.steps || []).length ? null : rows.push([r.id, nombreVersion(r.treeVersion), r.caseId, r.usuario ? r.usuario.nombre : r.tester, r.usuario ? r.usuario.correo : "", r.canal, r.version, r.ambiente, r.start, r.result || "En curso", r.defect, "", "", "", "", "", "", r.finalNote || "", (r.finalShots || []).length, "", r.end || ""]));
  runs.forEach(r => (r.steps || []).forEach((s, i) => rows.push([r.id, nombreVersion(r.treeVersion), r.caseId, r.usuario ? r.usuario.nombre : r.tester, r.usuario ? r.usuario.correo : "", r.canal, r.version, r.ambiente, r.start, r.result || "En curso", r.defect, i + 1, s.nodeId, answerText(s), s.expected, s.realNode || s.expected, s.verdict, s.note, s.shots.length, s.porNombre || "", s.at || ""])));
  logEvent("CSV exportado", `${runs.length} pruebas · ${textoExport()}`);
  const csv = "﻿" + rows.map(r => r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n");
  download(`salvia_pruebas_${etiquetaExport()}.csv`, csv, "text/csv");
}

/* ------------------------------------------------------------------ inicio */
document.addEventListener("paste", (e) => {
  if (VIEW !== "ejecutar" || !RUN || !$("#file")) return;
  const files = [...(e.clipboardData?.items || [])].filter(i => i.type.startsWith("image/")).map(i => i.getAsFile());
  if (files.length) { e.preventDefault(); addShots(files); }
});
$$(".tab").forEach(t => t.onclick = () => { saveDraftFields(); if (RUN) persist(); VIEW = t.dataset.view; render(); });
$(".modal-close").onclick = closeModal;
$("#modal").onclick = (e) => { if (e.target.id === "modal") closeModal(); };
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });


/* Limpieza única al instalar esta versión: deja el sistema vacío para diligenciar de nuevo */
const APP_RESET = "salvia-reset-2026-11-25b";
async function clearAll() {
  // borra solo las pruebas: usuarios y bitácora se conservan
  await DB.clear();
  localStorage.removeItem("salvia-tester");
  RUN = null; DRAFT = null;
}

Auth.load();
Nube.cargar();
render();
// un enlace de acceso abierto en una pestaña donde la app ya estaba abierta
// con la sesión abierta, el aviso del enlace se muestra como mensaje (la pantalla de ingreso no está visible)
const avisoEnlace = () => { if (Auth.user && (LOGIN_OK || LOGIN_MSG)) { toast(LOGIN_OK || LOGIN_MSG); LOGIN_OK = LOGIN_MSG = ""; } };
window.addEventListener("hashchange", async () => { if (/^#(acceso|usuarios)=/.test(location.hash)) { await procesarEnlaceAcceso(); await render(); avisoEnlace(); } });
(async () => {
  await asegurarAdmin();
  await procesarEnlaceAcceso();
  if (!localStorage.getItem(APP_RESET)) { await clearAll(); localStorage.setItem(APP_RESET, "1"); }
  // Carga las pruebas registradas que vienen con la app (evidencias), sin duplicarlas
  const VIEJA = /\bv0\.6\b|\bv03\b/;
  for (const r of (typeof SEED_RUNS !== "undefined" ? SEED_RUNS : [])) {
    const guardada = await DB.get(r.id);
    if (!guardada) { await DB.put(r); continue; }
    // las notas guardadas antes del cambio de nombres («v0.6» / «v03») se actualizan con el texto nuevo
    let cambio = false;
    if (VIEJA.test(guardada.finalNote || "") && r.finalNote) { guardada.finalNote = r.finalNote; cambio = true; }
    (guardada.steps || []).forEach((st, i) => { if (VIEJA.test(st.note || "") && r.steps[i] && r.steps[i].note) { st.note = r.steps[i].note; cambio = true; } });
    if (cambio) { delete guardada.canalOriginal; if (guardada.canal === "Página web" && r.canal === "Chat web") guardada.canal = r.canal; await DB.put(guardada); }
  }
  // En la copia privada de la plataforma (sin conexión a la base de datos) las pruebas del equipo
  // vienen en un archivo aparte; en el sitio público ese archivo no existe y no pasa nada
  await cargarCopiaEquipo();
  // Reanuda automáticamente la última prueba en curso
  await afterLogin();
  avisoEnlace();
  setTimeout(() => Nube.pedirConexion(), 800);
  Nube.reportarVisita();
  setInterval(buscarVersionNueva, 90000);
  traerEquipo(); setInterval(traerEquipo, 30000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { buscarVersionNueva(); Nube.reportarVisita(); } });
})();

async function cargarCopiaEquipo() {
  if (/github\.io$/.test(location.hostname)) return;
  try {
    const r = await fetch("equipo-datos.json", { cache: "no-cache" });
    if (!r.ok) return;
    const pruebas = await r.json(); let n = 0;
    for (const p of Array.isArray(pruebas) ? pruebas : []) {
      if (!p || !p.id) continue;
      const local = await DB.get(p.id);
      if (local && !local.remota) continue;
      await DB.put({ ...p, remota: true }); n++;
    }
    if (n) console.info(`${n} pruebas del equipo cargadas desde la copia`);
  } catch { /* sin archivo de equipo */ }
}

/* Pruebas del equipo: se traen cada 30 s y, si llegó algo, se vuelve a dibujar la vista sin mover la pantalla */
async function traerEquipo() {
  if (document.hidden) return;
  const n = await Nube.sincronizarEquipo();
  if (!n || !Auth.user) return;
  const ocupado = !$("#modal").classList.contains("hidden") || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "") || (VIEW === "ejecutar" && RUN);
  if (ocupado || VIEW === "seguimiento") return;
  const y = window.scrollY; await render(); window.scrollTo(0, y);
}

/* Si se publica una versión nueva, la página se recarga sola (guardando antes lo que se esté escribiendo),
   para que nadie siga trabajando con una versión vieja guardada en el navegador */
const VERSION_CARGADA = (document.querySelector('script[src*="nube.js"]')?.getAttribute("src") || "").split("v=")[1] || "";
async function buscarVersionNueva() {
  if (!VERSION_CARGADA || document.hidden) return;
  try {
    const html = await (await fetch(location.pathname + "?buscar=" + Date.now(), { cache: "no-store" })).text();
    const nueva = (html.match(/nube\.js\?v=([0-9a-z]+)/) || [])[1];
    if (!nueva || nueva === VERSION_CARGADA) return;
    // no interrumpe a quien está escribiendo o tiene una ventana abierta
    const ocupado = !$("#modal").classList.contains("hidden") || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "");
    if (ocupado) return;
    try { saveDraftFields(); if (RUN) await persist(); } catch {}
    try { sessionStorage.setItem("salvia-actualizada", "1"); } catch {}
    location.reload();
  } catch { /* sin conexión: se intenta de nuevo más tarde */ }
}
try { if (sessionStorage.getItem("salvia-actualizada")) { sessionStorage.removeItem("salvia-actualizada"); setTimeout(() => toast("La plataforma se actualizó a la versión más reciente. Su trabajo quedó guardado."), 1500); } } catch {}

/* Al ingresar, retoma la última prueba en curso de esa persona */
async function afterLogin() {
  // quien entra con clave temporal debe cambiarla antes de seguir
  if (Auth.user && Auth.user.correo) {
    const u = await DB.users.get(Auth.user.correo);
    if (u && u.debeCambiar) { await render(); return pedirCambioClave(true); }
  }
  if (Auth.user && Auth.can("ejecutar") && !RUN) {
    const open = (await DB.all()).filter(r => r.status === "en curso" && esArbolActual(r) && r.usuario && r.usuario.correo === Auth.user.correo)
      .sort((a, b) => b.start.localeCompare(a.start))[0];
    if (open) { RUN = open; DRAFT = open.draft || (open.current !== "FIN" ? newDraft(open.current) : null); }
  }
  render();
}

/* Celular: cada celda guarda el nombre de su columna para mostrar las tablas como tarjetas */
(() => {
  const label = () => {
    for (const t of document.querySelectorAll("table")) {
      const head = t.tHead && t.tHead.rows[0]; if (!head) continue;
      const names = []; for (const c of head.cells) { for (let k = 0; k < (c.colSpan || 1); k++) names.push(c.textContent.trim()); }
      for (const tb of t.tBodies) for (const r of tb.rows) { let i = 0; for (const c of r.cells) { if (!c.hasAttribute("data-l")) c.setAttribute("data-l", names[i] || ""); i += c.colSpan || 1; } }
    }
  };
  const mo = new MutationObserver(() => { mo.disconnect(); label(); mo.observe(document.body, { childList: true, subtree: true }); });
  label(); mo.observe(document.body, { childList: true, subtree: true });
})();
