/* Árbol de decisión del chatbot SALVIA – versión 03 (15-12-2026)
   Fuente: Flujo-Chatbot_SALVIA_conexiones_15122026.xlsx (catálogo de nodos)
   y Flujo-Chatbot_SALVIA_15122026_FIN.pdf (diagrama final).
   Cada opción lleva el nodo destino en «to». N3a no tiene un destino fijo:
   abre la rama del perfil elegido en N3 (víctima, tercero, familiar u hombre).
   «FIN» marca el final de la conversación. */

const TREE_VERSION = "v03";
const TREE_LABEL = "Versión final del árbol · 15-12-2026";

const NODES = {

  // 1. Inicio y seguridad
  Na: { tipo: "Información", nombre: "Bienvenida", fase: "1. Inicio y seguridad",
    msg: "Hola, bienvenida(o) a SALVIA: el Sistema Nacional de Registro, Atención, Seguimiento y Monitoreo de Violencias Basadas en Género. Estamos aquí para acompañarte 24/7. En cualquier momento puedes escribir SALIR si necesitas cerrar rápidamente esta conversación.",
    regla: "Sin formulario, datos de identificación ni casillas previas.",
    datos: "canal, fecha_hora_inicio",
    opts: [
      { label: "Mensaje mostrado", to: "N1" } ] },
  N1: { tipo: "Decisión", nombre: "Pregunta prioritaria de seguridad", fase: "1. Inicio y seguridad",
    msg: "¿En este momento, tú o la persona por quien nos contactas necesitan ayuda urgente para proteger su vida?",
    regla: "Si responde No, pasar directamente a N2. No volver a preguntar por seguridad durante el reporte ordinario.",
    datos: "necesidad_ayuda_urgente · Obligatorio",
    opts: [
      { label: "Sí, se necesita ayuda urgente.", to: "E0" },
      { label: "No, en este momento no se necesita ayuda urgente.", to: "N2" },
      { label: "No lo sé.", to: "E0" } ] },

  // 2. Ruta crítica
  E0: { tipo: "Información", nombre: "Tratamiento de datos en situación de riesgo", fase: "2. Ruta crítica",
    msg: "Tu seguridad es nuestra prioridad. Ante la situación que nos informas, SALVIA podrá utilizar los datos personales necesarios para brindarte atención y protección, sin autorización previa cuando la ley lo permita. Tu información será tratada de manera confidencial.",
    regla: "Mensaje informativo; no exige aceptación.",
    datos: "",
    opts: [
      { label: "Mensaje mostrado (no exige aceptación)", to: "E0a" } ] },
  E0a: { tipo: "Documento de identificación", nombre: "Número de documento de identificación", fase: "2. Ruta crítica",
    msg: "¿Cuál es tu número de documento de identificación?",
    regla: "Validar formato numérico, sin puntos, espacios ni caracteres especiales.",
    datos: "numero_documento · Obligatorio",
    opts: [
      { label: "Escribe el número de documento", to: "E1" },
      { label: "Confirma el número informado", to: "E1" } ] },
  E1: { tipo: "Captura de dato", nombre: "Georreferenciación", fase: "2. Ruta crítica",
    msg: "¿Dónde estás ahora? Si es seguro, comparte tu ubicación o indica el municipio, barrio, vereda o un lugar cercano.",
    regla: "Permitir compartir la ubicación mediante georreferenciación o registrar una referencia territorial. No insistir ni bloquear la continuidad del flujo si la persona desconoce su ubicación. Cuando se haya proporcionado información sobre la ubicación, esta deberá ser verificada por el equipo de atención durante la llamada, cuando corresponda.",
    datos: "ubicacion_gps, fuente_ubicacion, referencia_territorial · No bloqueante",
    opts: [
      { label: "Comparte la ubicación con un toque", to: "RC1" },
      { label: "Escribe la dirección o una referencia", to: "RC1" },
      { label: "No sé", to: "RC1" } ] },
  RC1: { tipo: "Decisión", nombre: "Recibir llamada", fase: "2. Ruta crítica",
    msg: "Vamos a ayudarte, ¿es seguro que te llamemos ahora?",
    regla: "Si la persona manifiesta que puede recibir una llamada en ese momento, continuar a RC1t. En caso contrario, continuar a RC4, donde podrá elegir entre continuar por chat o recibir una llamada en otro momento.",
    datos: "consentimiento_llamada · Obligatorio",
    opts: [
      { label: "Sí, puedo recibir una llamada.", to: "RC1t" },
      { label: "No, en este momento no puedo recibir llamadas.", to: "RC4" } ] },
  RC1t: { tipo: "Captura de dato", nombre: "Número seguro", fase: "2. Ruta crítica",
    msg: "¿A qué número podemos llamarte de forma segura?",
    regla: "Activar únicamente cuando la persona manifieste en RC1 que puede recibir una llamada en ese momento. Solicitar o confirmar un número telefónico seguro. La captura del número no deberá bloquear la continuidad del flujo. Continuar a RC2.",
    datos: "telefono_confirmado · No bloqueante",
    opts: [
      { label: "Escribe el número", to: "RC2" },
      { label: "Confirma el número informado", to: "RC2" },
      { label: "No da el número (no bloquea)", to: "RC2" } ] },
  RC2: { tipo: "Handoff", nombre: "Recontacto inmediato", fase: "2. Ruta crítica",
    msg: "Gracias. Gestionaremos el contacto con una agente. Si puedes, mantén tu celular encendido y con carga.",
    datos: "hora_solicitud_llamada, telefono_confirmado",
    opts: [
      { label: "Mensaje mostrado", to: "HD" } ] },
  RC4: { tipo: "Handoff", nombre: "Alternativas de atención segura", fase: "2. Ruta crítica",
    msg: "Entiendo. Si en este momento no puedes recibir una llamada, podemos brindarte atención por este chat o comunicarnos contigo más adelante. ¿Qué opción prefieres?",
    regla: "Respetar la imposibilidad de recibir una llamada inmediata. Priorizar la atención por chat y ofrecer el recontacto telefónico en un momento seguro. No realizar llamadas sin acordar previamente las condiciones de contacto.",
    datos: "preferencia_contacto · Obligatorio",
    opts: [
      { label: "Continuar la conversación por este chat", to: "HD" },
      { label: "Recibir una llamada en otro momento", to: "RC4a" } ] },
  RC4a: { tipo: "Captura de dato", nombre: "Número seguro", fase: "2. Ruta crítica",
    msg: "¿A qué número podemos llamarte de forma segura?",
    datos: "telefono_confirmado · Obligatorio",
    opts: [
      { label: "Escribe el número", to: "RC4b" },
      { label: "Confirma el número informado", to: "RC4b" } ] },
  RC4b: { tipo: "Captura de dato", nombre: "Mejor hora de contacto para devolver la llamada a la víctima", fase: "2. Ruta crítica",
    msg: "¿A qué hora te quedaría mejor recibir nuestra llamada?",
    regla: "Activar únicamente cuando la persona haya seleccionado la opción de recibir una llamada en otro momento y haya proporcionado o confirmado un número telefónico seguro en RC4a. Registrar la hora indicada para el contacto y continuar a RC5. Horario a.m / p.m",
    datos: "hora_contacto_victima · Obligatorio",
    opts: [
      { label: "Indica la hora (hh:mm, a. m. / p. m.)", to: "RC5" },
      { label: "A cualquier hora", to: "RC5" } ] },
  RC5: { tipo: "Cierre", nombre: "Cierre por no poder continuar en este momento", fase: "2. Ruta crítica",
    msg: "Gracias por comunicarte con SALVIA y por compartir esta información. Hemos recibido tu reporte. Tu número de atención es [código]. Nuestro equipo te llamará para brindarte acompañamiento. Recuerda que puedes volver a comunicarte con SALVIA siempre que lo necesites. Recuerda que la línea 155 SALVIA está aquí para ti 🪻.",
    regla: "Presentar el mensaje de cierre una vez registradas las condiciones de contacto acordadas con la persona. No formular preguntas adicionales. Finalizar la conversación con el chatbot, sin perjuicio de la gestión posterior del equipo de atención.",
    datos: "No_continuar_en_este_momento · Obligatorio",
    opts: [
      { label: "Cierre mostrado", to: "FIN" } ] },

  // 5. Atención humana
  HD: { tipo: "Handoff", nombre: "¿Hay agente disponible?", fase: "5. Atención humana",
    msg: "",
    regla: "Con agente, conexión o llamada inmediata; sin agente, HG.",
    datos: "agente_disponible · Obligatorio",
    opts: [
      { label: "Sí: atiende la agente", to: "N11" },
      { label: "No hay agente disponible", to: "HG" } ] },
  HG: { tipo: "Sistema", nombre: "Sin agente: guardar y agendar", fase: "5. Atención humana",
    msg: "Estamos asignando a un(a) agente para tu caso. Por favor espera. Si estás en peligro, llama al 123.",
    regla: "Desplegar este mensaje informativo siempre que el sistema determine en HD que no hay una agente disponible, independientemente de la modalidad de atención seleccionada. No cerrar automáticamente la conversación ni solicitar a la persona que vuelva a comunicarse más tarde.",
    datos: "en_cola, prioridad · Obligatorio",
    opts: [
      { label: "Tras la gestión de recontacto", to: "N11" } ] },

  // 6. Cierre
  N11: { tipo: "Cierre", nombre: "Cierre del trámite", fase: "6. Cierre",
    msg: "Gracias por confiar en SALVIA. Tu número de atención es [código]. Puedes escribirnos o llamar al 155 cuando lo necesites. Si estás en peligro, llama al 123.",
    regla: "Exclusivo de ruta crítica tras atención o recontacto; ordinaria cierra en N0.",
    datos: "codigo_caso · Obligatorio",
    opts: [
      { label: "Cierre mostrado", to: "N11a" } ] },
  N11a: { tipo: "Decisión", nombre: "¿Necesitas algo más?", fase: "6. Cierre",
    msg: "Antes de despedirnos, ¿hay alguna otra situación en la que podamos ayudarte?",
    regla: "Si desea realizar otro reporte, reiniciar el flujo en N1. Si no requiere ayuda urgente, continuar a N2 y posteriormente a N3 para seleccionar el perfil de reporte. No omitir la autorización de datos personales.",
    datos: "id_tramite_relacionado · Obligatorio",
    opts: [
      { label: "Sí, quiero realizar otro reporte", to: "N1" },
      { label: "No, por ahora es todo", to: "FINb" } ] },
  FINb: { tipo: "Cierre", nombre: "Despedida", fase: "6. Cierre",
    msg: "Recuerda que Salvia está aquí para ti 🪻.",
    regla: "El seguimiento lo hacen las agentes según el protocolo; no es parte del chatbot.",
    datos: "fecha_hora_fin · Obligatorio",
    opts: [
      { label: "Fin de la conversación", to: "FIN" } ] },

  // 3. Autorización
  N2: { tipo: "Decisión", nombre: "Autorización de datos personales", fase: "3. Autorización",
    msg: "Antes de continuar, tu información será tratada bajo la ley 1581 de 2012. De acuerdo con esta información, ¿autorizas al Ministerio de Igualdad y Equidad -En Liquidación- a tratar tus datos personales? Conoce más: https: info.salvia-colombia.co/tratamiento-de-datos/",
    regla: "Registrar Sí/No. Si no autoriza, no desplegar formulario.",
    datos: "autorizacion_datos · Obligatorio",
    opts: [
      { label: "Sí, autorizo", to: "N3" },
      { label: "No autorizo", to: "FINa" } ] },
  FINa: { tipo: "Cierre", nombre: "Finalización por no autorización", fase: "3. Autorización",
    msg: "Gracias por comunicarte con SALVIA. Recuerda que puedes llamar a la Línea 155 si necesitas orientación o al 123 si estás en una situación de emergencia. Estamos aquí para ayudarte cuando lo necesites.",
    regla: "No solicitar información adicional ni iniciar acciones de recontacto.",
    datos: "No_autorización_del_tratamiento_de_datos_personales · Obligatorio",
    opts: [
      { label: "Fin de la conversación", to: "FIN" } ] },

  // 4.0 · Reporte ordinario: selección del perfil
  N3: { tipo: "Decisión", nombre: "Tipo de reporte / selección de ruta", fase: "4.0 · Reporte ordinario: selección del perfil",
    msg: "Gracias. Para poder orientarte mejor, ¿cuál de estas opciones describe el motivo por el que nos contactas?",
    regla: "Selección única obligatoria. Guardar el tipo de reporte según la categoría del formulario (víctima, tercero, familiar u hombre con posibilidad de ejercer violencia). N3a es común; al finalizarlo se abre exclusivamente la rama seleccionada. No recorrer los otros perfiles.",
    datos: "tipo_reporte · Obligatorio",
    opts: [
      { label: "1. Soy víctima de violencias contra las mujeres y/o basada en género", to: "N3a", flag: "victima" },
      { label: "2. Quiero reportar violencias contra las mujeres y/o basada en género que afectan a otra persona.", to: "N3a", flag: "tercero" },
      { label: "3. Soy familiar de una víctima de feminicidio", to: "N3a", flag: "familiar" },
      { label: "4. Quiero buscar ayuda porque puedo ejercer violencias contra las mujeres y/o basada en género", to: "N3a", flag: "hombre" } ] },

  // 4.0 · Reporte ordinario: ajustes comunes
  N3a: { tipo: "Decisión", nombre: "Ajustes razonables", fase: "4.0 · Reporte ordinario: ajustes comunes",
    msg: "Queremos que puedas recibir atención en condiciones adecuadas. ¿Necesitas alguno de estos apoyos o ajustes?",
    regla: "Selección única obligatoria. Después de registrar el ajuste, consultar tipo_reporte y desplegar únicamente la secuencia correspondiente. Cada rama termina en N0 → Fin de la conversación; no encadenar perfiles.",
    datos: "ajuste_razonable · Obligatorio",
    rutaTexto: "Víctima → V01 · Tercero → T01 · Familiar → F01 · Hombre → M01",
    redirect: (run) => perfilInicio(run),
    opts: [
      { label: "Guía-intérprete para personas sordociegas.", to: "V01" },
      { label: "Intérprete de idiomas / traducción (otra lengua distinta al español).", to: "V01" },
      { label: "Apoyos para la comunicación (pictogramas, tableros, comunicación aumentativa, etc.).", to: "V01" },
      { label: "Información en formatos accesibles (lectura fácil, macrotipo, audio, braille).", to: "V01" },
      { label: "Adecuaciones de accesibilidad física (rampas, ascensor, barandas, silla adecuada, etc.).", to: "V01" },
      { label: "Dispositivos o ayudas técnicas (silla de ruedas, bastón, audífonos, lector de pantalla, etc.).", to: "V01" },
      { label: "Presencia de una persona de confianza durante la atención y mediación con funcionarios.", to: "V01" },
      { label: "Transporte seguro o acompañamiento para desplazarse a las instituciones.", to: "V01" },
      { label: "No informa.", to: "V01" },
      { label: "No requiere.", to: "V01" } ] },

  // 4.1 · Soy víctima de violencias contra las mujeres y/o basada en género
  V01: { tipo: "Captura de dato", nombre: "Nombres de la víctima", fase: "4.1 · Soy víctima de violencias contra las mujeres y/o basada en género",
    msg: "¿Podrías compartirnos tus nombres?",
    regla: "Ingreso exclusivo desde N3a si se seleccionó este perfil. Una pregunta por mensaje.",
    datos: "nombres_victima · Obligatorio",
    opts: [
      { label: "Responde con texto libre", to: "V02" } ] },
  V02: { tipo: "Captura de dato", nombre: "Apellidos de la víctima", fase: "4.1 · Soy víctima de violencias contra las mujeres y/o basada en género",
    msg: "Gracias. ¿podrías decirnos también tus apellidos?",
    regla: "Una pregunta por mensaje.",
    datos: "apellidos_victima · Obligatorio",
    opts: [
      { label: "Responde con texto libre", to: "V02a" } ] },
  V02a: { tipo: "Documento de identificación", nombre: "Número de documento de identificación", fase: "4.1 · Soy víctima de violencias contra las mujeres y/o basada en género",
    msg: "¿Cuál es tu número de documento de identificación?",
    regla: "Validar formato numérico, sin puntos, espacios ni caracteres especiales.",
    datos: "numero_documento · Obligatorio",
    opts: [
      { label: "Escribe el número de documento", to: "V03" },
      { label: "Confirma el número informado", to: "V03" } ] },
  V03: { tipo: "Captura de dato", nombre: "Número seguro", fase: "4.1 · Soy víctima de violencias contra las mujeres y/o basada en género",
    msg: "¿A qué número podemos llamarte de forma segura?",
    regla: "Una pregunta por mensaje",
    datos: "teléfono_víctima · Obligatorio",
    opts: [
      { label: "Escribe el número", to: "V04" },
      { label: "Confirma el número informado", to: "V04" } ] },
  V04: { tipo: "Captura de dato", nombre: "Mejor hora de contacto para devolver la llamada a la víctima", fase: "4.1 · Soy víctima de violencias contra las mujeres y/o basada en género",
    msg: "¿A qué hora te quedaría mejor recibir nuestra llamada?",
    regla: "Una pregunta por mensaje.",
    datos: "hora_contacto_victima · No obligatoria",
    opts: [
      { label: "Indica la hora (hh:mm, a. m. / p. m.)", to: "V05" },
      { label: "A cualquier hora", to: "V05" },
      { label: "No responde (no es obligatoria)", to: "V05" } ] },
  V05: { tipo: "Captura de dato", nombre: "Descripción de los hechos", fase: "4.1 · Soy víctima de violencias contra las mujeres y/o basada en género",
    msg: "Cuéntanos, con tus propias palabras, qué ha sucedido. Comparte la información que consideres importante.",
    regla: "Una pregunta por mensaje. Registrar obligatoriamente la descripción de los hechos. Una vez diligenciadas las preguntas obligatorias y registrado exitosamente el reporte, continuar a N0 (confirmación del reporte). No formular preguntas adicionales de seguridad ni desplegar otro perfil de reporte.",
    datos: "descripcion_hechos · Obligatorio",
    opts: [
      { label: "Describe los hechos (texto libre)", to: "N0" } ] },

  // 4.2 · Quiero reportar violencias contra las mujeres y/o basada en género que afectan a otra persona.
  T01: { tipo: "Captura de dato", nombre: "El reporte se hace", fase: "4.2 · Quiero reportar violencias contra las mujeres y/o basada en género que afectan a otra persona.",
    msg: "¿Prefieres hacer este reporte de manera anónima o a nombre propio?",
    regla: "Ingreso exclusivo desde N3a si se seleccionó este perfil. Una pregunta por mensaje.",
    datos: "modalidad_reporte · Obligatorio",
    opts: [
      { label: "Anónimo", to: "T05" },
      { label: "A nombre propio", to: "T02" } ] },
  T02: { tipo: "Captura de dato", nombre: "Nombre de quien reporta", fase: "4.2 · Quiero reportar violencias contra las mujeres y/o basada en género que afectan a otra persona.",
    msg: "¿Podrías compartirnos tu nombre?",
    regla: "Una pregunta por mensaje. Solo si el reporte es a nombre propio.",
    datos: "nombre_reportante · Obligatoria si es a nombre propio",
    opts: [
      { label: "Responde con texto libre", to: "T03" } ] },
  T03: { tipo: "Captura de dato", nombre: "Apellido de quien reporta", fase: "4.2 · Quiero reportar violencias contra las mujeres y/o basada en género que afectan a otra persona.",
    msg: "Gracias, ¿podrías decirnos también tus apellidos?",
    regla: "Una pregunta por mensaje. Solo si el reporte es a nombre propio.",
    datos: "apellido_reportante · Obligatoria si es a nombre propio",
    opts: [
      { label: "Responde con texto libre", to: "T04" } ] },
  T04: { tipo: "Documento de identificación", nombre: "Número de documento de identificación", fase: "4.2 · Quiero reportar violencias contra las mujeres y/o basada en género que afectan a otra persona.",
    msg: "¿Cuál es tu número de documento de identificación?",
    regla: "Validar formato numérico, sin puntos, espacios ni caracteres especiales.",
    datos: "numero_documento · Obligatorio",
    opts: [
      { label: "Escribe el número de documento", to: "T05" },
      { label: "Confirma el número informado", to: "T05" } ] },
  T05: { tipo: "Captura de dato", nombre: "¿La víctima tiene conocimiento de este reporte?", fase: "4.2 · Quiero reportar violencias contra las mujeres y/o basada en género que afectan a otra persona.",
    msg: "¿La víctima tiene conocimiento de este reporte?",
    regla: "Una pregunta por mensaje. Registrar obligatoriamente la respuesta afirmativa o negativa sobre el conocimiento que tiene la víctima del reporte. Independientemente de la respuesta, continuar a T06.",
    datos: "victima_sabe_reporte · Obligatorio",
    opts: [
      { label: "Sí", to: "T06" },
      { label: "No", to: "T06" } ] },
  T06: { tipo: "Captura de dato", nombre: "Nombres de la víctima", fase: "4.2 · Quiero reportar violencias contra las mujeres y/o basada en género que afectan a otra persona.",
    msg: "¿Podrías compartirnos el nombre de la persona víctima?",
    regla: "Una pregunta por mensaje.",
    datos: "nombres_victima · Obligatorio",
    opts: [
      { label: "Responde con texto libre", to: "T07" } ] },
  T07: { tipo: "Captura de dato", nombre: "Apellidos de la víctima", fase: "4.2 · Quiero reportar violencias contra las mujeres y/o basada en género que afectan a otra persona.",
    msg: "¿Cuáles son los apellidos de la persona víctima?",
    regla: "Una pregunta por mensaje.",
    datos: "apellidos_victima · Obligatorio",
    opts: [
      { label: "Responde con texto libre", to: "T08" } ] },
  T08: { tipo: "Captura de dato", nombre: "Teléfono de contacto en Colombia de la víctima", fase: "4.2 · Quiero reportar violencias contra las mujeres y/o basada en género que afectan a otra persona.",
    msg: "¿Cuál es el número de teléfono de la persona víctima?",
    regla: "Una pregunta por mensaje.",
    datos: "telefono_victima · Obligatorio",
    opts: [
      { label: "Escribe el número", to: "T08a" },
      { label: "Confirma el número informado", to: "T08a" } ] },
  T08a: { tipo: "Captura de dato", nombre: "Mejor hora de contacto para devolverle la llamada", fase: "4.2 · Quiero reportar violencias contra las mujeres y/o basada en género que afectan a otra persona.",
    msg: "¿En qué horario sería más seguro comunicarnos por teléfono con la víctima?",
    regla: "Una pregunta por mensaje. Permitir omitir sin bloquear. Solicitar si hay disposición para llamada; si no, omitir.",
    datos: "hora_contacto_víctima · No obligatoria",
    opts: [
      { label: "Indica la hora (hh:mm, a. m. / p. m.)", to: "T09" },
      { label: "A cualquier hora", to: "T09" },
      { label: "Omite el horario (no bloquea)", to: "T09" } ] },
  T09: { tipo: "Captura de dato", nombre: "Descripción de los hechos", fase: "4.2 · Quiero reportar violencias contra las mujeres y/o basada en género que afectan a otra persona.",
    msg: "Cuéntanos, con tus propias palabras, qué ha sucedido. Comparte la información que consideres importante.",
    regla: "Una pregunta por mensaje. Al completar esta rama, pasar a N0 (confirmación del reporte); no abrir otro perfil.",
    datos: "descripcion_hechos · Obligatorio",
    opts: [
      { label: "Describe los hechos (texto libre)", to: "N0" } ] },

  // 4.3 · Soy familiar de una víctima de feminicidio
  F01: { tipo: "Captura de dato", nombre: "Nombre de quien reporta", fase: "4.3 · Soy familiar de una víctima de feminicidio",
    msg: "Estamos aquí para acompañarte. Para empezar, ¿podrías compartirnos tu nombre?",
    regla: "Ingreso exclusivo desde N3a si se seleccionó el perfil familiar. Una pregunta por mensaje.",
    datos: "nombre_reportante · Obligatorio",
    opts: [
      { label: "Responde con texto libre", to: "F02" } ] },
  F02: { tipo: "Captura de dato", nombre: "Apellido de quien reporta", fase: "4.3 · Soy familiar de una víctima de feminicidio",
    msg: "Gracias, ¿podrías decirnos también tus apellidos?",
    regla: "Una pregunta por mensaje.",
    datos: "apellido_reportante · Obligatorio",
    opts: [
      { label: "Responde con texto libre", to: "F02a" } ] },
  F02a: { tipo: "Documento de identificación", nombre: "Número de documento de identificación", fase: "4.3 · Soy familiar de una víctima de feminicidio",
    msg: "¿Cuál es tu número de documento de identificación?",
    regla: "Validar formato numérico, sin puntos, espacios ni caracteres especiales.",
    datos: "numero_documento · Obligatorio",
    opts: [
      { label: "Escribe el número de documento", to: "F03" },
      { label: "Confirma el número informado", to: "F03" } ] },
  F03: { tipo: "Captura de dato", nombre: "Parentesco o vínculo con la persona", fase: "4.3 · Soy familiar de una víctima de feminicidio",
    msg: "¿Qué parentesco o vínculo tenías con tu ser querido?",
    regla: "Una pregunta por mensaje.",
    datos: "vinculo · Obligatorio",
    opts: [
      { label: "Familia", to: "F04" },
      { label: "Familia social", to: "F04" },
      { label: "Otra", to: "F04" } ] },
  F04: { tipo: "Captura de dato", nombre: "Teléfono de contacto en Colombia de quien reporta", fase: "4.3 · Soy familiar de una víctima de feminicidio",
    msg: "¿A qué número de teléfono podemos contactarte para brindarte acompañamiento?",
    regla: "Una pregunta por mensaje.",
    datos: "telefono_reportante · Obligatorio",
    opts: [
      { label: "Escribe el número", to: "F05" },
      { label: "Confirma el número informado", to: "F05" } ] },
  F05: { tipo: "Captura de dato", nombre: "Mejor hora de contacto para devolverle la llamada", fase: "4.3 · Soy familiar de una víctima de feminicidio",
    msg: "¿A qué hora te quedaría mejor recibir nuestra llamada?",
    regla: "Una pregunta por mensaje. Permitir omitir sin bloquear. Solicitar si hay disposición para llamada; si no, omitir.",
    datos: "hora_contacto_reportante · No obligatoria",
    opts: [
      { label: "Indica la hora (hh:mm, a. m. / p. m.)", to: "F06" },
      { label: "A cualquier hora", to: "F06" },
      { label: "Omite el horario (no bloquea)", to: "F06" } ] },
  F06: { tipo: "Captura de dato", nombre: "Nombres de la víctima", fase: "4.3 · Soy familiar de una víctima de feminicidio",
    msg: "¿Podrías compartirnos los nombres de tu ser querido?",
    regla: "Una pregunta por mensaje.",
    datos: "nombres_victima · No obligatoria",
    opts: [
      { label: "Responde con texto libre", to: "F07" },
      { label: "Omite (no es obligatoria)", to: "F07" } ] },
  F07: { tipo: "Captura de dato", nombre: "Apellidos de la víctima", fase: "4.3 · Soy familiar de una víctima de feminicidio",
    msg: "¿Y sus apellidos?",
    regla: "Una pregunta por mensaje.",
    datos: "apellidos_victima · No obligatoria",
    opts: [
      { label: "Responde con texto libre", to: "N0" },
      { label: "Omite (no es obligatoria)", to: "N0" } ] },

  // 4.4 · Quiero buscar ayuda porque puedo ejercer violencias contra las mujeres y/o basada en género
  M01: { tipo: "Captura de dato", nombre: "Nombre de quien reporta", fase: "4.4 · Quiero buscar ayuda porque puedo ejercer violencias contra las mujeres y/o basada en género",
    msg: "¿Podrías compartirnos tu nombre?",
    regla: "Ingreso exclusivo desde N3a si se seleccionó este perfil. Una pregunta por mensaje.",
    datos: "nombre_reportante · Obligatorio",
    opts: [
      { label: "Responde con texto libre", to: "M02" } ] },
  M02: { tipo: "Captura de dato", nombre: "Apellido de quien reporta", fase: "4.4 · Quiero buscar ayuda porque puedo ejercer violencias contra las mujeres y/o basada en género",
    msg: "Gracias. ¿Podrías decirnos también tus apellidos?",
    regla: "Una pregunta por mensaje.",
    datos: "apellido_reportante · Obligatorio",
    opts: [
      { label: "Responde con texto libre", to: "M02a" } ] },
  M02a: { tipo: "Documento de identificación", nombre: "Número de documento de identificación", fase: "4.4 · Quiero buscar ayuda porque puedo ejercer violencias contra las mujeres y/o basada en género",
    msg: "¿Cuál es tu número de documento de identificación?",
    regla: "Validar formato numérico, sin puntos, espacios ni caracteres especiales.",
    datos: "numero_documento · Obligatorio",
    opts: [
      { label: "Escribe el número de documento", to: "M03" },
      { label: "Confirma el número informado", to: "M03" } ] },
  M03: { tipo: "Captura de dato", nombre: "Teléfono de contacto en Colombia de quien reporta", fase: "4.4 · Quiero buscar ayuda porque puedo ejercer violencias contra las mujeres y/o basada en género",
    msg: "¿A qué número de teléfono podemos contactarte?",
    regla: "Una pregunta por mensaje.",
    datos: "telefono_reportante · Obligatorio",
    opts: [
      { label: "Escribe el número", to: "M04" },
      { label: "Confirma el número informado", to: "M04" } ] },
  M04: { tipo: "Captura de dato", nombre: "Mejor hora de contacto para devolverle la llamada", fase: "4.4 · Quiero buscar ayuda porque puedo ejercer violencias contra las mujeres y/o basada en género",
    msg: "¿A qué hora te quedaría mejor recibir nuestra llamada?",
    datos: "hora_contacto_reportante · No obligatoria",
    opts: [
      { label: "Indica la hora (hh:mm, a. m. / p. m.)", to: "M05" },
      { label: "A cualquier hora", to: "M05" },
      { label: "No responde (no es obligatoria)", to: "M05" } ] },
  M05: { tipo: "Captura de dato", nombre: "Descripción de los hechos", fase: "4.4 · Quiero buscar ayuda porque puedo ejercer violencias contra las mujeres y/o basada en género",
    msg: "Gracias por buscar ayuda. Cuéntanos qué está sucediendo y qué te ha motivado a contactarnos.",
    regla: "Una pregunta por mensaje. Al completar esta rama, pasar a N0 (confirmación del reporte); no abrir otro perfil.",
    datos: "descripcion_hechos · Obligatorio",
    opts: [
      { label: "Describe lo que sucede (texto libre)", to: "N0" } ] },

  // 6. Cierre
  N0: { tipo: "Cierre", nombre: "Confirmación del reporte", fase: "6. Cierre",
    msg: "Gracias por comunicarte con SALVIA y por compartir esta información. Hemos recibido tu reporte. Tu número de atención es [código]. Nuestro equipo te llamará para brindarte acompañamiento. Recuerda que puedes volver a comunicarte con SALVIA siempre que lo necesites. Recuerda que la línea 155 SALVIA está aquí para ti 🪻.",
    regla: "Confirmar recepción tras diligenciamiento. Respetar disposición de llamada; sin nueva pregunta de seguridad en la ruta ordinaria.",
    datos: "reporte_recibido",
    opts: [
      { label: "Confirmación mostrada", to: "FIN" } ] },

  // Reglas globales
  X1: { tipo: "Decisión", nombre: "Moderación de la conversación", fase: "Reglas globales",
    msg: "Estoy aquí para brindarte acompañamiento. ¿Te gustaría recibir ayuda de SALVIA?",
    regla: "Aplicar ante mensajes reiterados de burla, acoso o contenido ajeno al propósito de SALVIA. Si se identifican señales de riesgo, activar directamente E0. Si ya existe una respuesta en N1, no repetir la pregunta de seguridad, salvo que se identifiquen nuevos indicios de riesgo.",
    datos: "resultado_moderacion · Obligatorio",
    opts: [
      { label: "Sí, necesito ayuda. (retoma el flujo)", to: "N1" },
      { label: "No, gracias.", to: "FINb" },
      { label: "Se identifican señales de riesgo", to: "E0" } ] },
};

/* Primer nodo de la rama según el perfil elegido en N3 */
const PERFILES = {
  victima: { label: "Víctima", inicio: "V01" },
  tercero: { label: "Tercero", inicio: "T01" },
  familiar: { label: "Familiar de víctima de feminicidio", inicio: "F01" },
  hombre: { label: "Hombre que puede ejercer violencias", inicio: "M01" },
};
function perfilInicio(run) {
  const p = Object.keys(PERFILES).find(k => run && run.flags && run.flags[k]);
  return p ? PERFILES[p].inicio : null;
}

/* Reglas globales del árbol v03 */
const GLOBAL_RULES = [
  { id: "SALIR", label: "SALIR", desc: "La persona escribe SALIR: se cierra la conversación de inmediato (aviso de Na).", to: "FIN" },
  { id: "BURLA", label: "Burla o acoso (X1)", desc: "Mensajes reiterados de burla, acoso o ajenos al propósito de SALVIA → X1", to: "X1" },
  { id: "RIESGO", label: "Señales de riesgo", desc: "Se identifican señales de riesgo → E0 (regla de X1)", to: "E0" },
];

/* El árbol v03 ya no tiene pretamizaje; se deja para leer pruebas antiguas */
function prioridadP1() { return 3; }

const NODE_ORDER = Object.keys(NODES);
