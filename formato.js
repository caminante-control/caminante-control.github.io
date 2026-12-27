// Lo que se firma. Se lee del enlace en su forma exacta: si no es la única posible, no se enseña ni se firma.
export const ORDEN = "CAMINANTE_AUTORIZACION_1", ALTA = "CAMINANTE_ALTA_1";
const nombre = /^[A-Za-z0-9_.-]{1,64}$/, numero = /^[1-9][0-9]{0,11}$/, hex32 = /^[0-9a-f]{32}$/;
const CAMPOS = {
  [ORDEN]: { instalacion: hex32, departamento: nombre, agente: nombre, accion: nombre, objeto: nombre, encargo: nombre, huella: /^[0-9a-f]{64}$/, detalle: null, emitida: numero, caduca: numero, unico: hex32 },
  [ALTA]: { instalacion: hex32, emitida: numero, caduca: numero, unico: hex32 },
};
const limpio = t => [...t].length >= 1 && [...t].length <= 300 && t === t.normalize("NFC") && !/[\p{C}\u2028\u2029]/u.test(t);

export function escribir(tipo, datos) {
  const campos = CAMPOS[tipo], cod = new TextEncoder();
  if (!campos || Object.keys(datos).length !== Object.keys(campos).length) throw new Error("CAMPOS");
  let t = tipo + "\n";
  for (const [k, p] of Object.entries(campos)) {
    const v = datos[k];
    if (typeof v !== "string" || !(p ? p.test(v) : limpio(v))) throw new Error(k);
    t += `${k}:${cod.encode(v).length}:${v}\n`;
  }
  const b = cod.encode(t);
  if (b.length > 2048) throw new Error("LARGO");
  return b;
}

export function leer(tipo, bytes) {
  if (bytes.length > 2048) throw new Error("LARGO");
  const lineas = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes).split("\n"), datos = {};
  if (lineas.shift() !== tipo || lineas.pop() !== "") throw new Error("TIPO");
  for (const l of lineas) {
    const m = /^([a-z]+):([0-9]+):(.*)$/su.exec(l);
    if (!m || Object.hasOwn(datos, m[1])) throw new Error("FORMA");
    datos[m[1]] = m[3];
  }
  const otra = escribir(tipo, datos);
  if (otra.length !== bytes.length || otra.some((x, i) => x !== bytes[i])) throw new Error("FORMA");
  return datos;
}

export const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
export function desdeB64(t) {
  if (!/^[A-Za-z0-9_-]{1,4096}$/.test(t)) throw new Error("BASE64");
  const b = Uint8Array.from(atob(t.replaceAll("-", "+").replaceAll("_", "/")), c => c.charCodeAt(0));
  if (b64(b) !== t) throw new Error("BASE64");
  return b;
}
