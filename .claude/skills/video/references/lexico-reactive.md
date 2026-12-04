# Léxico de Reactive para guiones y textos

Los videos, GIF, subtítulos, chips y artículos de la base de conocimientos usan **las mismas palabras que el cliente ve
en la pantalla**. La fuente es el i18n de Reactive (los `es.json` de `src/assets/data/locales/` y de cada
`src/views/screens/<Pantalla>/i18n/`), no la intuición ni el inglés del código.

## Cómo usarlo

1. Antes de escribir la narración, revisa la pantalla en su `es.json` y anota cómo se llaman sus botones, campos,
   pestañas y estados. Usa ese texto tal cual, con su mayúscula, entre comillas si es un botón o una opción del menú:
   Pulsa **"Ejecutar ahora"**, no "dale a ejecutar".
2. Para dudar de una palabra: `node scripts/lexico.mjs "<palabra>"` (busca sin acentos ni mayúsculas en los 74
   diccionarios y muestra primero las etiquetas cortas). `--clave workplans.dht` da el texto de una clave.
3. Al terminar el guion: `node scripts/lexico.mjs --guion <narracion.md>` marca las palabras de la tabla "Evitar".
   Es una alerta, no una regla ciega: "zona" puede ser correcto si la pantalla dice "zona" (restricciones de zona).
4. Si la pantalla dice algo distinto de este archivo, manda la pantalla (el i18n cambia con cada versión): corrige
   aquí también.

Tono: tú, frases cortas, verbo de la acción (selecciona, pulsa, elige, arrastra). Una sigla se explica la primera vez
que aparece en el video. Sin inglés de desarrollador: nada de "slide", "toggle", "dropdown", "grid", "feature".

## Evitar → usar

| Evitar | Usar | Nota |
|---|---|---|
| vehículo / carro / camión / GPS / dispositivo / tracker | unidad / unidad de rastreo | "GPS" sí va en "la posición del GPS" o "fecha GPS" (así se llama la columna). "Vehículos" solo es el inventario de Administración › Inventarios y la telemetría "Comparativo de Vehículos" |
| piloto / chofer / motorista | conductor | "Piloto" sobrevive en algunos eventos y permisos viejos; la pantalla es "Conductores" |
| punto / lugar / sitio / ubicación guardada | referencia | El grupo del menú es "Puntos de Interés"; la entidad es la referencia |
| zona / perímetro | geocerca | Una geocerca puede ser círculo, rectángulo, polígono o tramo |
| slide / slider / sliding pane / modal lateral | panel | "Se abre el panel ...": el título del panel va entre comillas |
| toggle / switch / check | interruptor / casilla, o el nombre de la opción | "Activa **Verificar secuencia**" |
| dropdown / combo / select | lista / selector | "Elige la unidad en la lista" |
| grid / tabla de datos | tabla | |
| toolbar / botonera | barra de acciones | |
| multiselección / multi select | selección múltiple | Botón "Activar selección múltiple" |
| dashboard (en general) | tablero / monitor / el nombre de la pantalla | Solo si la pantalla se llama así: "Dashboard ETA" |
| feature / funcionalidad nueva | función / novedad | |
| tarea (en Jobs) | job | En Jobs la entidad es "job" (en minúscula dentro de la frase) |
| ticket / factura de combustible | boleta | Combustible y Mantenimientos usan "boleta" |
| pedido (en Órdenes) | orden | "Pedido" es una columna del plan de trabajo y el producto de integraciones |
| empresa / cliente (afiliación) | organización | "Cliente" es el catálogo de clientes de Puntos de Interés |
| filtro de la izquierda | filtros (de afiliación) | Operador, organización, división, subdivisión |
| guardar cambios / salvar | Guardar | |

## Entidades y conceptos

- **Unidad (de rastreo)**: lo que se rastrea en la plataforma. Estados del catálogo: Activo, Desactivado, Reparaciones,
  Suspendido, Demostración, Fuera de Cobertura, Falla en Comunicación, Sin Transmitir. Estados en el monitor:
  Comunicando, Fuera de línea, Downtime; Encendido (En Movimiento, Detenido, Arranque, Ocioso, Reposo), Apagado,
  Desconectado.
- **Downtime**: periodo en que se le permite a la unidad no emitir eventos (taller).
- **Afiliación**: Operador › Organización › División › Subdivisión. **Grupo**: conjunto de unidades.
- **Referencia**, **Geocerca**, **Cliente**, **Sucursal**, **Canal de distribución**, **Hub** (geocerca con rol de
  centro de distribución).
- **Ruta logística**: Origen, Checkpoint, Tramo, Destino, Ruta alterna, Ruta maestra, Ruta derivada, Ruta inversa,
  Parada autorizada. Estados: Esperando Arribo a Origen (EAO), En Origen, Sale de Origen, En Ruta, En Checkpoint,
  En Destino, Finalizada, Cancelada, Pausada. Alertas: Fuera de Ruta, Retorno No Autorizado, Detenido No Autorizado,
  Demora en Tramo, Exceso de velocidad.
- **Plan de trabajo**: referencias a visitar con Origen, Área de Trabajo y Destino; recurrente (con Horario) o
  Plan Dinámico (una sola vez). Estados: Esperando arribo a origen (EAO), En origen, En tránsito, En visita,
  En destino, Completado, Incompleto, Cancelado. Siglas: DHT = desplazándose hacia el área de trabajo,
  DDT = desplazándose dentro del área de trabajo, FAT = fuera del área de trabajo, DHD = desplazándose hacia el
  destino. Visitas: A tiempo, Antes de tiempo, Tarde, Repetidas; permanencia Normal, Corta, Larga.
- **Jobs**: job, Backlog, Programado, En Ejecución, Pausado, Incompleto, Finalizado, Cancelado, Solicitud de
  reprogramación; prioridad Crítico, Esencial, Normal; Tablero, Monitor, Turno, Licencia Jobs, Formularios y
  Respuestas.
- **Órdenes**: orden, envío, despacho, bulto, Catálogo de carga, plan de carga; estados por categoría Pendiente,
  En Proceso, Completado, Cancelado (+ Incompleto). SLA = plazo comprometido de entrega; OTD = entregadas a tiempo;
  OTIF = a tiempo y completas.
- **Combustible**: boleta, Nueva Boleta, Registro Múltiple, Importar Boletas, rendimiento (teórico y real).
- **Mantenimientos**: Aviso preventivo (por odómetro, fecha u horómetro), boleta de taller, repuesto, mano de obra,
  plan de mantenimiento, rutina.
- **Optimizaciones**: plan de optimización, optimización, parada, objetivo de la ruta, capacidades, Activar planes.
- **Webi**: el asistente de inteligencia artificial de Webtrack (nombre propio, sin artículo: "pregúntale a Webi").
- **ETA**: hora estimada de llegada.

En Optimizaciones, Analíticas de Plan de Trabajo y Órdenes la pantalla habla de **paradas**: ahí se usa "parada";
la entidad guardada sigue siendo la referencia.

## Menú (cómo llegar)

Formato de la frase: Ubica la categoría **"Logística"**, abre **"Plan de Trabajo"** y entra a **"Monitor"**.
Rutas exactas del menú: `mcp__versio__list_modules` (copia del menú) y `sidebar.*` en
`src/assets/data/locales/es.json`. Si no coinciden (p. ej. el catálogo de Versio dice "Dashboard PT" y la pantalla
dice "Analíticas"), manda lo que se ve en la pantalla.

Secciones: General (Mapa, Reportes, Unidades, Puntos de Interés), Jobs, Video, Logística (Órdenes, Ruta Logística,
Plan de Trabajo, Combustible, Mantenimientos, Optimizaciones, Ajustes), Telemetría, Administración (Afiliaciones,
Grupos, Calendarización, Catálogos, Inventarios, Notificaciones, Importaciones), Central de monitoreo, API keys,
Config App.

## Botones comunes (common.*)

Agregar, Editar, Eliminar, Guardar, Cancelar, Confirmar, Aceptar, Buscar, Filtros, Aplicar Filtros, Limpiar filtros,
Exportar, Exportar Reporte, Importar, Importar desde Excel, Copiar, Compartir, Asignar, Finalizar, Completar,
Regresar, Continuar, Siguiente, Ver en mapa, Bitácora, Detalle, Información General.

## Eventos

Los nombres de eventos están en `src/assets/data/locales/events-es.json` (Encendido, Apagado, Fuera de Ruta,
Detenido No Autorizado en Ruta, Demora en Tramo, Check-In, Check-Out, Carga de Combustible, Descarga de
Combustible…). Se citan tal cual.
