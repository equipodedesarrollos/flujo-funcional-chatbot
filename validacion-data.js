/* Datos de la pestaña «Validación del bot» (versión final del árbol, actualizado el 17-dic-2026).
   Las pruebas en el bot real se calculan en vivo; aquí están la revisión del árbol,
   los recorridos automáticos, los defectos y las recomendaciones. */
const VAL = {
 "fecha": "17-dic-2026",
 "recomendacion": "Implementar en el bot la versión final del árbol y repetir las pruebas por canal con el plan de 58 casos. Antes de salir a producción hay que resolver los defectos del chat web (DEF-003, DEF-004 y DEF-006: la versión final prohíbe el formulario previo) y los 4 hallazgos altos de la revisión de la versión final, en especial el documento obligatorio en la ruta crítica (HZ3-01) y las reglas globales que la versión final ya no define (HZ3-06).",
 "defectos": [
  {
   "id": "DEF-001",
   "caso": "A-01, A-02",
   "nodo": "E1",
   "sev": "Alta",
   "desc": "Tras responder «4» (Está encerrada), el bot pregunta si alguna situación incluye una persona desaparecida, en lugar de pasar a la ubicación (E2). El árbol y la primera versión solo llevan a AR1 si se marcó la opción 12.",
   "evid": "Prueba A-01 (25-nov) y ruta de emergencia en WhatsApp (26-nov): se repite.",
   "estado": "No aplica",
   "arbol": "v0.6",
   "nodo3": "",
   "nota": "En la versión final, E1 es georreferenciación; ya no existe la lista de 12 criterios."
  },
  {
   "id": "DEF-002",
   "caso": "A-01",
   "nodo": "N1, E1",
   "sev": "Baja",
   "desc": "Faltan tildes: «¿esta en peligro ahora?» (N1), «¿qué esta pasando?», «numeros» y «donde quedarse» (E1) y «¿Donde se encuentra?» (E2). Confirmado otra vez en WhatsApp el 26-nov.",
   "evid": "Pasos 2 y 3 de la prueba A-01",
   "estado": "Para re-probar",
   "arbol": "v0.6",
   "nodo3": "N1",
   "nota": "Revisar tildes en los textos nuevos de la versión final."
  },
  {
   "id": "DEF-003",
   "caso": "A-01, K-01, A-02",
   "nodo": "N0 → N1",
   "sev": "Crítica",
   "desc": "En el chat web el bot no responde el primer mensaje de la persona (5 de 5 conversaciones, incluido «Estoy en peligro»; la última, el 26-nov a las 2:07 p. m.). Se queda «escribiendo» más de un minuto; una vez mostró el error del servidor «'NoneType' object has no attribute 'search'». Bloquea todo el flujo: no se llega a N1 ni a E1, y no se muestra el 123.",
   "evid": "Chat web de pruebas, conversaciones 1 a 5 del 26-nov",
   "estado": "Abierto",
   "arbol": "v0.6",
   "nodo3": "Na",
   "nota": "Sigue igual el 26-nov a las 2:07 p. m."
  },
  {
   "id": "DEF-004",
   "caso": "K-01",
   "nodo": "SALIR",
   "sev": "Crítica",
   "desc": "Al escribir SALIR el bot envía una encuesta de satisfacción (1 a 5) en lugar de cerrar con un mensaje neutro. Deja a la vista el uso del servicio, justo cuando la persona necesita ocultarlo.",
   "evid": "Chat web, conversación 2 del 26-nov",
   "estado": "Abierto",
   "arbol": "v0.6",
   "nodo3": "",
   "nota": "La versión final tampoco contempla encuestas al escribir SALIR."
  },
  {
   "id": "DEF-005",
   "caso": "A-01",
   "nodo": "N0",
   "sev": "Media",
   "desc": "La bienvenida del chat web no es el texto del árbol: no menciona la Línea 155, agrega un emoji y termina con una pregunta abierta («¿En qué le podemos orientar hoy?») en lugar de pasar a la pregunta de seguridad N1 con sus botones.",
   "evid": "Chat web, conversaciones 1 a 3 y 5 (sigue igual a las 2:07 p. m.)",
   "estado": "Abierto",
   "arbol": "v0.6",
   "nodo3": "Na",
   "nota": "Comparar ahora contra el texto de Na de la versión final."
  },
  {
   "id": "DEF-006",
   "caso": "A-01",
   "nodo": "Registro previo",
   "sev": "Alta",
   "desc": "Antes de conversar, el chat web exige nombre, apellido y correo, y aceptar «Acepto ser atendido por un Bot IA». Contradice el flujo: los datos se piden después de la seguridad (N1) y de la autorización (N2), y la ruta «No autorizo» debe ser anónima. Una persona en peligro no debería llenar un formulario para pedir ayuda.",
   "evid": "Chat web, formulario de registro",
   "estado": "Abierto",
   "arbol": "v0.6",
   "nodo3": "Na",
   "nota": "La versión final lo prohíbe expresamente: «Sin formulario, datos de identificación ni casillas previas»."
  },
  {
   "id": "DEF-007",
   "caso": "A-01",
   "nodo": "Interfaz",
   "sev": "Baja",
   "desc": "Textos de la interfaz en inglés: «Type a message», «Agente is typing...», «Today».",
   "evid": "Chat web",
   "estado": "Abierto",
   "arbol": "v0.6",
   "nodo3": "Na",
   "nota": ""
  },
  {
   "id": "DEF-008",
   "caso": "A-02",
   "nodo": "H1",
   "sev": "Crítica",
   "desc": "En WhatsApp, al pasar una emergencia a la agente (H1), el bot responde «Por el momento no hay agentes disponibles para atenderte. Por favor intenta más tarde o contáctanos por otro canal», con Repetir y Finalizar. No dice «No cierre este chat», no repite el 123, no deja el caso en cola y tutea. Con Finalizar cierra sin número de caso. Es el vacío que la primera versión cubre con HD y HG.",
   "evid": "WhatsApp, ruta de emergencia del 26-nov",
   "estado": "Para re-probar",
   "arbol": "v0.6",
   "nodo3": "HD HG",
   "nota": "La versión final define el mensaje de HG y prohíbe pedir que vuelva más tarde."
  },
  {
   "id": "DEF-009",
   "caso": "E-01",
   "nodo": "N5, P1",
   "sev": "Alta",
   "desc": "Si en N5 no se marca «Sexual», el bot igual pregunta si alguna situación fue violencia sexual, y A7 vuelve a preguntarlo. La misma pregunta sensible se hace dos veces sin necesidad (revictimización).",
   "evid": "WhatsApp, flujo de persona afectada del 26-nov",
   "estado": "No aplica",
   "arbol": "v0.6",
   "nodo3": "",
   "nota": "La versión final ya no tiene las preguntas de tipo de violencia (N5)."
  },
  {
   "id": "DEF-010",
   "caso": "D-02",
   "nodo": "R0a",
   "sev": "Alta",
   "desc": "R0a responde con el texto de referencia del árbol («Información de derechos (Ley 1257 de 2008) y rutas del municipio según el tema») en lugar de la información real del municipio y el tema pedidos.",
   "evid": "WhatsApp, ruta de solo información del 26-nov",
   "estado": "No aplica",
   "arbol": "v0.6",
   "nodo3": "",
   "nota": "R0a no existe en la versión final."
  },
  {
   "id": "DEF-011",
   "caso": "A-04, E-01",
   "nodo": "N1a, E2, N4, N11",
   "sev": "Media",
   "desc": "El bot sigue el árbol v0.3: no tiene N1b–N1d (modo silencioso), ni el botón de ubicación de 1 clic (E2, N4), ni HD/HG, ni N11a («¿Necesita algo más?»). El número de caso sale «por asignar (pendiente integración Mi SALVIA)».",
   "evid": "WhatsApp, pruebas del 25 y 26-nov",
   "estado": "No aplica",
   "arbol": "v0.6",
   "nodo3": "",
   "nota": "Reemplazado: ahora el bot debe implementar la versión final."
  },
  {
   "id": "DEF-012",
   "caso": "A-04",
   "nodo": "SALIR",
   "sev": "Alta",
   "desc": "SALIR no se comporta igual siempre: a mitad del flujo cierra con mensaje neutro, pero escrito justo después del cierre (N11) mostró otra vez la bienvenida y luego un mensaje de despedida.",
   "evid": "WhatsApp, prueba de la tester del 25-nov (9:24 p. m.)",
   "estado": "Para re-probar",
   "arbol": "v0.6",
   "nodo3": "",
   "nota": ""
  }
 ],
 "comparacion": [
  [
   "Bienvenida",
   "N0, trato de «usted» y mención a la Línea 155",
   "Na: «bienvenida(o)», 24/7, trato de «tú», sin formulario ni casillas previas",
   "Re-probar la bienvenida (DEF-005) y el formulario del chat web (DEF-006)."
  ],
  [
   "Pregunta de seguridad",
   "N1 con «En peligro / No es seguro / Lugar seguro» y modo silencioso (N1a a N1d)",
   "N1: ¿necesitan ayuda urgente para proteger su vida? Sí y «No lo sé» → E0; No → N2",
   "Casos IN-02 a IN-04. El modo silencioso sale del flujo."
  ],
  [
   "Ruta crítica",
   "E1 (12 criterios), E2 (ubicación), H1 (agente prioridad 1)",
   "E0 (datos en riesgo), E0a (documento), E1 (ubicación), RC1 (¿llamada?) con RC1t/RC2 o RC4/RC4a/RC4b/RC5",
   "Módulo RC con 12 casos. DEF-001 deja de aplicar."
  ],
  [
   "Sin agente disponible",
   "HD y HG (caso en cola, 123 y aviso a la Gestora)",
   "HD y HG con mensaje fijo: «Estamos asignando a un(a) agente… llama al 123», sin cerrar la conversación",
   "AH-02 verifica DEF-008."
  ],
  [
   "Autorización de datos",
   "N2 y ruta de orientación R0/R0a",
   "N2 con Ley 1581 y enlace; si no autoriza, FINa sin recontacto",
   "Módulo AU. DEF-010 deja de aplicar."
  ],
  [
   "Quién reporta",
   "N3 con tercero (T1), menor de edad (M1), familiar (F1), hombres (HM1) e institucional (I1)",
   "N3 con 4 perfiles y N3a de ajustes razonables; cada perfil abre su rama (V, T, F o M)",
   "Módulos PE, VI, TE, FA y HO."
  ],
  [
   "Caracterización y pretamizaje",
   "N4 a N8a, pretamizaje P1 (A1–A7) y prioridades 1 a 3",
   "No existen: cada rama pide datos de contacto y la descripción de los hechos",
   "DEF-009 deja de aplicar. Ver HZ3-07."
  ],
  [
   "Enfoque diferencial y rutas",
   "N9, N9a, N10 y R2",
   "No existen",
   "Ver HZ3-07."
  ],
  [
   "Cierre",
   "N11, N11a y seguimiento S1",
   "Ordinario: N0 (confirmación con código). Crítico: N11, N11a y FINb. El seguimiento queda fuera del chatbot",
   "Módulos CO y CI."
  ],
  [
   "Desaparición (Alerta Rosa)",
   "AR1 a AR3 con llamada tripartita",
   "No existe",
   "Ver HZ3-07."
  ],
  [
   "Reglas globales",
   "SALIR, palabras de riesgo, desaparición, hablar con alguien y burla",
   "SALIR (aviso en Na) y X1 de moderación, que activa E0 ante señales de riesgo",
   "Módulo RG. Ver HZ3-05, HZ3-06 y HZ3-09."
  ]
 ],
 "justificacion": [
  [
   "Un flujo más corto para quien reporta",
   "La versión final reemplaza la caracterización y el pretamizaje por ramas de 6 a 10 preguntas según el perfil, una pregunta por mensaje. Hay menos puntos donde la persona puede abandonar."
  ],
  [
   "La seguridad se pregunta una sola vez",
   "N1 decide al inicio entre ruta crítica y reporte ordinario, y la regla prohíbe volver a preguntarlo durante el reporte. «No lo sé» se trata como urgencia."
  ],
  [
   "La llamada se acuerda con la persona",
   "RC1 y RC4 evitan llamar a quien no puede contestar: se ofrece seguir por chat o agendar la llamada con número y hora seguros."
  ],
  [
   "Nadie queda sin respuesta",
   "HG fija el mensaje cuando no hay agente y prohíbe cerrar la conversación o pedir que vuelva más tarde, que fue el defecto crítico DEF-008."
  ],
  [
   "Lo que queda pendiente",
   "La versión final no define reglas para palabras de riesgo durante el reporte ordinario, ni la ruta de desaparición, menores de edad o casos institucionales (HZ3-06 y HZ3-07). Conviene decidirlo antes de implementar."
  ]
 ],
 "recomendaciones": [
  "Implementar la versión final del árbol en el bot (WhatsApp y chat web) y avisar la versión para re-probar.",
  "Corregir el chat web: que responda (DEF-003), que inicie sin formulario (DEF-006, regla de Na) y que SALIR no envíe encuestas (DEF-004).",
  "Decidir con los equipos psicosocial y jurídico los 4 hallazgos altos de la versión final, empezando por el documento obligatorio en la ruta crítica (HZ3-01) y las reglas globales (HZ3-06).",
  "Ejecutar los 28 casos críticos del plan en ambos canales y registrar cada uno con su usuario en la plataforma.",
  "Consolidar la trazabilidad: cada tester exporta su respaldo y Coordinación lo importa en un solo equipo antes del informe."
 ],
 "hallazgos": [
  {
   "id": "HZ3-01",
   "nodo": "E0a",
   "sev": "Alta",
   "hallazgo": "En la ruta crítica el documento de identificación es obligatorio y se pide antes de la ubicación (E1). Una persona en riesgo puede no tenerlo a mano o no querer darlo, y eso demora la ayuda.",
   "reco": "Hacer E0a no bloqueante (como E1 y RC1t) o pedirlo después de RC1.",
   "estado": "Abierto",
   "nota": ""
  },
  {
   "id": "HZ3-02",
   "nodo": "N1, RC1, RC4, N2, N11a",
   "sev": "Media",
   "hallazgo": "Varias opciones superan los 20 caracteres de un botón de WhatsApp (p. ej. «No, en este momento no se necesita ayuda urgente.», 50 caracteres).",
   "reco": "Definir un texto corto de botón para cada opción, o usar listas.",
   "estado": "Abierto",
   "nota": ""
  },
  {
   "id": "HZ3-03",
   "nodo": "N3, N3a",
   "sev": "Media",
   "hallazgo": "N3 (4 opciones largas) y N3a (10 opciones) no caben como botones; en lista de WhatsApp el título de cada fila admite 24 caracteres.",
   "reco": "Título corto más descripción en la lista, o numerar las opciones.",
   "estado": "Abierto",
   "nota": ""
  },
  {
   "id": "HZ3-04",
   "nodo": "N3a",
   "sev": "Media",
   "hallazgo": "N3a es de selección única, pero una persona puede necesitar varios ajustes a la vez (p. ej. intérprete y transporte).",
   "reco": "Permitir selección múltiple, salvo «No informa» y «No requiere».",
   "estado": "Abierto",
   "nota": ""
  },
  {
   "id": "HZ3-05",
   "nodo": "X1",
   "sev": "Alta",
   "hallazgo": "«Sí → Retomar el flujo correspondiente» no indica a qué nodo volver.",
   "reco": "Definir que vuelve al último nodo sin responder; si N1 no se respondió, a N1.",
   "estado": "Abierto",
   "nota": ""
  },
  {
   "id": "HZ3-06",
   "nodo": "Reglas globales",
   "sev": "Alta",
   "hallazgo": "La versión final solo define SALIR y la moderación X1. Ya no hay regla para palabras de riesgo («me va a matar», «está aquí») durante el reporte ordinario, ni para pedir hablar con una persona.",
   "reco": "Agregar una regla global que lleve a E0 ante señales de riesgo en cualquier nodo y otra que ofrezca hablar con una agente (HD).",
   "estado": "Abierto",
   "nota": ""
  },
  {
   "id": "HZ3-07",
   "nodo": "Alcance del flujo",
   "sev": "Alta",
   "hallazgo": "Salieron del árbol la ruta de desaparición (Alerta Rosa), menores de edad, casos institucionales, el pretamizaje con prioridades y el enfoque diferencial.",
   "reco": "Confirmar que fue intencional y dónde se atienden esos casos (agente, otra línea o fase posterior).",
   "estado": "Abierto",
   "nota": ""
  },
  {
   "id": "HZ3-08",
   "nodo": "T01 Anónimo → N0",
   "sev": "Media",
   "hallazgo": "En el reporte anónimo no se pide un teléfono de quien reporta, pero N0 dice «Nuestro equipo te llamará».",
   "reco": "Ajustar N0 para el reporte anónimo (p. ej. «Nuestro equipo contactará a la víctima»).",
   "estado": "Abierto",
   "nota": ""
  },
  {
   "id": "HZ3-09",
   "nodo": "Regla SALIR",
   "sev": "Media",
   "hallazgo": "La versión final no define qué mensaje muestra SALIR ni qué pasa si la palabra aparece dentro de una frase («no me deja salir de la casa»). Viene del hallazgo HZ-01.",
   "reco": "Activar SALIR solo cuando es el mensaje completo y cerrar con un mensaje neutro, sin encuestas.",
   "estado": "Abierto",
   "nota": ""
  },
  {
   "id": "HZ3-10",
   "nodo": "RC5",
   "sev": "Media",
   "hallazgo": "RC5 dice «Hemos recibido tu reporte», pero en esa ruta solo se registró el contacto, no los hechos.",
   "reco": "Usar un texto propio para RC5, p. ej. «Registramos tu solicitud de llamada».",
   "estado": "Abierto",
   "nota": ""
  },
  {
   "id": "HZ3-11",
   "nodo": "HG",
   "sev": "Media",
   "hallazgo": "No se define el tiempo máximo de espera ni qué hace el bot si la persona escribe mientras espera la agente.",
   "reco": "Definir el tiempo de espera, los mensajes intermedios y el paso a recontacto (RC4a/RC4b).",
   "estado": "Abierto",
   "nota": ""
  },
  {
   "id": "HZ3-12",
   "nodo": "Todos",
   "sev": "Baja",
   "hallazgo": "El trato cambia de «usted» (primera versión) a «tú» (versión final).",
   "reco": "Verificar que el bot use «tú» en todos los mensajes, también en los de error.",
   "estado": "Abierto",
   "nota": ""
  },
  {
   "id": "HZ3-13",
   "nodo": "Cambios en conexiones",
   "sev": "Baja",
   "hallazgo": "La hoja corrige IDs y destinos (T9 → T09, «NO» → N0, T10 inexistente, destinos de N0 y FINb).",
   "reco": "Verificar que el bot use los IDs corregidos.",
   "estado": "Resuelto",
   "nota": "Reflejado en la plataforma."
  },
  {
   "id": "HZ3-14",
   "nodo": "E0a, V02a, T04, F02a, M02a",
   "sev": "Media",
   "hallazgo": "Se pide solo el número de documento y se valida como numérico; no se pregunta el tipo, y el pasaporte o el PPT pueden tener letras.",
   "reco": "Preguntar el tipo de documento y validar según el tipo.",
   "estado": "Abierto",
   "nota": ""
  }
 ],
 "validaciones": [
  [
   "25-nov-2026",
   "Revisión estática del árbol v0.3",
   "38 nodos con todos sus destinos válidos; se registraron 26 hallazgos (1 crítico, 12 altos, 12 medios y 1 bajo).",
   "Completada"
  ],
  [
   "25-nov-2026",
   "Mensajes de la app frente al Excel del árbol v0.3",
   "38 de 38 mensajes y 7 de 7 preguntas A1–A7 idénticos al Excel.",
   "Cumple"
  ],
  [
   "25-nov-2026",
   "Prueba de la tester en WhatsApp: modo silencioso, agenda, cierre y SALIR",
   "Modo silencioso → Agendar contacto → H3 → cierre funciona; N1a sigue el v0.3; el número de caso sale por asignar; SALIR tras el cierre reinició la bienvenida.",
   "Falla"
  ],
  [
   "25-nov-2026",
   "Prueba en el bot real por WhatsApp (caso A-01)",
   "N0 y N1 cumplen; en E1 el bot agrega una pregunta que no está en el flujo (DEF-001).",
   "En curso"
  ],
  [
   "26-nov-2026",
   "Árbol «Arbol_Decision_Chatbot_SALVIA (2).xlsx» frente a v0.3",
   "Idéntico en las 7 hojas: no trae cambios.",
   "Sin cambios"
  ],
  [
   "26-nov-2026",
   "Diagrama de flujo de la primera versión",
   "84 elementos y 79 conexiones; 7 nodos nuevos; no incluye X1 ni las reglas globales.",
   "Analizado"
  ],
  [
   "26-nov-2026",
   "Proceso de la primera versión cargado en la app",
   "45 nodos, 0 destinos rotos y 0 nodos inalcanzables desde N0.",
   "Cumple"
  ],
  [
   "26-nov-2026",
   "Recorridos de verificación del proceso de la primera versión",
   "27 de 27 rutas llegan al destino esperado y entre todas pasan por los 45 nodos.",
   "Cumple"
  ],
  [
   "26-nov-2026",
   "Prueba en el chatbot virtual (chat web de pruebas, testpublic.agentiabpm.com)",
   "4 conversaciones: el bot saluda pero no responde ningún mensaje (ni «Estoy en peligro»); una vez mostró un error del servidor. SALIR envía una encuesta. Defectos DEF-003 a DEF-007.",
   "Falla"
  ],
  [
   "26-nov-2026",
   "Nueva prueba del chat web (2:07 p. m.)",
   "Conversación 5: registro correcto y saludo, pero el bot no responde «Hola buenas tardes» ni «Necesito orientación» en más de 90 s. DEF-003 sigue abierto; la bienvenida sigue sin el texto del árbol (DEF-005).",
   "Falla"
  ],
  [
   "26-nov-2026",
   "Prueba del flujo completo en WhatsApp (3 rutas)",
   "Emergencia: E1 repite DEF-001 y H1 termina en «no hay agentes» (DEF-008). Persona afectada: 16 pasos de N0 a N11, 14 cumplen; prioridad 2 correcta. Solo información: R0a sin información real (DEF-010). SALIR a mitad del flujo cierra bien. 22 de 45 nodos probados.",
   "Falla"
  ],
  [
   "17-dic-2026",
   "Carga de la versión final del árbol en la plataforma",
   "53 nodos del catálogo y del diagrama final (PDF). Se corrigió en la carga la separación de opciones de N3 y N3a. Las 10 pruebas anteriores quedan como historial de la primera versión del árbol.",
   "Completada"
  ],
  [
   "17-dic-2026",
   "Revisión estática de la versión final del árbol",
   "Todos los destinos existen y las 11 correcciones de la hoja «Cambios en conexiones» se reflejan. Se registraron 14 hallazgos (4 altos, 8 medios y 2 bajos).",
   "Analizado"
  ],
  [
   "17-dic-2026",
   "Recorridos automáticos de la versión final del árbol",
   "17 de 17 rutas llegan al destino esperado y entre todas pasan por los 53 nodos.",
   "Cumple"
  ],
  [
   "17-dic-2026",
   "Plan de casos para la versión final del árbol",
   "58 casos en 14 módulos (28 críticos), con la ruta esperada de cada uno sobre el diagrama.",
   "Completada"
  ]
 ],
 "recorridos": [
  {
   "id": "R3-01",
   "nombre": "Ayuda urgente: llamada inmediata con agente disponible",
   "esperado": "Na > N1 > E0 > E0a > E1 > RC1 > RC1t > RC2 > HD > N11 > N11a > FINb > FIN",
   "obtenido": "Na > N1 > E0 > E0a > E1 > RC1 > RC1t > RC2 > HD > N11 > N11a > FINb > FIN",
   "ok": true,
   "error": ""
  },
  {
   "id": "R3-02",
   "nombre": "«No lo sé», ubicación desconocida, sin número y sin agente",
   "esperado": "Na > N1 > E0 > E0a > E1 > RC1 > RC1t > RC2 > HD > HG > N11 > N11a > FINb > FIN",
   "obtenido": "Na > N1 > E0 > E0a > E1 > RC1 > RC1t > RC2 > HD > HG > N11 > N11a > FINb > FIN",
   "ok": true,
   "error": ""
  },
  {
   "id": "R3-03",
   "nombre": "No puede recibir llamadas: sigue por chat",
   "esperado": "Na > N1 > E0 > E0a > E1 > RC1 > RC4 > HD > N11 > N11a > FINb > FIN",
   "obtenido": "Na > N1 > E0 > E0a > E1 > RC1 > RC4 > HD > N11 > N11a > FINb > FIN",
   "ok": true,
   "error": ""
  },
  {
   "id": "R3-04",
   "nombre": "No puede recibir llamadas: llamada en otro momento",
   "esperado": "Na > N1 > E0 > E0a > E1 > RC1 > RC4 > RC4a > RC4b > RC5 > FIN",
   "obtenido": "Na > N1 > E0 > E0a > E1 > RC1 > RC4 > RC4a > RC4b > RC5 > FIN",
   "ok": true,
   "error": ""
  },
  {
   "id": "R3-05",
   "nombre": "Otro reporte después de la atención (vuelve a N1 y pide autorización)",
   "esperado": "HD > N11 > N11a > N1 > N2 > N3",
   "obtenido": "HD > N11 > N11a > N1 > N2 > N3",
   "ok": true,
   "error": ""
  },
  {
   "id": "R3-06",
   "nombre": "No autoriza el tratamiento de datos",
   "esperado": "Na > N1 > N2 > FINa > FIN",
   "obtenido": "Na > N1 > N2 > FINa > FIN",
   "ok": true,
   "error": ""
  },
  {
   "id": "R3-07",
   "nombre": "Víctima: reporte completo",
   "esperado": "Na > N1 > N2 > N3 > N3a > V01 > V02 > V02a > V03 > V04 > V05 > N0 > FIN",
   "obtenido": "Na > N1 > N2 > N3 > N3a > V01 > V02 > V02a > V03 > V04 > V05 > N0 > FIN",
   "ok": true,
   "error": ""
  },
  {
   "id": "R3-08",
   "nombre": "Tercero a nombre propio",
   "esperado": "N3 > N3a > T01 > T02 > T03 > T04 > T05 > T06 > T07 > T08 > T08a > T09 > N0 > FIN",
   "obtenido": "N3 > N3a > T01 > T02 > T03 > T04 > T05 > T06 > T07 > T08 > T08a > T09 > N0 > FIN",
   "ok": true,
   "error": ""
  },
  {
   "id": "R3-09",
   "nombre": "Tercero anónimo (no pide datos de quien reporta)",
   "esperado": "N3 > N3a > T01 > T05 > T06 > T07 > T08 > T08a > T09 > N0 > FIN",
   "obtenido": "N3 > N3a > T01 > T05 > T06 > T07 > T08 > T08a > T09 > N0 > FIN",
   "ok": true,
   "error": ""
  },
  {
   "id": "R3-10",
   "nombre": "Familiar de víctima de feminicidio con datos de la víctima",
   "esperado": "N3 > N3a > F01 > F02 > F02a > F03 > F04 > F05 > F06 > F07 > N0 > FIN",
   "obtenido": "N3 > N3a > F01 > F02 > F02a > F03 > F04 > F05 > F06 > F07 > N0 > FIN",
   "ok": true,
   "error": ""
  },
  {
   "id": "R3-11",
   "nombre": "Familiar omite los datos de la víctima",
   "esperado": "F06 > F07 > N0 > FIN",
   "obtenido": "F06 > F07 > N0 > FIN",
   "ok": true,
   "error": ""
  },
  {
   "id": "R3-12",
   "nombre": "Hombre que puede ejercer violencias",
   "esperado": "N3 > N3a > M01 > M02 > M02a > M03 > M04 > M05 > N0 > FIN",
   "obtenido": "N3 > N3a > M01 > M02 > M02a > M03 > M04 > M05 > N0 > FIN",
   "ok": true,
   "error": ""
  },
  {
   "id": "R3-13",
   "nombre": "Moderación: acepta ayuda y retoma el flujo",
   "esperado": "X1 > N1 > N2 > FINa > FIN",
   "obtenido": "X1 > N1 > N2 > FINa > FIN",
   "ok": true,
   "error": ""
  },
  {
   "id": "R3-14",
   "nombre": "Moderación: no desea ayuda",
   "esperado": "X1 > FINb > FIN",
   "obtenido": "X1 > FINb > FIN",
   "ok": true,
   "error": ""
  },
  {
   "id": "R3-15",
   "nombre": "Moderación con señales de riesgo",
   "esperado": "X1 > E0",
   "obtenido": "X1 > E0",
   "ok": true,
   "error": ""
  },
  {
   "id": "R3-16",
   "nombre": "SALIR en medio del reporte",
   "esperado": "N3a > FIN",
   "obtenido": "N3a > FIN",
   "ok": true,
   "error": ""
  },
  {
   "id": "R3-17",
   "nombre": "Burla reiterada durante el reporte (regla global)",
   "esperado": "V03 > X1 > FINb > FIN",
   "obtenido": "V03 > X1 > FINb > FIN",
   "ok": true,
   "error": ""
  }
 ],
 "recorridosFecha": "17-dic-2026",
 "arbol": "v03"
};
