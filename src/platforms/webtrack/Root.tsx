// Videos de Webtrack. Un <Composition> por video; el id es el nombre del archivo final.
import { Composition } from 'remotion';
import { withBrand } from '../../core/platform';
import { BRAND } from './platform';
import { RutasInversas, DURATION as RUTAS_INVERSAS } from './videos/rutas-inversas/RutasInversas';
import { CrearRutaLogistica, DURATION as CREAR_RUTA } from './videos/crear-ruta-logistica/CrearRutaLogistica';
import { TramosParadaAutorizada, DURATION as TRAMOS } from './videos/tramos-parada-autorizada/TramosParadaAutorizada';
import { GeocercaAsignarUnidad, DURATION as GEOCERCA } from './videos/geocerca-asignar-unidad/GeocercaAsignarUnidad';
import { WebiMcpSeguro, DURATION as WEBI_MCP } from './videos/webi-mcp-seguro/WebiMcpSeguro';
import { ConfigAppPlantillas, DURATION as CONFIGAPP } from './videos/configapp-plantillas/ConfigAppPlantillas';
import { UsuariosLicencias, DURATION as USUARIOS_LIC } from './videos/usuarios-licencias/UsuariosLicencias';
import { ContactosRuta, DURATION as CONTACTOS } from './videos/contactos-ruta/ContactosRuta';
import { JobsSinAsignar, DURATION as JOBS_SIN_ASIGNAR } from './videos/jobs-sin-asignar/JobsSinAsignar';
import { ReferenciasPublicas, DURATION as REFERENCIAS } from './videos/referencias-publicas/ReferenciasPublicas';
import { ModoDeliveryJobs, DURATION as MODO_DELIVERY } from './videos/modo-delivery-jobs/ModoDeliveryJobs';
import { ConsolaToasts, DURATION as CONSOLA_TOASTS } from './videos/consola-toasts/ConsolaToasts';
import { ConsolaNavegador, DURATION as CONSOLA_NAVEGADOR } from './videos/consola-navegador/ConsolaNavegador';
import { ConsolaDetalleRuta, DURATION as CONSOLA_DETALLE } from './videos/consola-detalle-ruta/ConsolaDetalleRuta';
import { ConsolaReglasGeocerca, DURATION as CONSOLA_REGLAS } from './videos/consola-reglas-geocerca/ConsolaReglasGeocerca';
import { ConsolaInterruptor, DURATION as CONSOLA_INTERRUPTOR } from './videos/consola-interruptor/ConsolaInterruptor';
import { ConsolaSonidos, DURATION as CONSOLA_SONIDOS } from './videos/consola-sonidos/ConsolaSonidos';
import { ConsolaLicencias, DURATION as CONSOLA_LICENCIAS } from './videos/consola-licencias/ConsolaLicencias';
import { ConsolaUnidadesActivas, DURATION as CONSOLA_UNIDADES } from './videos/consola-unidades-activas/ConsolaUnidadesActivas';
import { ConsolaRevisionTecnica, DURATION as CONSOLA_REVISION } from './videos/consola-revision-tecnica/ConsolaRevisionTecnica';
import { ConsolaPromocional, ConsolaPromocionalVertical, DURATION as CONSOLA_PROMO } from './videos/consola-promocional/ConsolaPromocional';
import { ConsolaGuia, DURATION as CONSOLA_GUIA } from './videos/consola-guia/ConsolaGuia';

const video = { fps: 30, width: 1920, height: 1080 };

export const RemotionRoot = () => (
  <>
    <Composition id="rutas-inversas" component={withBrand(BRAND, RutasInversas)} durationInFrames={RUTAS_INVERSAS} {...video} />
    <Composition id="crear-ruta-logistica" component={withBrand(BRAND, CrearRutaLogistica)} durationInFrames={CREAR_RUTA} {...video} />
    <Composition id="tramos-parada-autorizada" component={withBrand(BRAND, TramosParadaAutorizada)} durationInFrames={TRAMOS} {...video} />
    <Composition id="geocerca-asignar-unidad" component={withBrand(BRAND, GeocercaAsignarUnidad)} durationInFrames={GEOCERCA} {...video} />
    <Composition id="webi-mcp-seguro" component={withBrand(BRAND, WebiMcpSeguro)} durationInFrames={WEBI_MCP} {...video} />
    <Composition id="configapp-plantillas" component={withBrand(BRAND, ConfigAppPlantillas)} durationInFrames={CONFIGAPP} {...video} />
    <Composition id="jobs-sin-asignar" component={withBrand(BRAND, JobsSinAsignar)} durationInFrames={JOBS_SIN_ASIGNAR} {...video} />
    <Composition id="referencias-publicas" component={withBrand(BRAND, ReferenciasPublicas)} durationInFrames={REFERENCIAS} {...video} />
    <Composition id="contactos-ruta" component={withBrand(BRAND, ContactosRuta)} durationInFrames={CONTACTOS} {...video} />
    <Composition id="modo-delivery-jobs" component={withBrand(BRAND, ModoDeliveryJobs)} durationInFrames={MODO_DELIVERY} {...video} />
    <Composition id="usuarios-licencias" component={withBrand(BRAND, UsuariosLicencias)} durationInFrames={USUARIOS_LIC} {...video} />
    <Composition id="consola-toasts" component={withBrand(BRAND, ConsolaToasts)} durationInFrames={CONSOLA_TOASTS} {...video} />
    <Composition id="consola-navegador" component={withBrand(BRAND, ConsolaNavegador)} durationInFrames={CONSOLA_NAVEGADOR} {...video} />
    <Composition id="consola-detalle-ruta" component={withBrand(BRAND, ConsolaDetalleRuta)} durationInFrames={CONSOLA_DETALLE} {...video} />
    <Composition id="consola-reglas-geocerca" component={withBrand(BRAND, ConsolaReglasGeocerca)} durationInFrames={CONSOLA_REGLAS} {...video} />
    <Composition id="consola-interruptor" component={withBrand(BRAND, ConsolaInterruptor)} durationInFrames={CONSOLA_INTERRUPTOR} {...video} />
    <Composition id="consola-sonidos" component={withBrand(BRAND, ConsolaSonidos)} durationInFrames={CONSOLA_SONIDOS} {...video} />
    <Composition id="consola-licencias" component={withBrand(BRAND, ConsolaLicencias)} durationInFrames={CONSOLA_LICENCIAS} {...video} />
    <Composition id="consola-unidades-activas" component={withBrand(BRAND, ConsolaUnidadesActivas)} durationInFrames={CONSOLA_UNIDADES} {...video} />
    <Composition id="consola-revision-tecnica" component={withBrand(BRAND, ConsolaRevisionTecnica)} durationInFrames={CONSOLA_REVISION} {...video} />
    <Composition id="consola-promocional-16x9" component={withBrand(BRAND, ConsolaPromocional)} durationInFrames={CONSOLA_PROMO} {...video} />
    <Composition id="consola-promocional-9x16" component={withBrand(BRAND, ConsolaPromocionalVertical)} durationInFrames={CONSOLA_PROMO} fps={30} width={1080} height={1920} />
    <Composition id="consola-guia" component={withBrand(BRAND, ConsolaGuia)} durationInFrames={CONSOLA_GUIA} {...video} />
  </>
);
