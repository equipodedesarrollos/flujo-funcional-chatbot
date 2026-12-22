/* Inicio de sesión y bitácora de trazabilidad.
   La app no tiene servidor (se publica como página estática), así que los usuarios y la
   bitácora se guardan en IndexedDB de este navegador. La clave se guarda como hash
   PBKDF2 con sal; nunca en texto plano. La bitácora se exporta junto con el respaldo. */

const ROLES = {
  "Administrador": "Crea y administra usuarios; puede todo",
  "Coordinación": "Registra pruebas, importa, limpia y crea usuarios Tester y Consulta",
  "Tester": "Registra pruebas y evidencias",
  "Consulta": "Solo ve el historial de las pruebas, su detalle y su informe",
};

/* Administrador inicial: existe en todos los navegadores. La clave se entrega aparte
   y conviene cambiarla en el primer ingreso (botón «Clave»). */
const ADMIN_INICIAL = {
  correo: "admin@salvia.gov.co", nombre: "Administrador SALVIA", rol: "Administrador",
  sal: "d0f8788883cbe6653e8e3103",
  clave: "pbkdf2:a4ae01ce0cfec9858568f300915f260a0823f9d1589c601b3092066ab31cc751",
};
// Correos que usó antes el administrador; si alguno sigue guardado en el navegador se pasa al actual
const ADMIN_CORREOS_ANTERIORES = ["desarrollo02@salvia.gov.co", "admin@salvia.local"];

async function asegurarAdmin() {
  // Si en este navegador existe el administrador con el correo anterior, se pasa al nuevo
  // conservando su clave, y la sesión abierta sigue activa con el correo nuevo.
  try {
    for (const anterior of ADMIN_CORREOS_ANTERIORES) {
      const viejo = await DB.users.get(anterior);
      // solo se mueve si es el administrador; ese correo puede pertenecer ahora a otra persona (por ejemplo un tester)
      if (!viejo || viejo.rol !== "Administrador") continue;
      if (!(await DB.users.get(ADMIN_INICIAL.correo))) await DB.users.put({ ...viejo, correo: ADMIN_INICIAL.correo });
      await DB.users.del(anterior);
      if (Auth.user && Auth.user.correo === anterior) { Auth.user.correo = ADMIN_INICIAL.correo; Auth.touch(); }
    }
  } catch (e) { console.warn("No se pudo actualizar el correo del administrador", e); }
  try { if (!(await DB.users.get(ADMIN_INICIAL.correo))) await DB.users.put({ ...ADMIN_INICIAL, creado: new Date().toISOString(), activo: true }); }
  catch (e) { console.warn("No se pudo crear el administrador inicial", e); }
  // usuarios fijos del equipo: se crean si faltan y nunca se reemplaza una clave personal ya creada
  try {
    for (const u of (typeof USUARIOS_EQUIPO !== "undefined" ? USUARIOS_EQUIPO : [])) {
      const prev = await DB.users.get(u.correo);
      if (!prev || (prev.debeCambiar && (prev.emitido || 0) < u.emitido)) await DB.users.put({ ...u, debeCambiar: true, activo: prev ? prev.activo !== false : true, creado: prev?.creado || new Date().toISOString() });
    }
  } catch (e) { console.warn("No se pudieron cargar los usuarios del equipo", e); }
}
const SESSION_KEY = "salvia-sesion";
const SESSION_HORAS = 12;

const Auth = {
  user: null,

  load() {
    try {
      const s = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
      // las sesiones sin correo eran del antiguo ingreso «solo consulta», que ya no existe
      if (s && s.correo && Date.now() - s.ultimo < SESSION_HORAS * 3600e3) { this.user = s; this.touch(); }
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
    Nube.salir();
    this.user = null;
    localStorage.removeItem(SESSION_KEY);
  },

  /* Permisos por rol */
  // Pestañas que ve cada rol; Consulta solo ve el historial, para seguir la gestión de las pruebas
  vistas() {
    const rol = this.user?.rol;
    if (rol === "Consulta") return ["historial"];
    // la cobertura del equipo la ve solo el administrador
    return ["ejecutar", "validacion", "historial", ...(rol === "Administrador" ? ["cobertura"] : []), "seguimiento", "trazabilidad"];
  },

  can(accion, run) {
    const rol = this.user?.rol;
    if (!rol) return false;
    if (rol === "Administrador") return true;
    if (rol === "Coordinación") return accion !== "usuariosAdmin";
    if (rol === "Consulta") return accion === "verInforme";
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
  if (typeof Nube !== "undefined") Nube.evento(accion, detalle, run ? `${run.id} · ${run.caseId || "libre"}` : "");
  return e;
}

async function eventosDe(runId) {
  return (await DB.log.all()).filter(e => e.prueba === runId).sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/* --- pantalla de ingreso
   Los usuarios los crea el administrador (o Coordinación). Cada persona recibe su clave
   temporal y un enlace de acceso que registra su usuario en el navegador donde lo abre. */
let LOGIN_MSG = "", LOGIN_OK = "";

function viewLogin() {
  // Pantalla de ingreso: presentación de la plataforma a la izquierda y formulario a la derecha
  return `<div class="login-wrap">
    <div class="login-split">
      <aside class="login-marca">
        <img src="isotipo-blanco.png" alt="" class="lm-isotipo" aria-hidden="true">
        <div class="lm-top">
          <p class="lm-kicker">Equipo Desarrollos SALVIA</p>
          <h2>Plataforma de gestión de pruebas <em>Chatbot</em></h2>
          <p class="lm-txt">Ejecución y seguimiento de las pruebas funcionales del chatbot SALVIA en WhatsApp y en la página web.</p>
        </div>
        <ul class="lm-pasos">
          <li><b>Ejecute</b><span>Recorra el árbol nodo por nodo mientras conversa con el bot.</span></li>
          <li><b>Evidencie</b><span>Marque si cumple y adjunte el pantallazo de cada paso.</span></li>
          <li><b>Haga seguimiento</b><span>Consulte métricas, hallazgos y la bitácora del equipo.</span></li>
        </ul>
      </aside>
      <section class="login" id="login-card">
        <img src="logo-salvia.png" alt="SALVIA" class="login-logo">
        <p class="login-hola">Le damos la bienvenida</p>
        <h2>Ingrese a la plataforma</h2>
        ${LOGIN_OK ? `<p class="login-ok">${esc(LOGIN_OK)}</p>` : ""}
        <form id="login" class="form" autocomplete="on">
          <label class="f full">Correo <input name="correo" type="email" required autocomplete="username" placeholder="nombre@salvia.gov.co"></label>
          <label class="f full">Clave
            <span class="clave-wrap"><input name="clave" type="password" minlength="4" required autocomplete="current-password" placeholder="Su clave">
            <button type="button" class="ver-clave" id="ver-clave" aria-label="Mostrar la clave">Mostrar</button></span></label>
          ${LOGIN_MSG ? `<p class="login-msg full">${esc(LOGIN_MSG)}</p>` : ""}
          <div class="full"><button class="btn primary big" type="submit">Entrar</button></div>
        </form>
        <p class="muted small login-nota"><b>¿No tiene usuario?</b> Pídalo al administrador: le entregará una clave temporal y un enlace de acceso.
          Abra el enlace en el navegador donde va a trabajar y luego ingrese con su correo y esa clave.</p>
      </section>
    </div>
    <p class="login-legal">Equipo Desarrollos SALVIA</p>
  </div>`;
}

function bindLogin() {
  const vc = $("#ver-clave");
  if (vc) vc.onclick = () => {
    const inp = vc.previousElementSibling, ver = inp.type === "password";
    inp.type = ver ? "text" : "password";
    vc.textContent = ver ? "Ocultar" : "Mostrar";
    vc.setAttribute("aria-label", ver ? "Ocultar la clave" : "Mostrar la clave");
  };
  const f = $("#login");
  if (f) f.onsubmit = async (e) => {
    e.preventDefault();
    await asegurarAdmin();
    const d = Object.fromEntries(new FormData(f));
    const correo = d.correo.trim().toLowerCase();
    const u = await DB.users.get(correo);
    LOGIN_OK = "";
    if (!u) return showLoginMsg("No hay un usuario con ese correo en este navegador. Abra el enlace de acceso que le entregó el administrador.", correo);
    if (u.activo === false) return showLoginMsg("Este usuario está desactivado. Pida al administrador que lo active.", correo);
    if (await hashClave(d.clave, u.sal) !== u.clave) {
      await logEvent("Intento de ingreso fallido", correo);
      return showLoginMsg("La clave no coincide.", correo);
    }
    LOGIN_MSG = "";
    Auth.start(u);
    await logEvent("Inicio de sesión", "");
    await Nube.conectar(correo, d.clave, u);
    if (!$("#vincular")) afterLogin();
  };
}

function showLoginMsg(msg, correo) {
  LOGIN_MSG = msg;
  render().then(() => { const el = $("#login [name=correo]"); if (el) el.value = correo || ""; });
}

/* --- claves temporales, enlaces de acceso y cambio de clave */
function claveTemporal() {
  const alf = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const r = crypto.getRandomValues(new Uint32Array(10));
  return "Sv-" + [...r].map(x => alf[x % alf.length]).join("");
}
const b64url = (txt) => btoa(unescape(encodeURIComponent(txt))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deb64url = (t) => decodeURIComponent(escape(atob(t.replace(/-/g, "+").replace(/_/g, "/"))));

async function credencialesNuevas(u) {
  const temporal = claveTemporal();
  const sal = crypto.getRandomValues(new Uint32Array(3)).join("-");
  const emitido = Date.now();
  const usuario = { ...u, sal, clave: await hashClave(temporal, sal), debeCambiar: true, activo: true, emitido };
  // el enlace lleva el hash de la clave, nunca la clave
  const datos = { c: usuario.correo, n: usuario.nombre, r: usuario.rol, s: sal, h: usuario.clave, t: emitido };
  const enlace = location.href.split("#")[0] + "#acceso=" + b64url(JSON.stringify(datos));
  return { usuario, temporal, enlace };
}

/* Al abrir un enlace de acceso, registra el usuario en este navegador */
async function procesarEnlaceAcceso() {
  // enlace con varios usuarios a la vez: registra al equipo completo en este navegador
  const g = location.hash.match(/^#usuarios=([\w-]+)/);
  if (g) {
    try {
      const lista = JSON.parse(deb64url(g[1]));
      let nuevos = 0, iguales = 0;
      for (const d of lista) {
        if (!d.c || !d.h || !ROLES[d.r] || d.r === "Administrador") continue;
        const prev = await DB.users.get(d.c);
        if (!prev || (prev.debeCambiar && (prev.emitido || 0) <= d.t)) {
          await DB.users.put({ correo: d.c, nombre: d.n, rol: d.r, sal: d.s, clave: d.h, debeCambiar: true, activo: true, emitido: d.t, creado: prev?.creado || new Date().toISOString() });
          nuevos++;
        } else iguales++;
      }
      LOGIN_OK = `Se registraron ${nuevos} usuario${nuevos === 1 ? "" : "s"} en este navegador${iguales ? ` (${iguales} ya tenían clave personal)` : ""}.`;
    } catch { LOGIN_MSG = "El enlace de usuarios no es válido."; }
    history.replaceState(null, "", location.pathname + location.search);
    return;
  }
  const m = location.hash.match(/^#acceso=([\w-]+)/);
  if (!m) return;
  try {
    const d = JSON.parse(deb64url(m[1]));
    if (!d.c || !d.h || !ROLES[d.r]) throw new Error("incompleto");
    const prev = await DB.users.get(d.c);
    // un enlace viejo no reemplaza una clave que la persona ya cambió
    if (!prev || (prev.debeCambiar && (prev.emitido || 0) <= d.t)) {
      await DB.users.put({ correo: d.c, nombre: d.n, rol: d.r, sal: d.s, clave: d.h, debeCambiar: true, activo: true, emitido: d.t, creado: prev?.creado || new Date().toISOString() });
      LOGIN_OK = `Acceso de ${d.n} listo en este navegador. Ingrese con ${d.c} y la clave temporal que le entregaron.`;
    } else {
      LOGIN_OK = `${d.n} ya tiene usuario en este navegador. Ingrese con su clave actual.`;
    }
  } catch { LOGIN_MSG = "El enlace de acceso no es válido. Pida uno nuevo al administrador."; }
  history.replaceState(null, "", location.pathname + location.search);
}

function pedirCambioClave(obligatorio) {
  modal(`<form id="cambio-clave" class="form" style="max-width:420px">
    <h2 class="full" style="margin:0">${obligatorio ? "Cree su clave personal" : "Cambiar mi clave"}</h2>
    <p class="muted full" style="margin:0">${obligatorio ? "Está usando una clave temporal. Escriba una clave nueva que solo usted conozca (mínimo 8 caracteres)." : "La clave cambia en este navegador."}</p>
    ${obligatorio ? "" : `<label class="f full">Clave actual <input name="actual" type="password" required autocomplete="current-password"></label>`}
    <label class="f full">Clave nueva <input name="nueva" type="password" minlength="8" required autocomplete="new-password"></label>
    <label class="f full">Repita la clave nueva <input name="repite" type="password" minlength="8" required autocomplete="new-password"></label>
    <p class="login-msg full" id="cc-msg"></p>
    <div class="full row"><span class="spacer"></span><button class="btn primary" type="submit">Guardar clave</button></div>
  </form>`);
  const bloquear = (si) => { $(".modal-close").classList.toggle("hidden", si); if (si) $("#modal").dataset.bloqueado = "1"; else delete $("#modal").dataset.bloqueado; };
  bloquear(obligatorio);
  $("#cambio-clave").onsubmit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target)), msg = $("#cc-msg");
    const u = await DB.users.get(Auth.user.correo);
    if (!obligatorio && await hashClave(d.actual, u.sal) !== u.clave) return msg.textContent = "La clave actual no coincide.";
    if (d.nueva !== d.repite) return msg.textContent = "Las claves nuevas no coinciden.";
    if (await hashClave(d.nueva, u.sal) === u.clave) return msg.textContent = "Use una clave distinta a la anterior.";
    u.sal = crypto.getRandomValues(new Uint32Array(3)).join("-");
    u.clave = await hashClave(d.nueva, u.sal); u.debeCambiar = false; u.cambioClave = new Date().toISOString();
    await DB.users.put(u);
    await Nube.cambiarClave(d.nueva);
    await logEvent("Clave cambiada", obligatorio ? "Reemplazó la clave temporal" : "");
    bloquear(false); closeModal(); toast("Clave guardada"); afterLogin();
  };
}

function userBox() {
  const u = Auth.user;
  if (!u) return "";
  return `<div class="userbox"><span class="ub-ico">${esc((u.nombre || "?").trim()[0].toUpperCase())}</span>
    <span class="ub-txt"><b>${esc(u.nombre)}</b><small>${esc(u.rol)}</small></span>
    ${u.correo && typeof Nube !== "undefined" && !Nube.ok ? `<button class="btn small nube-off" id="nube-conectar" title="Sus pruebas todavía no llegan al seguimiento del equipo">Sin conexión al seguimiento · Conectar</button>` : ""}
    ${u.correo ? `<button class="btn small" id="mi-clave" title="Cambiar mi clave">Clave</button>` : ""}<button class="btn small" id="logout">Salir</button></div>`;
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
  const users = Auth.can("admin") ? (await DB.users.all()).sort((a, b) => (a.creado || "").localeCompare(b.creado || "")) : [];
  const rolesPermitidos = Auth.can("usuariosAdmin") ? Object.keys(ROLES) : ["Tester", "Consulta"];

  return `<div class="stack">
    ${Auth.can("admin") ? `<section class="card" id="usuarios"><h3>Usuarios</h3>
      <p class="muted">Cree aquí el usuario de cada persona. La app genera una <b>clave temporal</b> y un <b>enlace de acceso</b>; entrégueselos por un canal seguro. La persona abre el enlace en el navegador donde va a trabajar, ingresa y crea su clave personal. Los 14 usuarios del equipo de pruebas ya vienen incluidos en la plataforma y existen en cualquier navegador; un usuario nuevo creado aquí queda solo en este navegador hasta que se agregue a la plataforma.</p>
      <form id="nuevo-usuario" class="form nu-form">
        <label class="f">Nombre completo <input name="nombre" required></label>
        <label class="f">Correo <input name="correo" type="email" required></label>
        <label class="f">Rol <select name="rol">${rolesPermitidos.map(r => `<option ${r === "Tester" ? "selected" : ""}>${r}</option>`).join("")}</select></label>
        <div class="f nu-btn"><button class="btn primary" type="submit">Crear usuario</button></div>
      </form>
      <table><thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Creado</th><th>Clave</th><th>Estado</th></tr></thead><tbody>
      ${users.map(u => { const yo = u.correo === Auth.user.correo, editable = !yo && (Auth.can("usuariosAdmin") || ["Tester", "Consulta"].includes(u.rol));
        return `<tr><td><b>${esc(u.nombre)}</b></td><td>${esc(u.correo)}</td>
        <td>${editable ? `<select class="vsel" data-urol="${esc(u.correo)}">${rolesPermitidos.map(r => `<option ${r === u.rol ? "selected" : ""}>${r}</option>`).join("")}</select>` : esc(u.rol)}</td>
        <td>${fmtDate(u.creado)}</td>
        <td>${u.debeCambiar ? `<span class="pill curso">Temporal</span>` : `<span class="pill Pasa">Personal</span>`}${editable ? `<br><button class="link" data-ureset="${esc(u.correo)}">Nueva clave y enlace</button>` : ""}</td>
        <td>${yo ? `<span class="muted small">Sesión actual</span>` : editable ? `<button class="btn small ${u.activo === false ? "" : "danger"}" data-uact="${esc(u.correo)}">${u.activo === false ? "Activar" : "Desactivar"}</button>` : ""}</td></tr>`; }).join("")}
      </tbody></table></section>` : ""}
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
  const nu = $("#nuevo-usuario");
  if (nu) nu.onsubmit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(nu)), correo = d.correo.trim().toLowerCase();
    if (await DB.users.get(correo)) return toast("Ya existe un usuario con ese correo. Use «Nueva clave y enlace».");
    const { usuario, temporal, enlace } = await credencialesNuevas({ correo, nombre: d.nombre.trim(), rol: d.rol, creado: new Date().toISOString(), creadoPor: Auth.user.correo });
    await DB.users.put(usuario);
    await logEvent("Usuario creado", `${usuario.nombre} · ${usuario.correo} · ${usuario.rol}`);
    await render(); mostrarCredenciales(usuario, temporal, enlace);
  };
  $$("[data-ureset]").forEach(b => b.onclick = async () => {
    const u = await DB.users.get(b.dataset.ureset);
    if (!await ask(`¿Generar una clave temporal nueva para ${u.nombre}? La anterior deja de servir.`)) return;
    const { usuario, temporal, enlace } = await credencialesNuevas(u);
    await DB.users.put(usuario);
    await logEvent("Clave restablecida", `${u.nombre} · ${u.correo}`);
    await render(); mostrarCredenciales(usuario, temporal, enlace);
  });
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

/* Datos de acceso para entregar a la persona: la clave temporal solo se muestra aquí */
function mostrarCredenciales(u, temporal, enlace) {
  const texto = `Usuario de pruebas del chatbot SALVIA\nNombre: ${u.nombre}\nCorreo: ${u.correo}\nRol: ${u.rol}\nClave temporal: ${temporal}\nEnlace de acceso: ${enlace}\n\n1. Abra el enlace en el navegador donde va a trabajar.\n2. Ingrese con su correo y la clave temporal.\n3. Cree su clave personal.`;
  modal(`<h2 style="margin-top:0">Usuario listo: ${esc(u.nombre)}</h2>
    <p class="muted">Entregue estos datos a la persona. La clave temporal solo se muestra ahora.</p>
    <dl class="meta cred"><dt>Correo</dt><dd>${esc(u.correo)}</dd><dt>Rol</dt><dd>${esc(u.rol)}</dd><dt>Clave temporal</dt><dd><code>${esc(temporal)}</code></dd>
      <dt>Enlace de acceso</dt><dd><code class="cred-link">${esc(enlace)}</code></dd></dl>
    <div class="row"><span class="spacer"></span><button class="btn primary" id="cred-copy">Copiar datos de acceso</button></div>`);
  $("#cred-copy").onclick = async () => { try { await navigator.clipboard.writeText(texto); toast("Datos copiados"); } catch { toast("No se pudo copiar; selecciónelos a mano"); } };
}
