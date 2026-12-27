// Página de autorizaciones de CAMINANTE. Sin servidor, sin secretos y sin nada de terceros. Lo que enseña es lo que firma: los mismos bytes.
import { ORDEN, ALTA, leer, b64, desdeB64 } from "./formato.js?v=80c69d0dd842";

const $ = id => document.getElementById(id), rp = location.hostname;
let bytes, datos, respuesta;

const mostrar = (id, si = true) => { $(id).hidden = !si; };
function aviso(texto, clase = "") { $("aviso").textContent = texto; $("aviso").className = clase; mostrar("aviso"); }
function fin(texto) { for (const x of ["orden", "alta", "botones", "enviar"]) mostrar(x, false); aviso(texto, "mal"); }
const reto = async () => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
const quedan = () => Number(datos.caduca) - Date.now() / 1000;

function preparar(x) {
  respuesta = new File([JSON.stringify(x)], `respuesta-${datos.unico}.txt`, { type: "text/plain" });
  mostrar("botones", false); mostrar("enviar");
  mostrar("compartir", !!navigator.canShare?.({ files: [respuesta] }));
  const e = $("descargar"); e.href = URL.createObjectURL(respuesta); e.download = respuesta.name;
}

async function firmar(permitidas) {
  const c = await navigator.credentials.get({ publicKey: { challenge: await reto(), rpId: rp, userVerification: "required", allowCredentials: permitidas, timeout: 120000 } });
  return { credencial: b64(c.rawId), clientDataJSON: b64(c.response.clientDataJSON), authenticatorData: b64(c.response.authenticatorData), signature: b64(c.response.signature) };
}

async function pulsar(hacer) {
  for (const b of document.querySelectorAll("button")) b.disabled = true;
  try {
    if (quedan() <= 0) return fin("Ha caducado. Hay que volver a pedirlo.");
    await hacer();
  } catch (e) {
    aviso(e.name === "NotAllowedError" ? "No se ha confirmado. No se ha autorizado nada." : `No se ha podido completar (${e.name}). No se ha autorizado nada.`, "mal");
  } finally {
    for (const b of document.querySelectorAll("button")) b.disabled = false;
  }
}

const autorizar = () => pulsar(async () => {
  preparar({ tipo: "AUTORIZACION", unico: datos.unico, firma: await firmar([]) });
  aviso("Firmado. Falta enviarlo a CAMINANTE.", "bien");
});
const rechazar = () => pulsar(async () => {
  preparar({ tipo: "RECHAZO", unico: datos.unico });
  aviso("Rechazado. Falta enviarlo a CAMINANTE.", "bien");
});
const registrar = () => pulsar(async () => {
  const c = await navigator.credentials.create({ publicKey: {
    challenge: await reto(), rp: { id: rp, name: "CAMINANTE" }, user: { id: desdeB64(b64(new TextEncoder().encode(datos.instalacion))), name: "CAMINANTE", displayName: "Autorizaciones de CAMINANTE" },
    pubKeyCredParams: [{ type: "public-key", alg: -7 }], attestation: "none", timeout: 120000,
    authenticatorSelection: { authenticatorAttachment: "platform", residentKey: "required", requireResidentKey: true, userVerification: "required" } } });
  const clave = c.response.getPublicKey();
  if (c.response.getPublicKeyAlgorithm() !== -7 || !clave) throw new Error("ALGORITMO");
  const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", clave))].slice(0, 8).map(x => x.toString(16).padStart(2, "0")).join("").match(/.{4}/g).join(" ");
  preparar({ tipo: "ALTA", unico: datos.unico, clave: b64(clave), firma: await firmar([{ type: "public-key", id: c.rawId }]) });
  $("corta").textContent = h; mostrar("comparar");
  aviso("Clave creada. Envíala y compara la huella con la del ordenador.", "bien");
});

function empezar() {
  const m = /^#(o|a)=([A-Za-z0-9_-]+)$/.exec(location.hash);
  if (top !== self) return fin("Esta página no puede mostrarse dentro de otra.");
  if (!m) return fin("Abre esta página desde el enlace de un encargo.");
  history.replaceState(null, "", location.pathname);
  try { bytes = desdeB64(m[2]); datos = leer(m[1] === "o" ? ORDEN : ALTA, bytes); } catch { return fin("El enlace no es válido o está incompleto."); }
  if (!window.PublicKeyCredential) return fin("Este navegador no admite claves de acceso. Ábrela en Chrome.");
  if (m[1] === "o") {
    for (const k of ["detalle", "departamento", "agente", "accion", "objeto", "encargo", "huella", "instalacion", "unico"]) $(k).textContent = datos[k];
    $("emitida").textContent = new Date(Number(datos.emitida) * 1000).toLocaleString("es");
    mostrar("orden"); mostrar("autorizar"); mostrar("rechazar");
  } else { mostrar("alta"); mostrar("registrar"); }
  mostrar("botones");
  const reloj = () => { const s = Math.floor(quedan()); if (s <= 0) return respuesta || fin("Ha caducado. Hay que volver a pedirlo."); $("plazo").textContent = `Caduca en ${Math.floor(s / 60)} min ${s % 60} s`; setTimeout(reloj, 1000); };
  mostrar("plazo"); reloj();
}
$("autorizar").onclick = autorizar; $("rechazar").onclick = rechazar; $("registrar").onclick = registrar;
$("compartir").onclick = () => navigator.share({ files: [respuesta] }).then(() => aviso("Enviado. Puedes cerrar esta página.", "bien")).catch(e => { if (e.name !== "AbortError") aviso("No se ha podido compartir. Usa «Descargar».", "mal"); });
window.addEventListener("hashchange", () => location.reload());
empezar();
