/* Seguimiento del equipo en línea.
   Cada ingreso, prueba y evento se guarda también en la base de datos compartida, para que
   administración y coordinación vean lo que hace cada persona desde cualquier navegador.
   Las tablas no se leen directamente: cada llamada lleva el correo y una llave derivada de la
   clave de la persona, que la base de datos verifica. La clave nunca sale del navegador. */
const NUBE_URL = "https://kdejzqmltcyxvznfotmk.supabase.co";
const NUBE_LLAVE = "sb_publishable_NxFvW349q9lZj9fBTLScMg_3dSgS6hk";
const NUBE_SESION = "salvia-nube";
const NUBE_PENDIENTES = "salvia-nube-pendientes";
const NUBE_VERSION = "2026-12-22b";

const Nube = {
  correo: "", token: "", ok: false,
  timers: {},

  // la llave se calcula con el sal original de la persona, para que no cambie al crear la clave personal
  salDe(correo, u) {
    if (typeof ADMIN_INICIAL !== "undefined" && correo === ADMIN_INICIAL.correo) return ADMIN_INICIAL.sal;
    const fijo = (typeof USUARIOS_EQUIPO !== "undefined" ? USUARIOS_EQUIPO : []).find(x => x.correo === correo);
    return fijo ? fijo.sal : (u && u.sal) || correo;
  },
  async llave(clave, correo, u) {
    const sal = this.salDe(correo, u) + "|servidor";
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(clave), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: new TextEncoder().encode(sal), iterations: 120000, hash: "SHA-256" }, key, 256);
    return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, "0")).join("");
  },

  async rpc(fn, args) {
    const r = await fetch(`${NUBE_URL}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: NUBE_LLAVE, Authorization: `Bearer ${NUBE_LLAVE}` },
      body: JSON.stringify(args),
    });
    const txt = await r.text();
    if (!r.ok) {
      let m = txt; try { m = JSON.parse(txt).message || txt; } catch {}
      const e = new Error(m); e.credenciales = /credenciales/.test(m); throw e;
    }
    return txt ? JSON.parse(txt) : null;
  },

  cargar() {
    try { const s = JSON.parse(localStorage.getItem(NUBE_SESION) || "null"); if (s && Auth.user && s.correo === Auth.user.correo) { Object.assign(this, s, { ok: true }); } } catch {}
  },
  guardarSesion() { try { localStorage.setItem(NUBE_SESION, JSON.stringify({ correo: this.correo, token: this.token })); } catch {} },
  salir() { this.correo = this.token = ""; this.ok = false; try { localStorage.removeItem(NUBE_SESION); } catch {} },

  // al ingresar: registra el ingreso y sube lo pendiente
  async conectar(correo, clave, u) {
    if (!crypto.subtle) return;
    try {
      this.correo = correo; this.token = await this.llave(clave, correo, u);
      await this.rpc("chatbot_ingreso", { p_correo: correo, p_token: this.token });
      this.ok = true; this.guardarSesion(); this.subirPendientes(); this.visitaLuego();
      if (typeof traerEquipo === "function") setTimeout(traerEquipo, 800);
    } catch (e) {
      this.ok = false;
      // quien ya había creado su clave personal antes de existir el seguimiento la vincula una vez con su clave temporal
      if (e.credenciales && u && !u.debeCambiar) { this.avisarFallo(correo, "Clave del seguimiento no coincide (se pidió la clave temporal)"); return this.pedirVinculo(correo, u); }
      this.avisarFallo(correo, e.credenciales ? "Clave del seguimiento no coincide" : "Sin conexión: " + e.message);
      this.ultimoError = e.credenciales ? "La clave no coincide con la registrada en el seguimiento. Avise a administración." : "No hay conexión con el seguimiento. Puede ser la red o un bloqueo de la entidad; use Historial → «Descargar mis pruebas» y envíe el archivo a administración.";
      if (typeof toast === "function") toast("Sus pruebas no se están enviando al seguimiento del equipo. " + this.ultimoError);
    }
  },
  pedirVinculo(correo, u) {
    modal(`<form id="vincular" class="form" style="max-width:440px">
      <h2 class="full" style="margin:0">Conectar su usuario al seguimiento</h2>
      <p class="muted full" style="margin:0">Para que administración vea sus pruebas, escriba una sola vez la <b>clave temporal</b> que le entregaron al crear su usuario. Su clave personal no cambia.</p>
      <label class="f full">Clave temporal <input name="temporal" type="password" required autocomplete="off"></label>
      <p class="login-msg full" id="vin-msg"></p>
      <div class="full row"><button class="btn ghost" type="button" id="vin-luego">Más tarde</button><span class="spacer"></span><button class="btn primary" type="submit">Conectar</button></div>
    </form>`);
    $("#vin-luego").onclick = () => closeModal();
    $("#vincular").onsubmit = async (ev) => {
      ev.preventDefault();
      try {
        const temporal = await this.llave(ev.target.temporal.value, correo, u);
        await this.rpc("chatbot_cambiar_token", { p_correo: correo, p_token: temporal, p_nuevo: this.token });
        await this.rpc("chatbot_ingreso", { p_correo: correo, p_token: this.token });
        this.ok = true; this.guardarSesion(); this.subirPendientes();
        closeModal(); toast("Listo: sus pruebas ya se ven en el seguimiento del equipo"); render();
        if (typeof afterLogin === "function" && !RUN) afterLogin();
      } catch (e) { $("#vin-msg").textContent = e.credenciales ? "La clave temporal no coincide." : "No se pudo conectar. Revise la conexión a internet."; }
    };
  },
  async cambiarClave(nueva) {
    if (!this.ok || !crypto.subtle) return;
    try {
      const t = await this.llave(nueva, this.correo, null);
      await this.rpc("chatbot_cambiar_token", { p_correo: this.correo, p_token: this.token, p_nuevo: t });
      this.token = t; this.guardarSesion();
    } catch (e) { console.warn("No se actualizó la clave en el seguimiento", e.message); }
  },

  pendientes() { try { return JSON.parse(localStorage.getItem(NUBE_PENDIENTES) || "[]"); } catch { return []; } },
  marcarPendiente(id, si) {
    const p = new Set(this.pendientes()); si ? p.add(id) : p.delete(id);
    try { localStorage.setItem(NUBE_PENDIENTES, JSON.stringify([...p])); } catch {}
  },
  esMia(run) {
    if (!run || run.remota || !Auth.user) return false;
    return !run.usuario || run.usuario.correo === Auth.user.correo;
  },
  // cada vez que se guarda una prueba propia, se sube (agrupando cambios seguidos)
  alGuardar(run) {
    if (!this.esMia(run) || !run.usuario) return;
    this.visitaLuego();
    this.marcarPendiente(run.id, true);
    if (!this.ok) return;
    clearTimeout(this.timers[run.id]);
    this.timers[run.id] = setTimeout(() => this.subir(run.id), 1200);
  },
  async subir(id) {
    const run = await DB.get(id); if (!run) return this.marcarPendiente(id, false);
    const enviar = (datos) => this.rpc("chatbot_guardar_prueba", { p_correo: this.correo, p_token: this.token, p_id: id, p_datos: datos });
    const datos = { ...run }; delete datos.remota;
    try { await enviar(datos); this.marcarPendiente(id, false); return true; }
    catch (e) {
      if (e.credenciales) { console.warn("Prueba pendiente de subir", id, e.message); return false; }
      // una prueba con muchos pantallazos puede ser muy pesada: se sube sin las imágenes y se deja la cuenta
      try {
        const sin = (l) => (l || []).map(s => ({ name: s.name, at: s.at, enNavegador: true }));
        await enviar({ ...datos, steps: (datos.steps || []).map(s => ({ ...s, shots: sin(s.shots) })), finalShots: sin(datos.finalShots) });
        this.marcarPendiente(id, false); return true;
      } catch (e2) { console.warn("Prueba pendiente de subir", id, e2.message); return false; }
    }
  },
  async subirPendientes() {
    const mias = (await DB.all()).filter(r => r.usuario && r.usuario.correo === this.correo && !r.remota).map(r => r.id);
    let n = 0;
    for (const id of new Set([...this.pendientes(), ...mias])) if (await this.subir(id)) n++;
    return n;
  },
  // quien ya tenía la sesión abierta antes de existir el seguimiento se conecta una vez con su clave
  avisarFallo(correo, motivo) { this.rpc("chatbot_intento", { p_correo: correo, p_motivo: `${motivo} · ${navigator.userAgent.slice(0, 120)}` }).catch(() => {}); },
  pedirConexion(forzar) {
    if (this.ok || !Auth.user || $("#modal:not(.hidden)")) return;
    if (!crypto.subtle) return toast("Este navegador no permite conectar el seguimiento. Abra la plataforma con https:// en Chrome o Edge.");
    try { if (!forzar && sessionStorage.getItem("salvia-nube-luego")) return; } catch {}
    modal(`<form id="conectar-nube" class="form" style="max-width:440px">
      <h2 class="full" style="margin:0">Conecte su usuario al seguimiento</h2>
      <p class="muted full" style="margin:0">${Auth.user.rol === "Administrador" ? "Escriba su clave una sola vez para traer a su Historial, a la Cobertura y al Seguimiento las pruebas que ha registrado todo el equipo." : "Administración ya puede ver el avance del equipo. Escriba su clave de ingreso una sola vez para enviar las pruebas que ya hizo en este navegador."}</p>
      <label class="f full">Su clave <input name="clave" type="password" required autocomplete="current-password"></label>
      <p class="login-msg full" id="con-msg"></p>
      <div class="full row"><button class="btn ghost" type="button" id="con-luego">Más tarde</button><span class="spacer"></span><button class="btn primary" type="submit">Conectar</button></div>
    </form>`);
    $("#con-luego").onclick = () => { try { sessionStorage.setItem("salvia-nube-luego", "1"); } catch {} closeModal(); };
    $("#conectar-nube").onsubmit = async (ev) => {
      ev.preventDefault();
      const btn = ev.target.querySelector("[type=submit]"), msg = $("#con-msg");
      const u = await DB.users.get(Auth.user.correo), clave = ev.target.clave.value;
      if (!u || await hashClave(clave, u.sal) !== u.clave) return msg.textContent = "La clave no coincide.";
      btn.disabled = true; btn.textContent = "Conectando…";
      await this.conectar(u.correo, clave, u);
      if ($("#vincular")) return;  // pidió la clave temporal
      if (!this.ok) { btn.disabled = false; btn.textContent = "Conectar"; return msg.textContent = this.ultimoError || "No se pudo conectar. Revise la conexión a internet."; }
      closeModal(); toast(Auth.user.rol === "Administrador" ? "Conectado: en unos segundos aparecen las pruebas del equipo" : "Listo: sus pruebas ya se ven en el seguimiento del equipo"); render();
    };
  },
  async subirDeRespaldo(pruebas) {
    if (!this.ok || !["Administrador", "Coordinación"].includes(Auth.user?.rol)) return 0;
    const equipo = new Set((typeof USUARIOS_EQUIPO !== "undefined" ? USUARIOS_EQUIPO : []).map(u => u.correo));
    let n = 0;
    for (const r of pruebas) if (r && r.id && r.usuario && equipo.has(r.usuario.correo) && await this.subir(r.id)) n++;
    return n;
  },
  // cada navegador que abre la plataforma se reporta, con las pruebas del equipo que tiene guardadas,
  // para que administración las encuentre aunque la persona no haya conectado su usuario
  navegador() {
    try { let id = localStorage.getItem("salvia-navegador"); if (!id) { id = "nav-" + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem("salvia-navegador", id); } return id; }
    catch { return ""; }
  },
  async reportarVisita() {
    const id = this.navegador(); if (!id) return;
    try {
      const equipo = new Set((typeof USUARIOS_EQUIPO !== "undefined" ? USUARIOS_EQUIPO : []).map(u => u.correo));
      const mias = (await DB.all()).filter(r => r.usuario && equipo.has(r.usuario.correo) && !r.remota);
      const sin = (l) => (l || []).map(s => ({ name: s.name, at: s.at, enNavegador: true }));
      const pruebas = mias.map(r => ({ ...r, steps: (r.steps || []).map(s => ({ ...s, shots: sin(s.shots) })), finalShots: sin(r.finalShots) }));
      const porPersona = {}; mias.forEach(r => { porPersona[r.usuario.correo] = (porPersona[r.usuario.correo] || 0) + 1; });
      const usuarios = (await DB.users.all()).filter(u => equipo.has(u.correo) && !u.debeCambiar).map(u => u.correo);
      await this.rpc("chatbot_visita", { p_id: id, p_agente: navigator.userAgent, p_version: NUBE_VERSION, p_sesion: Auth.user ? Auth.user.correo || Auth.user.nombre : "",
        p_resumen: { pruebas: porPersona, usuarios, conectado: this.ok }, p_pruebas: pruebas });
    } catch (e) { console.warn("No se pudo reportar el navegador", e.message); }
  },
  visitaLuego() { clearTimeout(this.timers.visita); this.timers.visita = setTimeout(() => this.reportarVisita(), 5000); },
  recuperada(id, navegador) { return this.rpc("chatbot_recuperada", { p_correo: this.correo, p_token: this.token, p_id: id, p_navegador: navegador }); },
  // administración y coordinación reciben en su navegador las pruebas del equipo, para que la cobertura,
  // el historial, la validación y los informes cuenten el trabajo de todas las personas
  async sincronizarEquipo() {
    if (!this.ok || Auth.user?.rol !== "Administrador" || this.sincronizando) return 0;
    this.sincronizando = true; let n = 0;
    try {
      const d = await this.equipo();
      let vistos = {}; try { vistos = JSON.parse(localStorage.getItem("salvia-nube-sync") || "{}"); } catch {}
      for (const p of d.pruebas || []) {
        const local = await DB.get(p.id);
        if (local && !local.remota) continue;            // la copia propia de este navegador manda
        if (local && vistos[p.id] === p.actualizado) continue;
        const datos = await this.prueba(p.id);
        if (datos) { await DB.put({ ...datos, remota: true }); vistos[p.id] = p.actualizado; n++; }
      }
      try { localStorage.setItem("salvia-nube-sync", JSON.stringify(vistos)); } catch {}
    } catch (e) { console.warn("No se pudo traer las pruebas del equipo", e.message); }
    this.sincronizando = false;
    return n;
  },
  alBorrar(id) { if (this.ok) this.rpc("chatbot_borrar_prueba", { p_correo: this.correo, p_token: this.token, p_id: id }).catch(() => {}); },
  evento(accion, detalle, prueba) {
    if (!this.ok || accion === "Inicio de sesión") return;
    this.rpc("chatbot_evento", { p_correo: this.correo, p_token: this.token, p_accion: accion, p_detalle: detalle || "", p_prueba: prueba || "" }).catch(() => {});
  },
  equipo() { return this.rpc("chatbot_equipo", { p_correo: this.correo, p_token: this.token }); },
  prueba(id) { return this.rpc("chatbot_prueba", { p_correo: this.correo, p_token: this.token, p_id: id }); },
};
