/* Inicio de sesión y bitácora de trazabilidad.
   La app no tiene servidor (se publica como página estática), así que los usuarios y la
   bitácora se guardan en IndexedDB de este navegador. La clave se guarda como hash
   PBKDF2 con sal; nunca en texto plano. La bitácora se exporta junto con el respaldo. */

const ROLES = {
  "Tester": "Registra pruebas y evidencias",
  "Coordinación": "Todo lo anterior, además de importar, limpiar y administrar usuarios",
  "Consulta": "Solo consulta resultados, historial y validación",
};
const SESSION_KEY = "salvia-sesion";
const SESSION_HORAS = 12;

const Auth = {
  user: null,

  load() {
    try {
      const s = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
      if (s && Date.now() - s.ultimo < SESSION_HORAS * 3600e3) { this.user = s; this.touch(); }
      else localStorage.removeItem(SESSION_KEY);
    } catch { this.user = null; }
    return this.user;
  },

  touch() {
    if (!this.user) return;
    this.user.ultimo = Date.now();
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(this.user)); } catch {}
  },

  start(u) {
    this.user = { correo: u.correo, nombre: u.nombre, rol: u.rol, inicio: new Date().toISOString(), ultimo: Date.now() };
    this.touch();
  },

  async logout() {
    await logEvent("Cierre de sesión", "");
    this.user = null;
    localStorage.removeItem(SESSION_KEY);
  },

  /* Permisos por rol */
  can(accion, run) {
    const rol = this.user?.rol;
    if (!rol) return false;
    if (rol === "Coordinación") return true;
    if (rol === "Consulta") return false;
    // Tester
    if (accion === "eliminar") return !!(run && run.usuario && run.usuario.correo === this.user.correo);
    return ["ejecutar", "exportar", "estado"].includes(accion);
  },
};

/* --- claves */
const hex = (buf) => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
async function hashClave(clave, sal) {
  if (window.crypto && crypto.subtle) {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(clave), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: new TextEncoder().encode(sal), iterations: 120000, hash: "SHA-256" }, key, 256);
    return "pbkdf2:" + hex(bits);
  }
  // Navegadores sin crypto.subtle (poco común): hash simple, mejor que guardar la clave
  let h = 2166136261;
  for (const c of sal + clave) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return "fnv:" + h.toString(16);
}

/* --- bitácora */
async function logEvent(accion, detalle, run) {
  const u = Auth.user || { correo: "", nombre: "Sin sesión", rol: "" };
  const e = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    fecha: new Date().toISOString(),
    correo: u.correo, nombre: u.nombre, rol: u.rol,
    accion, detalle: detalle || "",
    prueba: run ? run.id : "", caso: run ? (run.caseId || "libre") : "",
  };
  try { await DB.log.add(e); } catch (err) { console.warn("No se pudo registrar en la bitácora", err); }
  return e;
}

async function eventosDe(runId) {
  return (await DB.log.all()).filter(e => e.prueba === runId).sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/* --- pantalla de ingreso */
let LOGIN_MODO = "ingresar";

function viewLogin(msg = "") {
  const crear = LOGIN_MODO === "crear";
  return `<div class="login-wrap">
    <section class="card login" id="login-card">
      <img src="logo-flor.png" alt="" class="login-flor">
      <h2>${crear ? "Crear usuario" : "Ingresar"}</h2>
      <p class="muted">Cada prueba y cada paso quedan registrados con el nombre de quien los hace, para seguir la trazabilidad.</p>
      <div class="ptabs login-tabs">
        <button class="ptab ${crear ? "" : "on"}" data-login="ingresar">Ingresar</button>
        <button class="ptab ${crear ? "on" : ""}" data-login="crear">Crear usuario</button>
      </div>
      <form id="login" class="form" autocomplete="on">
        ${crear ? `<label class="f full">Nombre completo <input name="nombre" required autocomplete="name"></label>` : ""}
        <label class="f full">Correo <input name="correo" type="email" required autocomplete="username"></label>
        <label class="f full">Clave <input name="clave" type="password" minlength="4" required autocomplete="${crear ? "new-password" : "current-password"}"></label>
        ${crear ? `<label class="f full">Rol
          <select name="rol">${Object.entries(ROLES).map(([r, d]) => `<option value="${r}">${r} · ${d}</option>`).join("")}</select></label>` : ""}
        ${msg ? `<p class="login-msg full">${esc(msg)}</p>` : ""}
        <div class="full"><button class="btn primary big" type="submit">${crear ? "Crear y entrar" : "Entrar"}</button></div>
      </form>
      <button class="link login-consulta" id="login-consulta">Entrar solo a consultar resultados</button>
      <p class="muted small login-nota">Los usuarios y la bitácora se guardan en este navegador; no reemplazan una cuenta institucional.
        Para consolidar el trabajo de varias personas, exporte el respaldo (incluye la bitácora) e impórtelo en un solo equipo.</p>
    </section>
  </div>`;
}

function bindLogin() {
  $$("[data-login]").forEach(b => b.onclick = () => { LOGIN_MODO = b.dataset.login; render(); });
  const f = $("#login");
  if (f) f.onsubmit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f));
    const correo = d.correo.trim().toLowerCase();
    const existe = await DB.users.get(correo);
    if (LOGIN_MODO === "crear") {
      if (existe) return showLoginMsg("Ese correo ya tiene usuario en este navegador. Use «Ingresar».");
      const sal = Math.random().toString(36).slice(2) + Date.now().toString(36);
      const u = { correo, nombre: d.nombre.trim(), rol: d.rol, sal, clave: await hashClave(d.clave, sal), creado: new Date().toISOString(), activo: true };
      await DB.users.put(u);
      Auth.start(u);
      await logEvent("Usuario creado", `Rol: ${u.rol}`);
      await logEvent("Inicio de sesión", "");
    } else {
      if (!existe) return showLoginMsg("No hay un usuario con ese correo en este navegador. Use «Crear usuario».");
      if (existe.activo === false) return showLoginMsg("Este usuario está desactivado. Pida a Coordinación que lo active.");
      if (await hashClave(d.clave, existe.sal) !== existe.clave) {
        await logEvent("Intento de ingreso fallido", correo);
        return showLoginMsg("La clave no coincide.");
      }
      Auth.start(existe);
      await logEvent("Inicio de sesión", "");
    }
    LOGIN_MODO = "ingresar";
    afterLogin();
  };
  const c = $("#login-consulta");
  if (c) c.onclick = async () => {
    Auth.start({ correo: "", nombre: "Consulta", rol: "Consulta" });
    await logEvent("Inicio de sesión", "Solo consulta");
    afterLogin();
  };
}

function showLoginMsg(msg) {
  const card = $("#login-card");
  const d = Object.fromEntries(new FormData($("#login")));
  card.outerHTML = viewLogin(msg).replace(/^<div class="login-wrap">|<\/div>$/g, "");
  Object.entries(d).forEach(([k, v]) => { const el = $(`#login [name=${k}]`); if (el && k !== "clave") el.value = v; });
  bindLogin();
}

function userBox() {
  const u = Auth.user;
  if (!u) return "";
  return `<div class="userbox"><span class="ub-ico">${esc((u.nombre || "?").trim()[0].toUpperCase())}</span>
    <span class="ub-txt"><b>${esc(u.nombre)}</b><small>${esc(u.rol)}</small></span>
    <button class="btn small" id="logout">Salir</button></div>`;
}

/* --- pestaña Trazabilidad */
let TRAZA_FILTRO = { usuario: "", accion: "", texto: "" };

async function viewTrazabilidad() {
  const eventos = (await DB.log.all()).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const usuarios = [...new Set(eventos.map(e => e.nombre))].sort();
  const acciones = [...new Set(eventos.map(e => e.accion))].sort();
  const f = TRAZA_FILTRO, q = f.texto.toLowerCase();
  const lista = eventos.filter(e => (!f.usuario || e.nombre === f.usuario) && (!f.accion || e.accion === f.accion)
    && (!q || `${e.detalle} ${e.caso} ${e.correo}`.toLowerCase().includes(q)));
  const runs = await DB.all();
  const porUsuario = {};
  runs.filter(r => r.usuario).forEach(r => { const k = r.usuario.nombre; porUsuario[k] = porUsuario[k] || { pruebas: 0, pasos: 0, rol: r.usuario.rol }; porUsuario[k].pruebas++; porUsuario[k].pasos += r.steps.length; });
  const users = Auth.can("admin") ? await DB.users.all() : [];

  return `<div class="stack">
    <section class="card">
      <div class="row" style="margin-bottom:6px"><h2 style="margin:0">Trazabilidad de las pruebas</h2><span class="spacer"></span>
        ${Auth.can("exportar") ? `<button class="btn small" id="traza-csv">Exportar bitácora (CSV)</button>` : ""}</div>
      <p class="muted">Quién hizo qué y cuándo: ingresos, pruebas iniciadas, cada paso registrado, cambios de estado, exportaciones y eliminaciones. La bitácora no se puede editar desde la app.</p>
      <div class="kpis" style="grid-template-columns:repeat(3,minmax(0,1fr))">
        <div class="kpi"><b>${eventos.length}</b><span>eventos registrados</span></div>
        <div class="kpi"><b>${usuarios.length}</b><span>personas</span></div>
        <div class="kpi"><b>${eventos.filter(e => e.accion === "Paso registrado").length}</b><span>pasos firmados</span></div>
      </div>
    </section>
    ${Object.keys(porUsuario).length ? `<section class="card"><h3>Pruebas por persona</h3>
      <table><thead><tr><th>Persona</th><th>Rol</th><th>Pruebas</th><th>Pasos</th></tr></thead><tbody>
      ${Object.entries(porUsuario).map(([n, v]) => `<tr><td><b>${esc(n)}</b></td><td>${esc(v.rol)}</td><td>${v.pruebas}</td><td>${v.pasos}</td></tr>`).join("")}
      </tbody></table></section>` : ""}
    <section class="card">
      <div class="traza-filtros">
        <label class="f">Persona <select id="tf-usuario"><option value="">Todas</option>${usuarios.map(u => `<option ${u === f.usuario ? "selected" : ""}>${esc(u)}</option>`).join("")}</select></label>
        <label class="f">Acción <select id="tf-accion"><option value="">Todas</option>${acciones.map(a => `<option ${a === f.accion ? "selected" : ""}>${esc(a)}</option>`).join("")}</select></label>
        <label class="f">Buscar <input id="tf-texto" value="${esc(f.texto)}" placeholder="Caso, nodo, detalle…"></label>
      </div>
      ${lista.length ? `<table class="traza"><thead><tr><th>Fecha y hora</th><th>Persona</th><th>Rol</th><th>Acción</th><th>Detalle</th><th>Prueba</th></tr></thead><tbody>
        ${lista.slice(0, 500).map(e => `<tr><td>${fmtDateSec(e.fecha)}</td><td><b>${esc(e.nombre)}</b>${e.correo ? `<br><span class="muted small">${esc(e.correo)}</span>` : ""}</td><td>${esc(e.rol)}</td>
          <td>${esc(e.accion)}</td><td>${esc(e.detalle)}</td><td>${e.prueba ? `<button class="link" data-detail="${esc(e.prueba)}">${esc(e.caso)}</button>` : ""}</td></tr>`).join("")}
      </tbody></table>${lista.length > 500 ? `<p class="muted small">Se muestran los 500 más recientes; exporte el CSV para ver todos.</p>` : ""}`
      : `<p class="muted">No hay eventos con ese filtro.</p>`}
    </section>
    ${users.length ? `<section class="card"><h3>Usuarios de este navegador</h3>
      <table><thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Creado</th><th>Estado</th></tr></thead><tbody>
      ${users.map(u => `<tr><td><b>${esc(u.nombre)}</b></td><td>${esc(u.correo)}</td>
        <td><select class="vsel" data-urol="${esc(u.correo)}">${Object.keys(ROLES).map(r => `<option ${r === u.rol ? "selected" : ""}>${r}</option>`).join("")}</select></td>
        <td>${fmtDate(u.creado)}</td>
        <td>${u.correo === Auth.user.correo ? `<span class="muted small">Sesión actual</span>` : `<button class="btn small ${u.activo === false ? "" : "danger"}" data-uact="${esc(u.correo)}">${u.activo === false ? "Activar" : "Desactivar"}</button>`}</td></tr>`).join("")}
      </tbody></table></section>` : ""}
  </div>`;
}

function bindTrazabilidad() {
  const upd = () => { TRAZA_FILTRO = { usuario: $("#tf-usuario").value, accion: $("#tf-accion").value, texto: $("#tf-texto").value }; render(); };
  ["#tf-usuario", "#tf-accion"].forEach(s => { const el = $(s); if (el) el.onchange = upd; });
  const t = $("#tf-texto"); if (t) t.onchange = upd;
  const csv = $("#traza-csv"); if (csv) csv.onclick = async () => {
    const ev = (await DB.log.all()).sort((a, b) => a.fecha.localeCompare(b.fecha));
    const rows = [["fecha_hora", "persona", "correo", "rol", "accion", "detalle", "id_prueba", "caso"], ...ev.map(e => [e.fecha, e.nombre, e.correo, e.rol, e.accion, e.detalle, e.prueba, e.caso])];
    download(`salvia_bitacora_${new Date().toISOString().slice(0, 10)}.csv`, "\ufeff" + rows.map(r => r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n"), "text/csv");
    logEvent("Bitácora exportada", `${ev.length} eventos`);
  };
  $$("[data-urol]").forEach(s => s.onchange = async () => {
    const u = await DB.users.get(s.dataset.urol); const antes = u.rol; u.rol = s.value; await DB.users.put(u);
    await logEvent("Rol cambiado", `${u.nombre}: ${antes} → ${u.rol}`); toast("Rol actualizado"); render();
  });
  $$("[data-uact]").forEach(b => b.onclick = async () => {
    const u = await DB.users.get(b.dataset.uact); u.activo = u.activo === false; await DB.users.put(u);
    await logEvent(u.activo ? "Usuario activado" : "Usuario desactivado", u.nombre); render();
  });
}

const fmtDateSec = (iso) => iso ? new Date(iso).toLocaleString("es-CO", { dateStyle: "short", timeStyle: "medium" }) : "";
