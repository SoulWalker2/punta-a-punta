// Seguir una línea en la imagen de un diagrama, como lo haría un dedo: derecho en los cruces, doblando en las esquinas
// y abriéndose solo donde hay un punto. No sabe de autos ni de cables: mira la tinta.
//
// Se arma en dos pasos. `leerTrazos` busca en la imagen todas las rectas, una sola vez. `seguirLinea` va de recta en recta
// desde donde se tocó. Ante la duda se detiene: seguir de más uniría dos cables distintos, y eso es peor que quedarse corto.
import type { Caja } from './geometria';
import type { Coord } from './tipos';

/** Una recta de la imagen. `u` corre a lo largo de ella y el centro puede ir un poco inclinado, como en una hoja mal apoyada. */
export interface Recta { h: boolean; a: number; b: number; c: number; m: number; g: number }
/** Un redondel lleno donde se unen cables: su centro y su radio. */
export interface Punto { x: number; y: number; r: number }
export interface Trazos {
  ancho: number; alto: number;
  tinta: Uint8Array;
  rectas: Recta[];
  /** El borde de cada pieza: los rectángulos cerrados y los bloques pintados de un color. Las `pintadas` son solo estos últimos. */
  cajas: Caja[]; pintadas: Caja[];
  /** Los puntos de unión tan grandes que parecían una pieza. Los chicos se miran al seguir la línea. */
  puntos: Punto[];
  /** Las rectas que son el costado de una de esas piezas: por ahí no va ningún cable. */
  bordes: Map<Recta, Caja>;
  /** Grueso típico de una línea, y el largo desde el que algo cuenta como línea. */
  grueso: number; minimo: number;
  /** Lo que mide una hoja normal de este ancho. Una altísima son varias pegadas: sus letras y sus cables no son más grandes. */
  lado: number;
  rotulos: Rotulo[];
}
/** Un texto que ya se sabe dónde está. `corta`: es el grueso o el color de un cable, y por eso puede ir en el medio de una línea. */
export interface Rotulo extends Caja { corta: boolean }

export type Llegada = 'zona' | 'caja' | 'linea' | 'larga' | 'masa' | 'simbolo' | 'fin';
/** `texto`: lo que está escrito justo donde termina, como el nombre de adónde va. */
export interface Final { x: number; y: number; que: Llegada; zona?: string; caja?: Caja; texto?: Caja }
export interface Seguida {
  /** El punto de la línea que quedó más cerca del dedo. */
  desde: Coord;
  tramos: { de: Coord; a: Coord; salto?: boolean }[];
  finales: Final[];
  /** Otra línea la toca sin un punto. Puede estar unida o no: que lo mire una persona. */
  dudas: Coord[];
  /** Lo que se tocó es el borde de una pieza, no un cable. */
  borde?: Caja;
}
export interface ZonaPx extends Caja { id: string }

const centro = (r: Recta, u: number): number => r.c + r.m * (u - r.a);
const en = (r: Recta, u: number): Coord => (r.h ? [u, centro(r, u)] : [centro(r, u), u]);
const largo = (r: Recta): number => r.b - r.a;
/** Si una recta está toda adentro de una caja, a más de `m` del borde. */
const adentro = (r: Recta, k: Caja, m: number): boolean => [en(r, r.a), en(r, r.b)].every(([x, y]) => x > k.x + m && y > k.y + m && x < k.x + k.ancho - m && y < k.y + k.alto - m);

// ---------------------------------------------------------------- 1. Leer la imagen

/** Lado de los cuadros con los que se mide cuán claro es el papel en cada parte de la hoja. */
const CUADRO = 32;

/**
 * `franja` da los píxeles (rojo, verde, azul, opaco) de unas filas. Se lee de a franjas, con una pausa entre una y otra,
 * para no trabar la pantalla ni llenar la memoria con una lámina grande.
 */
export async function leerTrazos(franja: (y: number, alto: number) => Uint8ClampedArray, ancho: number, alto: number, pausa: () => Promise<void> = async () => {}, leidos: Rotulo[] = []): Promise<Trazos> {
  const tinta = new Uint8Array(ancho * alto), columnas = Math.ceil(ancho / CUADRO), cols = Math.ceil(ancho / 2);
  const cuenta = new Uint32Array(columnas * 256), limite = new Float32Array(columnas), papel = new Uint8Array(columnas * Math.ceil(alto / CUADRO));
  // La misma hoja a la mitad de tamaño, con lo más claro de cada cuadrito: sirve para encontrar las piezas pintadas.
  const claro = new Uint8Array(cols * Math.ceil(alto / 2));
  for (let y0 = 0, f = 0; y0 < alto; y0 += CUADRO, f += columnas) {
    const filas = Math.min(CUADRO, alto - y0), px = franja(y0, filas);
    // El canal más oscuro: así el amarillo sobre blanco también es tinta.
    cuenta.fill(0);
    for (let y = 0, i = 0, o = y0 * ancho; y < filas; y++) for (let x = 0, c = ((y0 + y) >> 1) * cols; x < ancho; x++, i += 4, o++) {
      const g = Math.min(px[i]!, px[i + 1]!, px[i + 2]!);
      tinta[o] = g;
      cuenta[(x >> 5) * 256 + g]!++;
      if (g > claro[c + (x >> 1)]!) claro[c + (x >> 1)] = g;
    }
    for (let k = 0; k < columnas; k++) {
      // El papel es lo claro que más hay: el valor que supera un cuarto de los píxeles del cuadro.
      let falta = filas * Math.min(CUADRO, ancho - k * CUADRO) * 0.25, g = 255;
      while (g > 0 && (falta -= cuenta[k * 256 + g]!) > 0) g--;
      papel[f + k] = g; limite[k] = g * 0.74;
    }
    for (let y = 0, o = y0 * ancho; y < filas; y++) for (let x = 0; x < ancho; x++, o++) tinta[o] = tinta[o]! < limite[x >> 5]! ? 1 : 0;
    if ((y0 / CUADRO) % 4 === 3) await pausa();
  }
  const lado = Math.min(Math.max(ancho, alto), ancho * 1.6), minimo = Math.max(10, Math.round(lado / 250)), hueco = lado > 1500 ? 2 : 1, maximo = Math.max(7, lado / 220);
  const letra = letraDe(lado), hay = tintaEn(tinta, ancho, alto);
  const rotulos = leidos.filter((k) => !esPunto(k, hay, letra));
  const marcas = marcar(tinta, ancho, alto, Math.floor(maximo), rotulos), cruce = Math.round(maximo * 2.4);
  await pausa();
  const rectas = [...juntar(await corridas(tinta, marcas, ancho, alto, true, minimo, hueco, cruce, pausa), true, maximo), ...juntar(await corridas(tinta, marcas, ancho, alto, false, minimo, hueco, cruce, pausa), false, maximo)];
  const porGrueso = rectas.filter((r) => largo(r) > minimo * 3).sort((p, q) => p.g - q.g), total = porGrueso.reduce((s, r) => s + largo(r), 0);
  const elDe = (parte: number): number => { let suma = 0; return porGrueso.find((r) => (suma += largo(r)) >= total * parte)?.g ?? 2; }, grueso = elDe(0.5);
  // Si la hoja está torcida, lo está toda: de una recta corta no se puede sacar la inclinación, y se usa la de las largas.
  for (const h of [true, false]) {
    const largas = rectas.filter((r) => r.h === h && largo(r) > lado / 12).sort((p, q) => p.m - q.m), m = largas[largas.length >> 1]?.m ?? 0;
    for (const r of rectas) if (r.h === h && largo(r) < lado / 30) { r.c += (r.m - m) * largo(r) / 2; r.m = m; }
  }
  // Las piezas pintadas se buscan antes de unir las líneas dobles, que quedan más gruesas: el grueso que se usa es el de un cable solo.
  const candidatas = buscarLlenas(claro, cols, papelCerca(papel, columnas), elDe(0.9), ancho, letra, rotulos);
  const { puntos, piezas, rectas: juntas } = puntosGrandes(candidatas, unirCortadas(unirDobles(rectas, Math.max(3, grueso) + 0.5)), hay, franja, ancho, alto, letra, rotulos), pasa = (r: Recta, k: Caja) => { const c = cruza(r, k, 0); return c !== null && r.a < c[0] - letra / 2 && r.b > c[1] + letra / 2; };
  const masas = juntas.flatMap((r) => (['a', 'b'] as const).flatMap((q) => { const m = masaDe(hay, letra, puntos, r, q); return m === null ? [] : [{ r, m, q }]; }));
  const llenas = piezas.filter((k) =>
    // Ni una letra grande de un título.
    !rotulos.some((t) => Math.max(k.ancho, k.alto) < Math.max(t.ancho, t.alto) * 0.5 && k.x > t.x - 4 && k.y > t.y - 4 && k.x + k.ancho < t.x + t.ancho + 4 && k.y + k.alto < t.y + t.alto + 4)
    // Ni el símbolo de masa, que en una imagen chica parece un bloque: empieza justo donde empieza la escalera.
    && !(Math.max(k.ancho, k.alto) < letra * 3 && masas.some(({ r, m, q }) => { const c = cruza(r, k, 1); return c && Math.abs(m - c[q === 'a' ? 1 : 0]) <= 4; }))
    // Ni un punto de unión, ni varios cables juntos que se cruzan: por una pieza no pasa ningún cable derecho.
    && (k.macizo && Math.max(k.ancho, k.alto) > letra * 1.6 || !juntas.some((r) => pasa(r, k)))
    // Ni un fondo clarito con el dibujo encima: adentro de una pieza no hay cables.
    && (k.oscura || juntas.filter((r) => largo(r) > lado / 16 && adentro(r, k, lado / 60)).length < 4)).map(({ x, y, ancho, alto }) => ({ x, y, ancho, alto }));
  for (const k of rotulos) if (!k.corta && !llenas.some((l) => lejosDe(l, k.x + k.ancho / 2, k.y + k.alto / 2) === 0)) { const c = recuadroDe(k, hay, letra); if (c) llenas.push(c); }
  // Lo que quedó adentro de una pieza pintada, o de un texto que ya se conoce, no es una línea.
  const quedan = juntas.filter((r) => !llenas.some((k) => adentro(r, k, -3)) && !(largo(r) < letra * 2 && rotulos.some((k) => adentro(r, k, -2)))), huecas = buscarCajas(quedan, minimo, grueso, ancho, alto, lado).filter((c) => !llenas.some((k) => seTapan(c, k) > 0.6 * c.ancho * c.alto)), cajas = [...huecas, ...llenas];
  const bordes = new Map(quedan.flatMap((r): [Recta, Caja][] => { const k = huecas.find((c) => esBorde(r, c, grueso, 0.5)) ?? llenas.find((c) => esBorde(r, c, grueso + 1, 0)); return k ? [[r, k]] : []; }));
  return { ancho, alto, tinta, rectas: quedan.flatMap((r) => (bordes.has(r) ? r : sinFranja(r, hay, Math.max(r.g, grueso) + 2.5, maximo + 2, letra) ?? [])), cajas, pintadas: llenas, puntos, bordes, grueso, minimo, lado, rotulos };
}

/**
 * Entre los números de una ficha, uno debajo del otro, o a lo largo de una columna de círculos, queda una franja derecha que de lejos parece una
 * línea, y une todos los cables que llegan. Pero un cable tiene su grueso casi todo el largo. La franja se ensancha a cada paso, también en el medio,
 * y no llega fina a ninguna de las dos puntas. Si tiene un tramo fino que alcance para ser un cable, queda solo ese.
 */
function sinFranja(r: Recta, hay: (x: number, y: number) => boolean, fino: number, gordo: number, letra: number): Recta | null {
  if (largo(r) < letra * 2.5) return r;
  const mide = (u: number): number => { const v = centro(r, u); let n = 0; for (const s of [-1, 1]) for (let d = s > 0 ? 0 : 1; d <= gordo; d++) { if (!hay(...(r.h ? [u, v + s * d] : [v + s * d, u]) as Coord)) break; n++; } return n; };
  // En la punta misma puede haber una esquina, y ahí mide lo que el otro cable.
  for (const [q, s] of [[r.a, 1], [r.b, -1]] as const) for (let d = 1, van = 0; d < fino + 5; d++) if ((van = mide(q + s * d) <= fino ? van + 1 : 0) > 3) return r;
  const desde = Math.ceil(r.a) + 1, medidas: number[] = [];
  for (let u = desde; u < r.b - 1; u++) medidas.push(mide(u));
  let van = 0, mejor = 0, hasta = 0;
  medidas.forEach((m, i) => { van = m <= fino ? van + 1 : 0; if (van > mejor) { mejor = van; hasta = desde + i; } });
  // Un cable que entra un poco en la pieza a la que llega es ancho en esa punta, pero solo en esa: no cuenta.
  const margen = Math.ceil(letra * 0.6), ancha = (i: number): boolean => medidas[i]! > gordo;
  let i0 = margen, i1 = medidas.length - margen;
  if (ancha(i0) && !ancha(i1 - 1)) while (ancha(i0)) i0++; else if (!ancha(i0)) while (ancha(i1 - 1)) i1--;
  if (medidas.filter((m) => m <= fino).length >= medidas.length * 0.31 || medidas.slice(i0, i1).filter((m) => m > gordo).length < medidas.length * 0.1) return r;
  return mejor > letra * 1.5 ? { ...r, a: hasta - mejor, b: hasta + 1, c: centro(r, hasta - mejor) } : null;
}

/**
 * Un punto de unión grande parece una pieza chica, y corta las líneas en su borde. Es un punto si cumple todo a la vez: redondo, parejo por dentro
 * y sin texto, negro o del color de sus líneas, y todas le llegan al centro, una de cada sentido o la misma de los dos lados. A un borne de color,
 * una ficha cuadrada o una lámpara les falta algo; y una masa chica, que de lejos es casi redonda, por dentro tiene rayas. Las líneas quedan hasta
 * su centro, y la que seguía derecho vuelve a ser una sola.
 */
function puntosGrandes<K extends Caja>(candidatas: K[], rectas: Recta[], hay: (x: number, y: number) => boolean, franja: (y: number, alto: number) => Uint8ClampedArray, ancho: number, alto: number, letra: number, rotulos: Rotulo[]): { puntos: Punto[]; piezas: K[]; rectas: Recta[] } {
  const puntos: Punto[] = [], son = new Set<K>(), fuera = new Set<Recta>();
  for (const k of candidatas) {
    if (Math.max(k.ancho, k.alto) > Math.min(letra * 2.2, Math.min(k.ancho, k.alto) * 1.35) || rotulos.some((t) => seTapan(t, k) > 0)) continue;
    // Su centro y su radio se miden en diagonal: por ahí no le llega ninguna línea. Un cuadrado es bastante más largo justo hacia las esquinas.
    let [x, y] = [k.x + k.ancho / 2, k.y + k.alto / 2];
    const borde = (grados: number): number => { const a = Math.cos(grados * Math.PI / 180), b = Math.sin(grados * Math.PI / 180); let d = 0; while (d < letra * 2 && hay(x + a * d, y + b * d)) d += 0.25; return d; };
    const medio = (l: number[]): number => l.reduce((s, r) => s + r, 0) / l.length;
    for (let veces = 0; veces < 3; veces++) { const p = (borde(45) - borde(225)) / 2, q = (borde(135) - borde(315)) / 2; x += (p - q) / Math.SQRT2; y += (p + q) / Math.SQRT2; }
    const cuartos = [0, 90, 180, 270].map((c) => [30, 45, 60].map((g) => borde(c + g))), radios = cuartos.flat(), R = medio(radios);
    if (R < 4 || lejosDe(k, x, y) > 0 || medio(cuartos.map((c) => c[1]!)) > R * 1.07 || radios.some((r) => Math.abs(r - R) > Math.max(1.5, R * 0.15))) continue;
    // En una foto borrosa la línea empieza un poco más lejos del borde. Otra que pasa pegada, sin tocarlo, es de otro cable.
    const eje = (r: Recta) => (r.h ? x : y), alCentro = (r: Recta) => Math.abs(centro(r, eje(r)) - (r.h ? y : x)) <= Math.max(1.5, R * 0.3), cerca = R * 1.25 + 3;
    const llegan = rectas.filter((r) => {
      const [u, v] = en(r, Math.max(r.a, Math.min(r.b, eje(r)))), d = Math.hypot(u - x, v - y);
      if (fuera.has(r) || d >= (alCentro(r) ? cerca : R + 3)) return false;
      for (let t = R; t < d; t++) if (!hay(x + (u - x) * t / d, y + (v - y) * t / d)) return !alCentro(r);
      return true;
    });
    const antes = (r: Recta) => r.a < eje(r) - R - 2, despues = (r: Recta) => r.b > eje(r) + R + 2, [h, v] = [llegan.filter((r) => r.h), llegan.filter((r) => !r.h)];
    if (!llegan.every((r) => alCentro(r) && (antes(r) || despues(r))) || !((h.length && v.length) || [h, v].some((l) => l.some(antes) && l.some(despues)))) continue;
    const desde = Math.max(0, Math.floor(y - R - 10)), px = franja(desde, Math.min(alto, Math.ceil(y + R + 10)) - desde);
    const colores = (lugares: Coord[]): number[][] => lugares.flatMap(([u, w]) => { const i = Math.floor(u), o = ((Math.floor(w) - desde) * ancho + i) * 4; return i >= 0 && i < ancho && o >= 0 && o + 2 < px.length ? [[px[o]!, px[o + 1]!, px[o + 2]!]] : []; });
    const mezcla = (l: number[][]): number[] => [0, 1, 2].map((c) => medio(l.map((p) => p[c]!))), lejos = (p: number[], q: number[]): number => Math.max(...p.map((v, c) => Math.abs(v - q[c]!)));
    const dentro: Coord[] = [], r7 = R * 0.7;
    for (let j = -r7; j <= r7; j++) for (let i = -r7; i <= r7; i++) if (i * i + j * j <= r7 * r7) dentro.push([x + i, y + j]);
    const suyos = colores(dentro), suyo = mezcla(suyos);
    if (suyos.some((p) => lejos(p, suyo) > 60)) continue;
    if (Math.max(...suyo) > 90 && !llegan.every((r) => lejos(mezcla(colores([3, 4, 5, 6, 7].map((d) => en(r, eje(r) + (despues(r) ? 1 : -1) * (R + d))))), suyo) < 70)) continue;
    puntos.push({ x, y, r: R }); son.add(k);
    for (const r of llegan) { const u = eje(r); if (Math.abs(r.b - u) < cerca) r.b = u; else if (Math.abs(r.a - u) < cerca) { r.c = centro(r, u); r.a = u; } }
    for (const l of [h, v]) { const una = l.find((r) => r.b === eje(r)), otra = l.find((r) => r.a === eje(r)); if (una && otra) { const fin = centro(otra, otra.b); if (largo(otra) > largo(una)) una.g = otra.g; una.m = (fin - una.c) / (otra.b - una.a); una.b = otra.b; fuera.add(otra); } }
  }
  return { puntos, piezas: candidatas.filter((k) => !son.has(k)), rectas: rectas.filter((r) => !fuera.has(r)) };
}

/** Gruesa de arriba abajo, gruesa de lado a lado, y letra de un texto que ya se conoce. */
const PARADA = 1, ACOSTADA = 2, LETRA = 4;
/**
 * En qué partes la tinta pasa de lo que mide una línea. Una raya acostada es fina de arriba abajo: donde deja de serlo la cruza otra,
 * hay un punto, o llegó a una pieza pintada.
 */
function marcar(tinta: Uint8Array, ancho: number, alto: number, tope: number, rotulos: Rotulo[]): Uint8Array {
  const marcas = new Uint8Array(ancho * alto), desde = new Int32Array(ancho).fill(-1);
  for (let y = 0, o = 0; y <= alto; y++) for (let x = 0, fila = -1; x <= ancho; x++) {
    const hay = y < alto && x < ancho && tinta[o] === 1;
    if (hay) { if (fila < 0) fila = x; } else if (fila >= 0) { if (x - fila > tope) for (let i = o - x + fila; i < o; i++) marcas[i]! |= ACOSTADA; fila = -1; }
    if (x === ancho) break;
    if (hay) { if (desde[x]! < 0) desde[x] = y; } else if (desde[x]! >= 0) { if (y - desde[x]! > tope) for (let i = desde[x]!; i < y; i++) marcas[i * ancho + x]! |= PARADA; desde[x] = -1; }
    o++;
  }
  // De un texto se tapa el medio: un cable que le pasa pegado por arriba o por abajo no es parte de sus letras.
  for (const k of rotulos) {
    const v = k.alto > k.ancho * 1.4, mx = v ? k.ancho * 0.12 : 0, my = v ? 0 : k.alto * 0.12;
    const x0 = Math.max(0, Math.round(k.x + mx)), x1 = Math.min(ancho, Math.round(k.x + k.ancho - mx)), y0 = Math.max(0, Math.round(k.y + my)), y1 = Math.min(alto, Math.round(k.y + k.alto - my));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) marcas[y * ancho + x]! |= LETRA;
  }
  return marcas;
}

/**
 * Todas las hileras seguidas de tinta de una fila (o columna) que ya son largas: [línea, desde, hasta, línea, desde, hasta…].
 * Si en el camino la tinta se pone gruesa por poco, es otra línea que cruza o un punto, y la hilera sigue. Si sigue gruesa, llegó a una pieza.
 */
async function corridas(tinta: Uint8Array, marcas: Uint8Array, ancho: number, alto: number, h: boolean, minimo: number, hueco: number, cruce: number, pausa: () => Promise<void>): Promise<number[]> {
  const salida: number[] = [], n = h ? 1 : ancho, gruesa = h ? PARADA : ACOSTADA;
  const desde = new Int32Array(n).fill(-1), ultimo = new Int32Array(n).fill(-9), finos = new Int32Array(n), gordo = new Int32Array(n).fill(-1);
  const cerrar = (i: number, linea: number, fin: number) => { if (fin - desde[i]! >= minimo && finos[i]! >= minimo * 0.6) salida.push(linea, desde[i]!, fin); desde[i] = -1; };
  const nada = (i: number, linea: number, u: number, ya = false) => { if (ya || u - ultimo[i]! > hueco) { if (desde[i]! >= 0) cerrar(i, linea, ultimo[i]! + 1); gordo[i] = -1; } };
  const hay = (i: number, linea: number, u: number, m: number) => {
    if (m & gruesa) {
      if (gordo[i]! < 0) gordo[i] = u;
      if (desde[i]! >= 0 && u - gordo[i]! >= cruce) cerrar(i, linea, gordo[i]!);
    } else {
      if (desde[i]! < 0) { desde[i] = gordo[i]! >= 0 && u - gordo[i]! <= cruce ? gordo[i]! : u; finos[i] = 0; }
      finos[i]!++; gordo[i] = -1;
    }
    ultimo[i] = u;
  };
  // De arriba abajo también se lee por filas, que es como está en la memoria.
  for (let y = 0, o = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++, o++) {
      const i = h ? 0 : x, linea = h ? y : x, u = h ? x : y;
      if (tinta[o] && !(marcas[o]! & LETRA)) hay(i, linea, u, marcas[o]!); else if (desde[i]! >= 0 || gordo[i]! >= 0) nada(i, linea, u);
    }
    if (h) { nada(0, y, ancho, true); ultimo[0] = -9; }
    if (y % 256 === 255) await pausa();
  }
  if (h) return salida;
  for (let x = 0; x < ancho; x++) nada(x, x, alto, true);
  const orden = Array.from({ length: salida.length / 3 }, (_, i) => i * 3).sort((i, j) => salida[i]! - salida[j]! || salida[i + 1]! - salida[j + 1]!);
  return orden.flatMap((i) => [salida[i]!, salida[i + 1]!, salida[i + 2]!]);
}

/** Las hileras pegadas de filas vecinas son la misma línea, con su grueso y su inclinación. Lo muy grueso no es una línea. */
function juntar(c: number[], h: boolean, maximo: number): Recta[] {
  const n = c.length / 3, jefe = Int32Array.from({ length: n }, (_, i) => i);
  const raiz = (i: number): number => { while (jefe[i] !== i) { jefe[i] = jefe[jefe[i]!]!; i = jefe[i]!; } return i; };
  for (let ini = 0, antes = 0, antesFin = 0; ini < n;) {
    const linea = c[ini * 3]!;
    let fin = ini;
    while (fin < n && c[fin * 3] === linea) fin++;
    if (antesFin > antes && c[antes * 3] === linea - 1) for (let i = ini, j = antes; i < fin && j < antesFin;) {
      if (c[i * 3 + 1]! < c[j * 3 + 2]! && c[j * 3 + 1]! < c[i * 3 + 2]!) jefe[raiz(i)] = raiz(j);
      if (c[i * 3 + 2]! < c[j * 3 + 2]!) i++; else j++;
    }
    antes = ini; antesFin = fin; ini = fin;
  }
  interface Suma { a: number; b: number; s: number; su: number; sv: number; suu: number; suv: number; mayor: number; gordo: number }
  const grupos = new Map<number, Suma>();
  for (let i = 0; i < n; i++) {
    const v = c[i * 3]! + 0.5, a = c[i * 3 + 1]!, b = c[i * 3 + 2]!, u = (a + b) / 2, s = b - a, r = raiz(i);
    const g = grupos.get(r);
    if (!g) grupos.set(r, { a, b, s, su: s * u, sv: s * v, suu: s * u * u + s ** 3 / 12, suv: s * u * v, mayor: s, gordo: 0 });
    else { g.a = Math.min(g.a, a); g.b = Math.max(g.b, b); g.s += s; g.su += s * u; g.sv += s * v; g.suu += s * u * u + s ** 3 / 12; g.suv += s * u * v; g.mayor = Math.max(g.mayor, s); }
  }
  // El grueso se mide con las hileras largas: un punto o una letra pegada no engordan la línea.
  for (let i = 0; i < n; i++) { const s = c[i * 3 + 2]! - c[i * 3 + 1]!, g = grupos.get(raiz(i))!; if (s > g.mayor * 0.35) g.gordo += s; }
  const salida: Recta[] = [];
  for (const { a, b, s, su, sv, suu, suv, gordo } of grupos.values()) {
    const g = gordo / (b - a);
    if (g > maximo) continue;
    const m = Math.max(-0.2, Math.min(0.2, (suv - su * sv / s) / (suu - su * su / s)));
    salida.push({ h, a, b, c: sv / s + m * (a - su / s), m, g });
  }
  return salida;
}

/** Un cable dibujado con dos bordes y el centro blanco es una línea, no dos. */
function unirDobles(rectas: Recta[], junto: number): Recta[] {
  const orden = [...rectas].sort((p, q) => Number(p.h) - Number(q.h) || p.c - q.c), fuera = new Set<Recta>();
  for (let i = 0; i < orden.length; i++) {
    const p = orden[i]!;
    if (fuera.has(p)) continue;
    for (let j = i + 1; j < orden.length && orden[j]!.h === p.h && orden[j]!.c - p.c < 20; j++) {
      const q = orden[j]!, medio = (Math.max(p.a, q.a) + Math.min(p.b, q.b)) / 2, comun = Math.min(p.b, q.b) - Math.max(p.a, q.a);
      if (fuera.has(q) || comun < 0.8 * Math.max(largo(p), largo(q)) || Math.abs(centro(q, medio) - centro(p, medio)) - (p.g + q.g) / 2 > junto) continue;
      const afuera = Math.abs(centro(q, medio) - centro(p, medio)) + (p.g + q.g) / 2;
      Object.assign(p, { c: (centro(p, p.a) + centro(q, p.a)) / 2, a: p.a, b: Math.max(p.b, q.b), g: afuera });
      fuera.add(q);
    }
  }
  return orden.filter((r) => !fuera.has(r));
}

/** Un cable que pasa por debajo de otro más ancho, de borde oscuro y centro claro, se ve cortado justo ahí. Son dos pedazos del mismo. */
function unirCortadas(rectas: Recta[]): Recta[] {
  const fuera = new Set<Recta>(), parecidas = (p: Recta, q: Recta) => Math.abs(p.g - q.g) <= Math.max(1.5, Math.max(p.g, q.g) * 0.3);
  for (const h of [true, false]) {
    const inicios = rectas.filter((r) => r.h === h).sort((p, q) => p.c - q.c), anchas = rectas.filter((r) => r.h !== h && r.g > 4);
    if (!anchas.length) continue;
    const desde = (v: number): number => { let i = 0, j = inicios.length; while (i < j) { const m = (i + j) >> 1; if (inicios[m]!.c < v) i = m + 1; else j = m; } return i; };
    for (const p of [...inicios].sort((m, n) => m.a - n.a)) while (!fuera.has(p)) {
      const v = centro(p, p.b), roce = Math.max(1.5, p.g * 0.2);
      let q: Recta | undefined;
      for (let i = desde(v - roce - 1); i < inicios.length && inicios[i]!.c <= v + roce + 1 && !q; i++) {
        const o = inicios[i]!, hueco = o.a - p.b;
        if (o !== p && !fuera.has(o) && hueco > 0 && hueco < 20 && parecidas(p, o) && Math.abs(o.c - centro(p, o.a)) <= roce && anchas.some((k) => v > k.a && v < k.b && Math.abs(centro(k, v) - (p.b + o.a) / 2) <= (k.g - hueco) / 2 + 1)) q = o;
      }
      if (!q) break;
      const fin = centro(q, q.b);
      p.m = (fin - p.c) / (q.b - p.a); p.b = q.b;
      fuera.add(q);
    }
  }
  return fuera.size ? rectas.filter((r) => !fuera.has(r)) : rectas;
}

const tintaEn = (tinta: Uint8Array, ancho: number, alto: number) => (px: number, py: number): boolean => { const i = Math.round(px - 0.5), j = Math.round(py - 0.5); return i >= 0 && j >= 0 && i < ancho && j < alto && tinta[j * ancho + i] === 1; };
/** Alto de una letra en una hoja de este tamaño. */
const letraDe = (lado: number): number => Math.max(12, lado / 100);

/** Cuatro rectas que se tocan justo en las puntas: el borde de una pieza. Con esquinas redondeadas también vale. */
function buscarCajas(rectas: Recta[], minimo: number, grueso: number, ancho: number, alto: number, lado: number): Caja[] {
  const cerca = Math.max(8, grueso * 5), casillas = new Map<number, [Recta, 'a' | 'b'][]>(), clave = (x: number, y: number) => Math.floor(x / 32) * 4096 + Math.floor(y / 32);
  for (const r of rectas) if (!r.h) for (const p of ['a', 'b'] as const) { const [x, y] = en(r, r[p]), k = clave(x, y); casillas.set(k, [...(casillas.get(k) ?? []), [r, p]]); }
  const paradas = (x: number, y: number, punta: 'a' | 'b'): Recta[] => [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((j) => casillas.get(clave(x + i * 32, y + j * 32)) ?? []))
    .filter(([r, p]) => p === punta && Math.hypot(en(r, r[p])[0] - x, en(r, r[p])[1] - y) <= cerca).map(([r]) => r);
  // Más chico que esto puede ser una letra.
  const acostadas = rectas.filter((r) => r.h), cajas: Caja[] = [], chico = Math.max(minimo * 2.5, lado / 90);
  for (const arriba of acostadas) {
    if (largo(arriba) < chico) continue;
    const izq = paradas(...en(arriba, arriba.a), 'a'), der = paradas(...en(arriba, arriba.b), 'a');
    if (!izq.length || !der.length) continue;
    const abajo = acostadas.find((r) => r.c > arriba.c + chico && Math.abs(r.a - arriba.a) <= cerca * 2 && Math.abs(r.b - arriba.b) <= cerca * 2
      && izq.some((i) => Math.hypot(centro(i, i.b) - r.a, i.b - r.c) <= cerca) && der.some((d) => Math.hypot(centro(d, d.b) - r.b, d.b - centro(r, r.b)) <= cerca));
    // Una barra puede ir de lado a lado. Si además es alta, es el marco de la hoja.
    if (!abajo || (abajo.c - arriba.c > alto * 0.6 && largo(arriba) > ancho * 0.6)) continue;
    const x = Math.min(arriba.a, abajo.a), y = arriba.c;
    cajas.push({ x, y, ancho: Math.max(arriba.b, abajo.b) - x, alto: abajo.c - y });
  }
  return cajas;
}

/** Cuán claro es el papel alrededor de cada parte de la hoja, aunque ahí lo tape una pieza oscura. Un valor cada 128 píxeles. */
function papelCerca(papel: Uint8Array, columnas: number): { ancho: number; valor: Uint8Array } {
  const filas = papel.length / columnas, ancho = Math.ceil(columnas / 4), valor = new Uint8Array(ancho * Math.ceil(filas / 4)), junto = new Uint8Array(400);
  for (let j = 0, o = 0; j * 4 < filas; j++) for (let i = 0; i < ancho; i++, o++) {
    let n = 0;
    for (let y = Math.max(0, j * 4 - 8); y < Math.min(filas, j * 4 + 12); y++) for (let x = Math.max(0, i * 4 - 8); x < Math.min(columnas, i * 4 + 12); x++) junto[n++] = papel[y * columnas + x]!;
    valor[o] = junto.subarray(0, n).sort()[Math.floor(n * 0.8)]!;
  }
  return { ancho, valor };
}

/**
 * Las piezas pintadas de un color: un bloque, un fusible, un redondel. En la hoja a la mitad de tamaño se marca lo que no tiene nada de papel,
 * se tapan las letras blancas de adentro, y de eso vale lo que es ancho para los dos lados: un cable y una letra no llegan.
 */
function buscarLlenas(claro: Uint8Array, cols: number, cerca: ReturnType<typeof papelCerca>, grueso: number, ancho: number, letra: number, rotulos: Rotulo[]): (Caja & { macizo: boolean; oscura: boolean })[] {
  const filas = claro.length / cols, oscuro = new Uint8Array(claro.length);
  for (let j = 0, o = 0; j < filas; j++) for (let i = 0, c = (j >> 6) * cerca.ancho; i < cols; i++, o++) if (claro[o]! < cerca.valor[c + (i >> 6)]! * 0.86) oscuro[o] = 1;
  taparLetras(oscuro, cols, Math.ceil(letra), Math.max(2, Math.round(letra * 0.27)));
  // Un renglón apretado no deja ver la pieza entre letra y letra. Si el texto ya se conoce y tiene pieza alrededor, se tapa entero. En un fusible
  // chico el borde está pegado a las letras: si a dos cuadritos ya no hay pieza, se mira a uno.
  const tapados = new Set<Rotulo>();
  for (const m of [2, 1]) for (const k of rotulos) {
    if (tapados.has(k)) continue;
    const x0 = Math.max(0, (k.x >> 1) - m), x1 = Math.min(cols - 1, ((k.x + k.ancho) >> 1) + m), y0 = Math.max(0, (k.y >> 1) - m), y1 = Math.min(filas - 1, ((k.y + k.alto) >> 1) + m);
    const lado = (desde: number, paso: number, n: number) => { let si = 0; for (let i = 0, o = desde; i < n; i++, o += paso) si += oscuro[o] ? 1 : 0; return si / n; };
    const lados = [lado(y0 * cols + x0, 1, x1 - x0 + 1), lado(y1 * cols + x0, 1, x1 - x0 + 1), lado(y0 * cols + x0, cols, y1 - y0 + 1), lado(y0 * cols + x1, cols, y1 - y0 + 1)].sort((a, b) => a - b);
    if (!(lados[1]! > 0.7 && lados[0]! > 0.2)) continue;
    tapados.add(k);
    const q = m === 1 ? 1 : 0;
    for (let j = y0 + q; j <= y1 - q; j++) for (let o = j * cols + x0 + q; o <= j * cols + x1 - q; o++) if (!oscuro[o]) oscuro[o] = 2;
  }
  const p = Math.max(2, Math.floor((grueso + 1) / 4) + 1), w = Math.floor(cols / p), h = Math.floor(filas / p), entero = new Uint8Array(w * h).fill(1), firme = new Uint8Array(w * h), pintado = new Uint16Array(w * h), tono = new Float32Array(w * h);
  for (let j = 0; j < h * p; j++) for (let i = 0, o = j * cols, c = Math.floor(j / p) * w; i < w * p; i++, o++) { const q = c + Math.floor(i / p); if (!oscuro[o]) entero[q] = 0; else if (oscuro[o] === 1) { pintado[q]!++; tono[q]! += claro[o]! / cerca.valor[(j >> 6) * cerca.ancho + (i >> 6)]!; } }
  for (let j = 0; j < h - 1; j++) for (let i = 0, o = j * w; i < w - 1; i++, o++) if (entero[o]! & entero[o + 1]! & entero[o + w]! & entero[o + w + 1]!) firme[o] = firme[o + 1] = firme[o + w] = firme[o + w + 1] = 1;
  const partes: (Caja & { lleno: number; color: number; tono: number; borde: number })[] = [], pila: number[] = [], brotes: number[] = [];
  for (let s = 0; s < firme.length || brotes.length;) {
    const brote = brotes.length ? brotes.pop()! : s++;
    if (firme[brote] !== 1) continue;
    const celdas: number[] = [];
    let [izq, der, arr, aba] = [w, 0, h, 0];
    pila.push(brote); firme[brote] = 2;
    while (pila.length) {
      const o = pila.pop()!, x = o % w, y = (o - x) / w;
      celdas.push(o); izq = Math.min(izq, x); der = Math.max(der, x); arr = Math.min(arr, y); aba = Math.max(aba, y);
      for (const q of [x > 0 ? o - 1 : -1, x < w - 1 ? o + 1 : -1, o - w, o + w]) if (q >= 0 && q < firme.length && firme[q] === 1) { firme[q] = 2; pila.push(q); }
    }
    // Si algo le sobresale de un solo lugar, no es parte de ella: se recorta, y lo que sobra se mira aparte.
    const entran = (o: number, m = 0) => { const x = o % w, y = (o - x) / w; return x >= izq - m && x <= der + m && y >= arr - m && y <= aba + m; };
    for (let antes = -1; antes !== (der - izq) * h + aba - arr;) {
      antes = (der - izq) * h + aba - arr;
      const columna = new Int32Array(der - izq + 1), fila = new Int32Array(aba - arr + 1), [x0, y0] = [izq, arr], pocas = (n: number, de: number) => n < de * 0.35;
      for (const o of celdas) if (entran(o)) { columna[o % w - x0]!++; fila[Math.floor(o / w) - y0]!++; }
      while (izq < der && pocas(columna[izq - x0]!, aba - arr + 1)) izq++;
      while (izq < der && pocas(columna[der - x0]!, aba - arr + 1)) der--;
      while (arr < aba && pocas(fila[arr - y0]!, der - izq + 1)) arr++;
      while (arr < aba && pocas(fila[aba - y0]!, der - izq + 1)) aba--;
    }
    const suyas = celdas.filter((o) => entran(o));
    if (!suyas.length) continue;
    if (suyas.length < celdas.length) for (const o of celdas) if (!entran(o, 1)) { firme[o] = 1; brotes.push(o); }
    // Un enrejado de cables que se cruzan tiene más papel que tinta.
    let color = 0, suma = 0;
    for (const o of suyas) { color += pintado[o]!; suma += tono[o]!; }
    suma /= color; color /= suyas.length * p * p;
    if (color < 0.6) continue;
    // Los cuadros dan una medida gruesa: cada lado se corre mientras siga habiendo pieza.
    let [x0, x1, y0, y1] = [izq * p, der * p + p - 1, arr * p, aba * p + p - 1];
    const hayEn = (desde: number, paso: number, veces: number): boolean => { let si = 0; for (let k = 0, o = desde; k < veces; k++, o += paso) si += oscuro[o] ? 1 : 0; return si > veces * 0.35; };
    for (let k = 0; k < p * 2; k++) {
      if (x0 > 0 && hayEn(y0 * cols + x0 - 1, cols, y1 - y0 + 1)) x0--;
      if (x1 < cols - 1 && hayEn(y0 * cols + x1 + 1, cols, y1 - y0 + 1)) x1++;
      if (y0 > 0 && hayEn((y0 - 1) * cols + x0, 1, x1 - x0 + 1)) y0--;
      if (y1 < filas - 1 && hayEn((y1 + 1) * cols + x0, 1, x1 - x0 + 1)) y1++;
    }
    // Cuánto ocupa de su cuadro, de punta a punta de cada fila y de cada columna: los círculos blancos de adentro no cuentan como
    // faltante. Pero más de la mitad tiene que ser pintura: si no, es un marco o varias piezas enganchadas.
    const W = x1 - x0 + 1, H = y1 - y0 + 1, arriba = new Int32Array(W).fill(-1), abajo = new Int32Array(W);
    let porFilas = 0, porColumnas = 0, pintura = 0;
    for (let j = 0; j < H; j++) { let a = -1, b = 0; for (let i = 0, o = (y0 + j) * cols + x0; i < W; i++, o++) if (oscuro[o]) { pintura++; if (a < 0) a = i; b = i; if (arriba[i]! < 0) arriba[i] = j; abajo[i] = j; } if (a >= 0) porFilas += b - a + 1; }
    for (let i = 0; i < W; i++) if (arriba[i]! >= 0) porColumnas += abajo[i]! - arriba[i]! + 1;
    // Cuánto de su contorno está pintado de verdad: una palabra en letra gruesa parece un bloque, pero su contorno está cortado.
    let borde = 0;
    for (let i = x0; i <= x1; i++) for (const j of [y0, y1]) if (oscuro[j * cols + i] === 1) borde++;
    for (let j = y0; j <= y1; j++) for (const i of [x0, x1]) if (oscuro[j * cols + i] === 1) borde++;
    partes.push({ x: x0 * 2, y: y0 * 2, ancho: W * 2, alto: H * 2, lleno: Math.min(porFilas, porColumnas, pintura * 1.3) / (W * H), color, tono: suma, borde: borde / (W + H) / 2 });
  }
  // Las letras pueden partir una pieza en dos que se tocan. Y una raya blanca de lado a lado, como la de un interruptor, en dos tiras demasiado finas.
  const igual = (a0: number, a1: number, b0: number, b1: number) => Math.abs(a0 - b0) <= 6 && Math.abs(a1 - b1) <= 6, junto = (hueco: number, fina: number) => hueco <= 0 || (fina < letra * 1.3 && hueco <= letra * 0.6);
  for (let i = 0; i < partes.length; i++) for (let j = i + 1; j < partes.length; j++) {
    const a = partes[i]!, b = partes[j]!, hx = Math.max(a.x, b.x) - Math.min(a.x + a.ancho, b.x + b.ancho), hy = Math.max(a.y, b.y) - Math.min(a.y + a.alto, b.y + b.alto);
    if (!(igual(a.x, a.x + a.ancho, b.x, b.x + b.ancho) && junto(hy, Math.min(a.alto, b.alto))) && !(igual(a.y, a.y + a.alto, b.y, b.y + b.alto) && junto(hx, Math.min(a.ancho, b.ancho)))) continue;
    const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), k = { x, y, ancho: Math.max(a.x + a.ancho, b.x + b.ancho) - x, alto: Math.max(a.y + a.alto, b.y + b.alto) - y };
    partes[i] = { ...k, color: Math.min(a.color, b.color), tono: Math.max(a.tono, b.tono), borde: Math.min(a.borde, b.borde), lleno: (a.lleno * a.ancho * a.alto + b.lleno * b.ancho * b.alto) / (k.ancho * k.alto) }; partes.splice(j, 1); j = i;
  }
  // Un redondel llena tres cuartos de su cuadro y una flecha la mitad. Lo más chico es un punto de unión, salvo que sea largo, como un fusible:
  // ese puede ser apenas más alto que una letra. En una hoja con dos columnas la letra mide la mitad de lo que dice el ancho: mandan los textos.
  // Lo que va de lado a lado es el encabezado de la hoja.
  const altos = rotulos.filter((k) => k.corta && k.ancho > k.alto).map((k) => k.alto).sort((a, b) => a - b), escrita = altos.length > 3 ? altos[altos.length >> 1]! * 1.3 : letra;
  // Lo que lleva su nombre adentro, como un fusible, es una pieza aunque el borde haya quedado un poco cortado o las letras ocupen casi todo.
  const conNombre = (k: (typeof partes)[number]) => k.borde > 0.7 && [...tapados].some((t) => t.x > k.x - 4 && t.y > k.y - 4 && t.x + t.ancho < k.x + k.ancho + 4 && t.y + t.alto < k.y + k.alto + 4 && t.ancho * t.alto > k.ancho * k.alto * 0.2);
  const chica = (k: (typeof partes)[number]) => (Math.max(k.ancho, k.alto) > Math.min(k.ancho, k.alto) * 1.8 && (k.borde > 0.85 || conNombre(k)) ? Math.min(letra, Math.max(12, escrita)) * 0.7 : letra * 0.9);
  return partes.filter((k) => k.lleno > 0.68 && Math.min(k.ancho, k.alto) > chica(k) && k.ancho < ancho * 0.9).map((k) => ({ x: k.x, y: k.y, ancho: k.ancho, alto: k.alto, macizo: k.color > 0.85 || conNombre(k), oscura: k.tono < 0.7 }));
}

/**
 * El recuadro pintado de un texto que ya se conoce: un fusible con el borde tan pegado a las letras que a la mitad de tamaño no se ve. Tiene pintado
 * el fondo y los cuatro costados, y enseguida hay papel. A una palabra en letra gruesa le faltan los costados, y una ficha o un título siguen de largo.
 */
function recuadroDe(k: Caja, hay: (x: number, y: number) => boolean, letra: number): Caja | null {
  const h = k.ancho > k.alto, pinta = (u: number, v: number): boolean => hay(...(h ? [u + 0.5, v + 0.5] : [v + 0.5, u + 0.5]) as Coord);
  const [u0, u1, v0, v1] = (h ? [k.x, k.x + k.ancho, k.y, k.y + k.alto] : [k.y, k.y + k.alto, k.x, k.x + k.ancho]).map(Math.round) as [number, number, number, number];
  const fila = (v: number): number => { let n = 0; for (let u = u0; u < u1; u++) if (pinta(u, v)) n++; return n / (u1 - u0); };
  let pintado = 0;
  for (let v = v0; v < v1; v++) pintado += fila(v);
  if (!(pintado / (v1 - v0) > 0.55)) return null;
  // Arriba y abajo: lo último pintado de punta a punta antes del papel. El texto medido puede pasarse un poco del recuadro.
  const borde = (desde: number, s: 1 | -1): number | null => {
    let ultimo: number | null = null;
    for (let d = -3; d <= letra * 1.5; d++) { const p = fila(desde + s * d); if (p > 0.85) ultimo = desde + s * d; else if (p < 0.4 && d > 0) return ultimo; }
    return null;
  };
  const arriba = borde(v0, -1), abajo = borde(v1 - 1, 1);
  if (arriba === null || abajo === null) return null;
  // A los costados, hasta donde siguen esos dos bordes: el texto leído puede ser solo la mitad, y el cable que sale del medio no los toca.
  const costado = (desde: number, s: 1 | -1): number | null => {
    let ultimo: number | null = null;
    for (let d = -3; d <= letra * 3; d++) { const u = desde + s * d; if ((pinta(u, arriba) || pinta(u, arriba + 1)) && (pinta(u, abajo) || pinta(u, abajo - 1))) ultimo = u; else if (d > 0 && ultimo !== null && (u - ultimo) * s > 1) return ultimo; }
    return null;
  };
  const izq = costado(u0, -1), der = costado(u1 - 1, 1);
  if (izq === null || der === null) return null;
  const c = h ? { x: izq, y: arriba, ancho: der - izq + 1, alto: abajo - arriba + 1 } : { x: arriba, y: izq, ancho: abajo - arriba + 1, alto: der - izq + 1 };
  return esPunto(c, hay, letra) ? null : c;
}

/**
 * Un círculo lleno, parejo para todos lados y con papel alrededor. Se mira en diagonal: por ahí no sale ninguna línea. Dos líneas que se cruzan
 * sin punto, por borrosas que estén, dejan una estrella: justo en diagonal es donde menos tinta tienen.
 */
function redondel(hay: (x: number, y: number) => boolean, [x, y]: Coord, desde: number, hasta: number, letra: number): boolean {
  const borde = (grados: number): number => { const a = Math.cos(grados * Math.PI / 180), b = Math.sin(grados * Math.PI / 180); let d = 0; while (d < letra && hay(x + a * d, y + b * d)) d += 0.25; return d; };
  const medio = (l: number[]): number => l.reduce((s, r) => s + r, 0) / l.length;
  for (let veces = 0; veces < 2; veces++) { const p = (borde(45) - borde(225)) / 2, q = (borde(135) - borde(315)) / 2; x += (p - q) / Math.SQRT2; y += (p + q) / Math.SQRT2; }
  const lados = [0, 90, 180, 270].flatMap((c) => [35, 45, 55].map((a) => c + a)), radios = lados.map(borde), R = medio(radios);
  if (R < desde || R > hasta || radios.some((r) => Math.abs(r - R) > Math.max(0.8, R * 0.12)) || Math.abs(medio(radios.filter((_, i) => i % 3 === 1)) / R - 1) > 0.06) return false;
  return lados.every((l, i) => [1, 1.75].every((d) => !hay(x + Math.cos(l * Math.PI / 180) * (radios[i]! + d), y + Math.sin(l * Math.PI / 180) * (radios[i]! + d))));
}

/** Un punto de unión se puede leer como si fuera una letra. Ahí no hay ningún texto, ni una pieza. */
const esPunto = (k: Caja, hay: (x: number, y: number) => boolean, letra: number): boolean => Math.max(k.ancho, k.alto) < letra * 1.3 && redondel(hay, [k.x + k.ancho / 2, k.y + k.alto / 2], 3.5, letra * 0.7, letra);

/** Tapa lo claro que tiene pieza a los cuatro lados, cerca, y es fino: las letras y los dibujitos blancos de adentro de una pieza. */
function taparLetras(oscuro: Uint8Array, cols: number, corto: number, fino: number): void {
  const filas = oscuro.length / cols, marca = new Uint8Array(oscuro.length), ultimo = new Int32Array(cols).fill(-1e6);
  for (let j = 0, o = 0; j < filas; j++) for (let i = 0, antes = -1e6; i < cols; i++, o++) {
    if (!oscuro[o]) continue;
    const dx = i - antes - 1, dy = j - ultimo[i]! - 1;
    if (dx > 0 && dx <= corto) for (let k = 1; k <= dx; k++) marca[o - k]! |= dx <= fino ? 5 : 1;
    if (dy > 0 && dy <= corto) for (let k = 1; k <= dy; k++) marca[o - k * cols]! |= dy <= fino ? 6 : 2;
    antes = i; ultimo[i] = j;
  }
  for (let o = 0; o < marca.length; o++) if (marca[o] === 7) oscuro[o] = 2;
}

/**
 * El símbolo de masa, en la punta de una línea: una raya cruzada y otras cada vez más cortas. Devuelve dónde está la primera. En una imagen
 * chica las rayas se pegan y queda una escalera. Una flecha también se afina, pero de a poco y no de a escalones.
 */
function masaDe(hay: (x: number, y: number) => boolean, letra: number, puntos: Punto[], r: Recta, cual: 'a' | 'b'): number | null {
  const s = cual === 'a' ? -1 : 1, lejos = letra * 2.5, tinta = (u: number, v: number) => { const c = centro(r, u) + v; return r.h ? hay(u, c) : hay(c, u); };
  interface Escalon { u: number; fin: number; alto: number; ultimo: number; arriba: number; abajo: number }
  const escalones: Escalon[] = [], altos = new Map<number, number>();
  let uno: Escalon | null = null;
  const cerrar = () => { if (uno && Math.abs(uno.fin - uno.u) >= 1) escalones.push(uno); uno = null; };
  for (let q = r[cual] - s * Math.min(letra * 3, largo(r)), fin = r[cual] + s * lejos; (fin - q) * s > 0; q += s) {
    let arriba = 0, abajo = 0;
    // Un punto de unión grande también se va achicando desde su centro: lo que está adentro de uno no cuenta.
    const [x, y] = en(r, q), libre = !puntos.some((k) => Math.hypot(k.x - x, k.y - y) < k.r + 2);
    if (libre && tinta(q, 0)) { while (arriba < lejos && tinta(q, -arriba - 1)) arriba++; while (abajo < lejos && tinta(q, abajo + 1)) abajo++; }
    const alto = arriba + abajo + 1; altos.set(q, alto);
    // Una raya del símbolo es corta y pareja. Si sigue y sigue para un lado, es otra línea que cruza.
    if (alto <= r.g + 2 || arriba + abajo >= lejos || Math.abs(arriba - abajo) > Math.max(3, alto * 0.3)) { cerrar(); continue; }
    if (uno && Math.abs(alto - uno.alto) <= 2) { Object.assign(uno, { fin: q, ultimo: alto, arriba: Math.max(uno.arriba, arriba), abajo: Math.max(uno.abajo, abajo) }); continue; }
    cerrar(); uno = { u: q, fin: q, alto, ultimo: alto, arriba, abajo };
  }
  cerrar();
  // A los costados de sus rayas hay papel. El borde de un pin pintado también puede quedar como una escalera, pero ahí sigue lo pintado.
  const suelta = (e: Escalon, l: 1 | -1): boolean => { const u = Math.round((e.u + e.fin) / 2); for (let d = 2; d <= Math.max(4, letra * 0.35); d++) if (tinta(u, l * ((l < 0 ? e.arriba : e.abajo) + d))) return false; return true; };
  // Se llega por el cable pelado, y la primera raya sale de golpe. Un redondel pintado crece de a poco antes de achicarse.
  const altoEn = (u: number) => altos.get(u) ?? Infinity, cable = (u: number): boolean => [1, 2, 3].some((d) => altoEn(u - s * d) <= r.g + 2);
  const deGolpe = (e: Escalon): boolean => {
    if (cable(e.u)) return true;
    // La primera raya puede tocar a la del símbolo vecino y no contar como raya: se mira desde ella.
    const alta = (u: number) => altoEn(u) >= e.alto * 1.2, d = [1, 2, 3].find((k) => alta(e.u - s * k)); if (!d) return false;
    let u = e.u - s * d; for (let n = 0; n < letra * 0.6 && alta(u - s); n++) u -= s;
    return cable(u);
  };
  const baja = (a: Escalon, b: Escalon) => b.alto <= a.alto * 0.85 && a.ultimo - b.alto >= 3 && Math.abs(b.u - a.fin) <= letra * 0.6;
  for (let i = 0; i + 2 < escalones.length; i++) {
    const [a, b, c, otra] = [escalones[i]!, escalones[i + 1]!, escalones[i + 2]!, escalones[i + 3]], d1 = Math.abs(b.u - a.u), d2 = Math.abs(c.u - b.u);
    if (a.alto < letra || a.alto < r.g * 3 || !baja(a, b) || !baja(b, c) || Math.max(d1, d2) > Math.min(d1, d2) * 2 + 1) continue;
    // Las rayas van pegadas: con más distancia son la marca de un conector y las letras que siguen.
    if (Math.max(d1, d2) > a.alto * 0.35 || !deGolpe(a)) continue;
    const arriba = suelta(b, -1) && suelta(c, -1), abajo = suelta(b, 1) && suelta(c, 1);
    // Con cuatro rayas ya no hay duda, aunque de un lado haya algo cerca.
    if ((arriba && abajo) || ((arriba || abajo) && otra && baja(c, otra))) return a.u;
  }
  return null;
}

// ---------------------------------------------------------------- 2. Seguir

/** Con más rectas que esto no es un cable: algo se unió de más. */
const DEMASIADAS = 60;

/** Dónde corta a una recta un rectángulo, o null si no pasa por él. */
function cruza(r: Recta, k: Caja, holgura: number): [number, number] | null {
  const [u0, u1, v0, v1] = r.h ? [k.x, k.x + k.ancho, k.y, k.y + k.alto] : [k.y, k.y + k.alto, k.x, k.x + k.ancho];
  const v = centro(r, Math.max(r.a, Math.min(r.b, (u0 + u1) / 2)));
  return v > v0 - holgura && v < v1 + holgura && r.b > u0 && r.a < u1 ? [u0, u1] : null;
}
const lejosDe = (k: Caja, x: number, y: number): number => Math.hypot(Math.max(k.x - x, 0, x - k.x - k.ancho), Math.max(k.y - y, 0, y - k.y - k.alto));

export function seguirLinea(t: Trazos, marcadas: ZonaPx[], x: number, y: number, radio: number): Seguida | null {
  const { rectas, cajas, pintadas, puntos, bordes, tinta, ancho, alto, grueso, minimo, lado, rotulos } = t;
  // Alto de una letra y largo del hueco que deja el texto de un cable. Más grande que eso ya es un símbolo.
  const letra = letraDe(lado), corte = Math.max(24, grueso * 30, lado / 22);
  const hay = tintaEn(tinta, ancho, alto), masaEn = (r: Recta, cual: 'a' | 'b') => masaDe(hay, letra, puntos, r, cual);
  const enZona = (p: Coord, holgura = 0) => zonas.find((z) => lejosDe(z, ...p) <= holgura);

  const zonas = marcadas.map((z) => aSuBorde(z, cajas));

  /**
   * Un punto de unión es un redondel lleno: tapa las cuatro esquinas del cruce. Sin punto quedan blancas, apenas redondeadas si la hoja
   * está escaneada. Se mide cuánta tinta hay en diagonal desde el centro, más allá del grueso de las líneas. El límite sale de medir
   * 6.000 cruces en diagramas de prueba, con líneas de 2 a 11 píxeles: sin punto nunca pasó de 1,3 píxeles, y con punto nunca bajó de 1,6.
   * Alrededor del punto solo puede haber líneas: si hay más tinta, es una letra que cayó encima. Salvo que sea un redondel y termine en papel: ahí
   * lo que hay cerca es el texto del cable o un fusible, que en una hoja apretada quedan a tres o cuatro píxeles.
   */
  const conPunto = (p: Coord, uno: Recta, otro: Recta, alLado?: Caja): boolean => {
    if (puntos.some((k) => Math.hypot(k.x - p[0], k.y - p[1]) < k.r / 2)) return true;
    const g = Math.max(uno.g, otro.g), alcanza = Math.min(0.4 + g * 0.3, 0.9 + g * 0.12), tope = g * 2.5 + 4;
    let mejor = 0, radio = 0, medio = p;
    for (const ox of [0, -1, 1]) for (const oy of [0, -1, 1]) {
      let suma = 0, menor = tope, mayor = 0;
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        let d = 0;
        while (d < tope && hay(p[0] + ox + sx * d, p[1] + oy + sy * d)) d += 0.5;
        const pasa = d - 0.5 - g / 2;
        suma += pasa; menor = Math.min(menor, pasa); mayor = Math.max(mayor, d);
      }
      if (mayor < tope && menor >= alcanza / 2 && suma / 4 > mejor) { mejor = suma / 4; radio = mayor * Math.SQRT2; medio = [p[0] + ox, p[1] + oy]; }
    }
    // Si las líneas son gruesas y la hoja está borrosa, la estrella que deja un cruce sin punto es casi un círculo, pero chico.
    const esRedondel = (): boolean => redondel(hay, medio, Math.max(g / 2 + 2.1, g * 1.1 + 0.3), g * 2.5 + 1, letra);
    if (mejor < alcanza) return esRedondel() && suyo(p, medio, uno, otro);
    const R = radio + g / 2 + 2;
    let afuera = 0;
    for (let i = 0; i < 48; i++) {
      const x = Math.cos(i / 24 * Math.PI) * R, y = Math.sin(i / 24 * Math.PI) * R;
      if (Math.min(Math.abs(x), Math.abs(y)) > g / 2 + 2 && hay(medio[0] + x, medio[1] + y) && !(alLado && lejosDe(alLado, medio[0] + x, medio[1] + y) < 2)) afuera++;
    }
    return (afuera <= 3 || esRedondel()) && suyo(p, medio, uno, otro);
  };
  /**
   * Si el punto es de este cruce. Un cable que pasa pegado al punto de otros dos lo toca, pero no le llega al centro. El centro es el del círculo más
   * grande que entra: en un punto de verdad, el cruce está cerca. Si está algo corrido y otra línea le pasa más por el medio, el punto es de esa.
   */
  function suyo(p: Coord, medio: Coord, uno: Recta, otro: Recta): boolean {
    const g = Math.max(uno.g, otro.g), tope = g * 3 + 4;
    const borde = (a: number, b: number, n: number): number => { const c = Math.cos(n * Math.PI / 8), s = Math.sin(n * Math.PI / 8); let d = 0; while (d < tope && hay(a + c * d, b + s * d)) d += 0.5; return d; };
    const parejo = (q: Coord): boolean => { const esquinas = [2, 6, 10, 14].map((n) => borde(...q, n)); return Math.max(...esquinas) - Math.min(...esquinas) <= 1.5; };
    if (parejo(p) && parejo(medio)) return true;
    let R = 0, lejos = 0, x = p[0], y = p[1];
    for (let i = -tope; i <= tope; i++) for (let j = -tope; j <= tope; j++) {
      const d = Math.hypot(i, j);
      let menor = tope;
      for (let n = 0; n < 16 && menor >= R; n++) menor = Math.min(menor, borde(p[0] + i, p[1] + j, n));
      if (d <= menor + g / 2 + 1 && (menor > R || (menor === R && d < lejos))) { R = menor; lejos = d; x = p[0] + i; y = p[1] + j; }
    }
    if (lejos <= Math.max(1, R * 0.4)) return true;
    if (lejos > R * 0.6) return false;
    const corrida = (r: Recta): number => { const [u, v] = r.h ? [x, y] : [y, x]; return u < r.a - alcance(r.g) || u > r.b + alcance(r.g) ? Infinity : Math.abs(centro(r, u) - v); };
    const r = corrida(uno) > corrida(otro) ? uno : otro;
    return !rectas.some((o) => o.h === r.h && corrida(o) + 1 < corrida(r));
  }
  /** Una recta que termina en un punto de unión se pasa del cruce lo que mide el punto. Hasta ahí sigue siendo su punta. */
  const alcance = (g: number): number => Math.max(g, grueso) * 2 + 3;
  /** Cómo se encuentran dos rectas perpendiculares: en qué parte de cada una. */
  const encuentro = (r: Recta, o: Recta): { p: Coord; u: number; w: number; enR: 'punta' | 'medio'; enO: 'punta' | 'medio' } | null => {
    const u = o.c + o.m * (r.c - o.a), w = centro(r, u), roce = (r.g + o.g) / 2 + 2;
    if (u < r.a - roce || u > r.b + roce || w < o.a - roce || w > o.b + roce) return null;
    const punta = (s: Recta, q: number, g: number) => (Math.min(q - s.a, s.b - q) < alcance(g) ? 'punta' : 'medio');
    return { p: r.h ? [u, w] : [w, u], u, w, enR: punta(r, u, o.g), enO: punta(o, w, r.g) };
  };
  const perpendiculares = (r: Recta) => rectas.flatMap((o) => { if (o.h === r.h) return []; const e = encuentro(r, o); return e ? [{ o, ...e }] : []; });
  /**
   * Una línea que termina justo en el medio de otra está unida aunque no tenga punto: un cable no puede acabar contra otro. Pero el costado
   * de un símbolo que no se reconoció se ve igual. Por eso la otra tiene que ser un cable: de un grueso parecido, y con una punta que dobla
   * hacia el mismo lado, llega a una pieza, sigue en un texto o termina a su vez en otra línea. Y la que termina tiene que venir de algún
   * lado: el anillo que dibuja un cable blindado también acaba contra los cables que encierra, pero con las dos puntas, y no los une.
   */
  const enT = (pata: Recta, cual: 'a' | 'b', lomo: Recta): boolean => {
    const corta = largo(pata) < minimo * 2 || deLetras(pata);
    if (bordes.has(pata) || bordes.has(lomo) || largo(lomo) < minimo * 2 || (corta && !textoAdelante(pata, cual === 'a' ? 'b' : 'a', rotulos)?.corta) || Math.abs(pata.g - lomo.g) > Math.max(1.5, Math.max(pata.g, lomo.g) * 0.4)) return false;
    const s = cual === 'a' ? -1 : 1, v = centro(pata, pata[cual]), u = centro(lomo, v), medio = (o: Recta) => Math.abs(centro(o, u) - v) < Math.max(3, grueso);
    const lugar = (d: number, w: number) => hay(...(pata.h ? [u + s * d, v + w] : [v + w, u + s * d]) as Coord);
    // Si del otro lado asoma un tramo del mismo ancho, no termina acá: pasa de largo y se corta un poco después, como la malla de un cable
    // blindado. Un punto de unión asoma apenas, o es más ancho que la línea.
    const asoma = (pata[cual] - u) * s - lomo.g / 2, costado = pata.g / 2 + 1.5;
    if (asoma > Math.max(4, grueso * 1.5) && !(lugar((lomo.g + asoma) / 2, costado) && lugar((lomo.g + asoma) / 2, -costado))) return false;
    for (let q = pata[cual] - s; (u - q) * s > 0; q += s) if (!hay(...(pata.h ? [q, v] : [v, q]) as Coord)) return false;
    // Si del otro lado la línea sigue, aunque sea a rayitas, es un cruce. Una que ya dobló o se unió a otra cosa no viene de acá: su punta
    // está justo en esa otra, y no a unos píxeles, como cuando hay cables gruesos uno al lado del otro.
    // Si hay un texto, es el número de un pin: esto es el borde de una pieza.
    const suelta = (o: Recta, q: number) => !perpendiculares(o).some((e) => { const d = Math.abs(e.u - q); return e.o !== lomo && (d <= e.o.g / 2 + 2 || (d <= alcance(e.o.g) && conPunto(e.p, o, e.o))); });
    if (rectas.some((o) => o !== pata && o.h === pata.h && medio(o) && Math.abs((s > 0 ? o.a : o.b) - u) < letra * 1.5 && suelta(o, s > 0 ? o.a : o.b))) return false;
    // También se mira un poco a los costados: el medio puede caer justo entre dos letras de un texto que no se leyó. Lo que está pegado a la
    // otra línea es el borde de un punto de unión.
    for (const w of [0, letra * 0.25, -letra * 0.25]) {
      let fin = lomo.g / 2 + 1;
      while (fin < letra * 0.7 && lugar(fin, w)) fin++;
      // Tanta tinta seguida es un punto grande que está más allá, o una pieza: la línea llega hasta eso, y a la otra solo la cruza.
      if (!w && fin >= letra * 0.7) return false;
      for (let d = fin + (w ? 1 : 0); d < fin + letra * 0.6; d++) if (lugar(d, w)) { if ([0, pata.g / 2 + 3, -pata.g / 2 - 3].every((v) => lugar(d + 1, v))) break; return false; }
    }
    if (rotulos.some((k) => { const [u0, u1, v0, v1] = pata.h ? [k.x, k.x + k.ancho, k.y, k.y + k.alto] : [k.y, k.y + k.alto, k.x, k.x + k.ancho]; return v > v0 && v < v1 && (s > 0 ? u0 - u : u - u1) > -letra / 2 && (s > 0 ? u0 - u : u - u1) < letra * 1.2; })) return false;
    const destino = (o: Recta, q: 'a' | 'b') => Boolean(piezaAdelante(o, q) ?? textoAdelante(o, q, rotulos.filter((k) => k.corta))) || masaEn(o, q) !== null;
    // De una esquina, y no de un cable que sigue un poco más, hasta la pieza de al lado: así termina el anillo de un cable blindado.
    const otra = cual === 'a' ? 'b' : 'a', esquina = (e: ReturnType<typeof perpendiculares>[number]) => Math.min(e.w - e.o.a, e.o.b - e.w) - pata.g / 2 <= Math.max(4, grueso * 1.5);
    if (!destino(pata, otra) && !perpendiculares(pata).some((e) => e.o !== lomo && Math.abs(e.u - pata[otra]) <= alcance(e.o.g) && ((e.enO === 'punta' && esquina(e)) || conPunto(e.p, pata, e.o)))) return false;
    return (['a', 'b'] as const).some((q) => perpendiculares(lomo).some((e) => e.o !== pata && Math.abs(e.u - lomo[q]) <= alcance(e.o.g) && (e.enO === 'medio' || ((e.o.a + e.o.b) / 2 - u) * s < 0)) || destino(lomo, q));
  };
  const unidas = (r: Recta, e: ReturnType<typeof perpendiculares>[number]): boolean => conPunto(e.p, r, e.o) || (e.enO === 'punta' && enT(e.o, Math.abs(e.w - e.o.a) < Math.abs(e.w - e.o.b) ? 'a' : 'b', r));
  /** Si ese lugar está en el recuadro de una pieza y no en ella: adentro de una pieza está casi todo pintado, aunque tenga un número. */
  const enPapel = (k: Caja, [x, y]: Coord): boolean => {
    if (!pintadas.includes(k) || lejosDe(k, x, y) > 0) return false;
    let si = 0, n = 0;
    for (let v = Math.max(k.y, y - letra * 0.6); v < Math.min(k.y + k.alto, y + letra * 0.6); v++) for (let u = Math.max(k.x, x - letra * 0.6); u < Math.min(k.x + k.ancho, x + letra * 0.6); u++) { n++; if (hay(u, v)) si++; }
    return si < n * 0.65;
  };
  /** Una línea muy larga con muchas uniones es una barra: positivo, contacto o masa. Seguir por ahí encendería media hoja. */
  const esBarra = (r: Recta): boolean => !vistas.has(r) && largo(r) > (r.h ? ancho : Math.min(alto, lado)) * 0.4 && perpendiculares(r).filter((e) => e.enR === 'medio' && unidas(r, e)).length > 3;

  // Si se tocó el texto que corta a un cable, es ese cable. Si no, la línea más cercana al dedo, sin contar lo que está adentro de una pieza ya marcada.
  // Un color escrito sobre un fondo pintado es el renglón de una tabla.
  let tocada: Recta | null = null, donde = 0, dist = radio;
  const enTabla = rotulos.some((k) => {
    if (!k.corta || lejosDe(k, x, y) > 2) return false;
    let si = 0, n = 0;
    for (let u = k.x; u < k.x + k.ancho; u += 2) for (const v of [k.y - 2, k.y + k.alto + 2]) { n++; if (hay(u, v)) si++; }
    return si > n * 0.6;
  });
  for (const k of rotulos) if (k.corta && lejosDe(k, x, y) <= 2) {
    for (const r of rectas) for (const cual of ['a', 'b'] as const) {
      // Primero la que va en el mismo sentido que el texto. Una que apenas lo toca de costado puede ser de otra cosa.
      const d = Math.abs(textoAdelante(r, cual, [k])?.falta ?? Infinity) + (r.h === k.ancho > k.alto ? 0 : letra);
      if (d < dist && !bordes.has(r)) { tocada = r; donde = r[cual]; dist = d; }
    }
    if (tocada) break;
    // Un cable tan corto que su texto lo tapa casi entero: se hace de cuenta que la línea pasa por el medio del texto.
    const h = k.ancho * 1.4 > k.alto, r: Recta = { h, a: h ? k.x : k.y, b: h ? k.x + k.ancho : k.y + k.alto, c: h ? k.y + k.alto * 0.6 : k.x + k.ancho / 2, m: 0, g: grueso };
    if (enTabla) break;
    // De cada lado puede asomar un pedacito de línea. Ese pedacito también dice a qué altura va.
    for (const [q, s] of [['a', -1], ['b', 1]] as const) for (let d = 1, ultimo = 0; d < letra * 1.5 && d - ultimo <= 3 && !cajas.some((c) => lejosDe(c, x, y) > 0 && lejosDe(c, ...en(r, r[q] + s)) === 0); d++) {
      const v = [0, 1, -1, 2, -2, 3, -3, 4].find((w) => (h ? hay(r[q] + s, r.c + w) : hay(r.c + w, r[q] + s)));
      if (v !== undefined) { ultimo = d; if (d < 4) r.c += v; }
      r[q] += s;
    }
    if ((['a', 'b'] as const).some((q) => piezaAdelante(r, q) ?? textoAdelante(r, q, rotulos.filter((o) => o !== k && o.corta)) ?? perpendiculares(r).some((e) => Math.abs(e.u - r[q]) <= alcance(e.o.g) && e.enO === 'punta'))) { tocada = r; donde = (r.a + r.b) / 2; break; }
  }
  if (!tocada && !enTabla) for (const r of rectas) {
    if (largo(r) < minimo * 1.5 || deLetras(r)) continue;
    // Si el dedo cayó en el texto de un cable, gana el cable y no el palito de una letra.
    const u = Math.max(r.a, Math.min(r.b, r.h ? x : y)), p = en(r, u), d = Math.hypot(p[0] - x, p[1] - y) + (largo(r) < letra * 1.2 ? letra * 0.8 : 0);
    if (d < dist && !enZona(p)) { tocada = r; donde = u; dist = d; }
  }
  // Una raya del símbolo de masa no es un cable: vale el que termina en ella.
  if (tocada && largo(tocada) < letra * 4) for (const { o } of perpendiculares(tocada)) for (const q of ['a', 'b'] as const) { const m = masaEn(o, q); if (m !== null && Math.abs(m - tocada.c) < letra * 2) { tocada = o; donde = m; } }
  const suya = tocada && !pintadas.some((k) => lejosDe(k, x, y) === 0 && lejosDe(k, ...en(tocada!, donde)) === 0) ? bordes.get(tocada) : cajas.filter((k) => lejosDe(k, x, y) === 0).sort((p, q) => p.ancho * p.alto - q.ancho * q.alto)[0];
  if (suya) return { desde: tocada ? en(tocada, donde) : [x, y], tramos: [], finales: [], dudas: [], borde: suya };
  if (!tocada) return null;

  /** Las puntas por las que ya se pasó a otra recta: no hay que volver a mirarlas desde el otro lado. */
  const pasadas = new Map<Recta, number[]>(), pasar = (o: Recta, q: number) => pasadas.set(o, [...(pasadas.get(o) ?? []), q]);
  const vistas = new Set<Recta>(), cola: { r: Recta; u: number; unida?: boolean }[] = [{ r: tocada, u: donde }], salida: Seguida = { desde: en(tocada, donde), tramos: [], finales: [], dudas: [] };
  const llega = (p: Coord, que: Llegada, caja?: Caja, texto?: Caja): void => {
    // Si ahí hay una pieza marcada, es a ella que llega, aunque su marca no calce justo con el dibujo.
    const zona = zonas.find((z) => lejosDe(z, ...p) <= Math.max(8, grueso * 3) || (caja && encimadas(z, caja)));
    if (salida.finales.some((f) => Math.hypot(f.x - p[0], f.y - p[1]) < minimo && (f.zona ?? f.que) === (zona?.id ?? que))) return;
    salida.finales.push(zona ? { x: p[0], y: p[1], que: 'zona', zona: zona.id } : { x: p[0], y: p[1], que, ...(caja ? { caja } : {}), ...(texto ? { texto } : {}) });
  };

  while (cola.length && vistas.size < DEMASIADAS) {
    const { r, u, unida } = cola.shift()!;
    if (vistas.has(r)) continue;
    vistas.add(r);
    // Hasta dónde se puede ir de cada lado: las piezas marcadas y los bordes de las que no.
    let desde = r.a, hasta = r.b, finA: (() => void) | null = null, finB: (() => void) | null = null;
    const tope = (k: Caja, poner: (p: Coord) => void) => {
      const c = cruza(r, k, 1);
      if (!c) return;
      for (const q of c) {
        if (q > u && q < hasta) { hasta = q; finB = () => poner(en(r, q)); }
        if (q <= u && q > desde) { desde = q; finA = () => poner(en(r, q)); }
      }
    };
    for (const z of zonas) tope(z, (p) => llega(p, 'zona'));
    // El símbolo de masa también: la línea lo atraviesa, y sus rayas no son cables.
    const mA = masaEn(r, 'a'), mB = masaEn(r, 'b'), roce = (fin: unknown) => (fin ? 0 : letra * 0.6), rA = roce(finA), rB = roce(finB);
    // Un punto de unión pegado a una pieza queda adentro de su recuadro, pero en papel. Si se entró por él, salir del recuadro no es llegar.
    for (const k of cajas) if (!unida || !enPapel(k, en(r, u))) tope(k, (p) => llega(p, 'caja', k));
    if (mB !== null && mB < hasta + rB) { hasta = Math.max(u, mB); finB = () => llega(en(r, mB), 'masa'); }
    if (mA !== null && mA > desde - rA) { desde = Math.min(u, mA); finA = () => llega(en(r, mA), 'masa'); }

    const otras = perpendiculares(r).filter((e) => e.u >= (mA === desde ? mA + letra / 3 : desde - grueso * 2) && e.u <= (mB === hasta ? mB - letra / 3 : hasta + grueso * 2) && !enZona(e.p));
    for (const e of otras) {
      // De una unión en la punta se ocupa `punta`, salvo que la línea ya haya llegado a una pieza y el punto haya quedado en su recuadro, o que se haya
      // entrado por esa punta saltando un texto: a la punta por la que se entra no se la vuelve a mirar.
      const tapada = e.u < desde ? finA : e.u > hasta ? finB : pasadas.get(r)?.includes(e.u - r.a < r.b - e.u ? r.a : r.b);
      if (vistas.has(e.o) || (e.enR === 'punta' && !(tapada && conPunto(e.p, r, e.o))) || bordes.has(e.o)) continue;
      if (unidas(r, e)) { if (esBarra(e.o)) llega(e.p, 'larga'); else cola.push({ r: e.o, u: e.w, unida: true }); }
      else if (e.enO === 'punta' && largo(e.o) > minimo * 2) salida.dudas.push(e.p);
    }
    for (const k of pintadas) {
      const [u0, u1, v0, v1] = r.h ? [k.x, k.x + k.ancho, k.y, k.y + k.alto] : [k.y, k.y + k.alto, k.x, k.x + k.ancho], x0 = Math.max(u0, desde), x1 = Math.min(u1, hasta);
      const v = centro(r, (x0 + x1) / 2), s = v < v0 ? 1 : -1, d = s > 0 ? v0 - v : v - v1;
      if (x1 - x0 < 3 || d < r.g / 2 || d > letra * 1.5) continue;
      for (let q = x0, n = 0; q <= x1 + 1; q++) {
        let si = q <= x1;
        for (let w = r.g / 2; si && w < d - 1; w++) si = hay(...(r.h ? [q, v + s * w] : [v + s * w, q]) as Coord);
        if (si) { n++; continue; }
        const medio = q - n / 2, o: Recta = { h: !r.h, a: Math.min(v, v + s * d), b: Math.max(v, v + s * d), c: medio, m: 0, g: Math.min(n, grueso) };
        if (n >= 2 && n < letra * 1.5 && conPunto(en(r, medio), r, o, k)) llega(en(o, v + s * d), 'caja', k);
        n = 0;
      }
    }
    if (finA) (finA as () => void)(); else punta(r, 'a', otras);
    if (finB) (finB as () => void)(); else punta(r, 'b', otras);
    salida.tramos.push({ de: en(r, desde), a: en(r, hasta) });
  }
  return salida;

  /** Se terminó la recta: ¿dobla, llega a algo, se corta por un texto o termina de verdad? */
  function punta(r: Recta, cual: 'a' | 'b', otras: ReturnType<typeof perpendiculares>): void {
    if (pasadas.get(r)?.includes(r[cual])) return;
    const p = en(r, r[cual]), sentido = cual === 'a' ? -1 : 1;
    if (enZona(p, Math.max(6, grueso * 2))) { llega(p, 'zona'); return; }
    const aqui = otras.filter((e) => e.enR === 'punta' && Math.abs(e.u - r[cual]) <= Math.min(alcance(e.o.g), Math.abs(e.u - (cual === 'a' ? r.b : r.a))) && esLinea(e.o, r));
    const seguidas = aqui.filter((e) => !bordes.has(e.o) && (e.enO === 'punta' || conPunto(e.p, r, e.o)));
    for (const e of seguidas) { if (e.enO === 'medio' && esBarra(e.o)) llega(e.p, 'larga'); else cola.push({ r: e.o, u: e.w }); }

    // Un texto justo adelante. Si es el color del cable, el cable sigue del otro lado. Si es una palabra cualquiera, es el nombre de adónde va.
    const texto = textoAdelante(r, cual, rotulos), sigue = texto?.corta ? texto.hasta : r[cual];
    if (seguidas.length && !texto?.corta) {
      const k = seguidas.every((e) => (r[cual] - e.u) * sentido > e.o.g / 2 + 1) ? piezaAdelante(r, cual, r[cual], letra, true) : null;
      if (k) llega(en(r, k.u), 'caja', k.k);
      return;
    }
    const contra = texto?.corta ? undefined : aqui[0], pieza = contra && !bordes.has(contra.o) ? null : piezaAdelante(r, cual, sigue);
    if (pieza) {
      if (pieza.u !== r[cual]) salida.tramos.push({ de: p, a: en(r, pieza.u), ...(texto?.corta ? { salto: true } : {}) });
      llega(en(r, pieza.u), 'caja', pieza.k);
      // Entre el texto y la pieza puede salir otro cable, aunque ahí la línea sea tan corta que no cuenta como recta.
      const o: Recta = { h: r.h, a: Math.min(sigue, pieza.u), b: Math.max(sigue, pieza.u), c: centro(r, (sigue + pieza.u) / 2), m: 0, g: r.g };
      if (texto?.corta) for (const e of perpendiculares(o)) if (!vistas.has(e.o) && !bordes.has(e.o) && largo(e.o) >= letra * 1.5 && !deLetras(e.o) && (e.enO === 'punta' || conPunto(e.p, o, e.o))) { if (esBarra(e.o)) llega(e.p, 'larga'); else cola.push({ r: e.o, u: e.w }); }
      return;
    }
    if (contra) {
      // La patita de una ficha también es una línea, pero atrás, pegada, está la pieza.
      const k = bordes.get(contra.o) ?? (largo(contra.o) < letra * 2.5 ? piezaAdelante(r, cual, r[cual], letra * 1.5, true)?.k : undefined);
      if (k) llega(p, 'caja', k); else if (!enT(r, cual, contra.o)) llega(p, 'linea'); else if (esBarra(contra.o)) llega(contra.p, 'larga'); else cola.push({ r: contra.o, u: contra.w });
      return;
    }
    if (texto) {
      const otra = texto.corta && rectas.flatMap((o) => {
        const q = cual === 'a' ? o.b : o.a, d = (q - texto.hasta) * sentido;
        return o === r || o.h !== r.h || vistas.has(o) || d < -letra || d > letra * 1.5 || Math.abs(centro(o, q) - centro(r, q)) > Math.max(3, grueso * 1.5) ? [] : [{ o, q, d: Math.abs(d) }];
      }).sort((m, n) => m.d - n.d)[0];
      if (otra) { salida.tramos.push({ de: p, a: en(otra.o, otra.q), salto: true }); pasar(otra.o, otra.q); cola.push({ r: otra.o, u: otra.q }); return; }
      // O el texto está pegado a la línea de la que sale este cable, sin lugar para que se vea el tramo que los une.
      const v = centro(r, texto.hasta), lomos = !texto.corta ? [] : rectas.filter((o) => {
        const u = centro(o, v), d = (u - texto.hasta) * sentido;
        return o.h !== r.h && !bordes.has(o) && d > -letra && d < letra * 1.3 && v > o.a - 3 && v < o.b + 3 && largo(o) >= letra * 1.5 && !deLetras(o) && !rectas.some((q) => q.h === r.h && Math.abs(centro(q, u) - v) < Math.max(3, grueso) && Math.abs((sentido > 0 ? q.a : q.b) - u) < letra);
      });
      if (lomos.length === 1) { const o = lomos[0]!, u = centro(o, v); salida.tramos.push({ de: p, a: en(r, u), salto: true }); if (esBarra(o)) { llega(en(r, u), 'larga'); return; } for (const q of [o.a, o.b]) if (Math.abs(q - v) <= alcance(r.g)) pasar(o, q); cola.push({ r: o, u: v }); return; }
      if (texto.corta || texto.nombre) { if (!seguidas.length) llega(p, 'fin', undefined, texto.caja); return; }
    }

    // Un codo con una colita tan corta que no llega a contar como línea: la que va de la esquina a un pin o a un texto. Si la esquina lleva
    // un punto, la línea se pasa un poco, y la colita sale de más adentro.
    let colas: { o: Recta; u: number; k?: Caja }[] = [];
    for (let t = 0; t <= alcance(r.g) && !colas.length && !seguidas.length; t += 2) colas = [-1, 1].flatMap((s) => {
      const v = r[cual] - sentido * (r.g / 2 + t), u = centro(r, v), q = s < 0 ? 'a' : 'b', o: Recta = { h: !r.h, a: u, b: u, c: v, m: 0, g: r.g }, pieza = piezaAdelante(o, q, u + s * r.g, letra * 1.6, true);
      let n = 0;
      while (!pieza && n < letra * 1.6 && hay(...(r.h ? [v, u + s * (n + 1)] : [u + s * (n + 1), v]) as Coord)) n++;
      o[q] = pieza ? pieza.u - s : u + s * n;
      return pieza || (n > r.g / 2 + 2 && n < letra * 1.6 && textoAdelante(o, q, rotulos)?.corta) ? [{ o, u, k: pieza?.k }] : [];
    });
    // La misma pieza para los dos lados: ya se llegó, y adelante está el círculo blanco con el número del pin.
    if (colas.length === 2 && colas[0]!.k && colas[0]!.k === colas[1]!.k) { llega(p, 'caja', colas[0]!.k); return; }
    if (colas.length) {
      // Con dos, es un tramo corto que va de un pin a un texto, y esta línea sale de su medio.
      const [uno, dos] = [colas[0]!, colas[1]], o = dos ? { ...uno.o, b: dos.o.b } : uno.o;
      if (!dos) pasar(o, uno.u);
      cola.push({ r: o, u: uno.u });
      return;
    }

    // Esquina redondeada o en diagonal: se sigue la tinta un poco, a ver qué otra punta aparece.
    const adelante = (x: number, y: number) => ((r.h ? x : y) - r[cual]) * sentido > -grueso * 2;
    const m = mancha(p, Math.ceil(Math.max(letra * 1.5, grueso * 6)), adelante), cerca = Math.max(10, grueso * 5);
    const salen = rectas.flatMap((o): [Recta, number][] => (o === r || largo(o) < minimo * 2 || deLetras(o) ? [] : ([o.a, o.b] as const).filter((q) => { const c = en(o, q); return Math.hypot(c[0] - p[0], c[1] - p[1]) < cerca && m.tiene(c); }).map((q) => [o, q])));
    if (salen.length === 1) {
      const [o, q] = salen[0]!;
      salida.tramos.push({ de: p, a: en(o, q) });
      pasar(o, q);
      cola.push({ r: o, u: q });
      return;
    }
    if (salen.length || !esLetra(m, r.h)) { llega(p, 'simbolo'); return; }

    // Un corte en la línea, casi siempre por el texto del cable: ¿sigue derecho más adelante?
    let mejor: { o: Recta; q: number; d: number } | null = null;
    for (const o of rectas) {
      if (o === r || o.h !== r.h || vistas.has(o) || largo(o) < minimo * 2 || Math.max(o.g, r.g) > 2 * Math.min(o.g, r.g) + 1) continue;
      const q = cual === 'a' ? o.b : o.a, d = (q - r[cual]) * sentido;
      if (d <= 0 || d > corte || (mejor && d >= mejor.d) || Math.abs(centro(o, q) - centro(r, q)) > Math.max(2, grueso) || deLetras(o)) continue;
      mejor = { o, q, d };
    }
    if (mejor && soloLetras(r, r[cual], mejor.q) && (conTexto(r, r[cual], mejor.q) || enBlanco(r, cual, mejor.o))) { salida.tramos.push({ de: p, a: en(mejor.o, mejor.q), salto: true }); pasar(mejor.o, mejor.q); cola.push({ r: mejor.o, u: mejor.q }); return; }
    llega(p, 'fin');
  }

  /** El texto que corta a la línea justo adelante de su punta, o los que van seguidos, como «Marrom–Azul»: hasta dónde llegan y si son el color de un cable. */
  function textoAdelante(r: Recta, cual: 'a' | 'b', cuales: Rotulo[]): { hasta: number; falta: number; corta: boolean; nombre: boolean; caja: Caja } | null {
    const s = cual === 'a' ? -1 : 1;
    let hasta = r[cual], salio = null as ReturnType<typeof textoAdelante>;
    for (let otra = true; otra;) {
      otra = false;
      for (const k of cuales) {
        const [u0, u1, v0, v1] = r.h ? [k.x, k.x + k.ancho, k.y, k.y + k.alto] : [k.y, k.y + k.alto, k.x, k.x + k.ancho], g = Math.min(k.ancho, k.alto), v = centro(r, hasta);
        const falta = s > 0 ? u0 - hasta : hasta - u1, fin = s > 0 ? u1 : u0;
        if (salio && !(salio.corta && k.corta)) continue;
        if (falta > (salio ? (seguido(r, hasta, falta * s) ? letra * 3 : Math.max(g * 1.6, letra * 1.1)) : k.corta ? Math.max(g, letra) : g) || falta < -g || (fin - hasta) * s < g * 0.3 || v < v0 || v > v1 + g * 0.35) continue;
        // Escrito de través, el cable lo corta por el medio. Si le pasa por una punta, es el texto de otro.
        if (v1 - v0 > (u1 - u0) * 1.4 && Math.abs(v - (v0 + v1) / 2) > (v1 - v0) * 0.35) continue;
        salio = { hasta: fin, falta: salio?.falta ?? falta, corta: (salio?.corta ?? true) && k.corta, nombre: Boolean(salio?.nombre) || k.ancho > g * 3, caja: salio?.caja ?? k };
        hasta = fin; otra = true;
      }
    }
    return salio;
  }

  /** Si en un tramo la línea se ve casi entera. */
  function seguido(r: Recta, desde: number, cuanto: number): boolean {
    const n = Math.min(Math.abs(cuanto), letra * 3);
    let si = 0;
    for (let d = 1; d < n; d++) if ([0, 1, -1].some((w) => { const q = desde + Math.sign(cuanto) * d, v = centro(r, q) + w; return r.h ? hay(q, v) : hay(v, q); })) si++;
    return si > n * 0.75;
  }

  /** La pieza que está justo después de una punta: pegada, o a unos píxeles de tinta, como el dibujito de un pin. */
  function piezaAdelante(r: Recta, cual: 'a' | 'b', desde = r[cual], lejos = Math.max(6, grueso * 2.5, letra * 2), pegada = false): { k: Caja; u: number } | null {
    const s = cual === 'a' ? -1 : 1, roce = Math.max(6, grueso * 2.5), lugar = (d: number) => en(r, desde + s * d);
    const cerca = cajas.filter((k) => lejosDe(k, ...lugar(0)) < lejos + 2 && lejosDe(k, ...en(r, r[cual] - s * roce)) > 0);
    for (let d = 0, papel = 0; cerca.length && d <= lejos; d++) {
      const p = lugar(d), k = cerca.find((c) => lejosDe(c, ...p) === 0);
      if (k) return { k, u: desde + s * d };
      papel = hay(...p) ? 0 : papel + 1;
      if (papel > (pegada ? 2 : 5) && (pegada || d >= roce)) return null;
    }
    return null;
  }

  /**
   * Una recta corta puede ser el palito de una letra, o varias letras pegadas por el escaneo. Es parte de la línea si es más larga que un
   * texto chico, si no tiene letras alrededor, o si del otro lado también se une a algo.
   */
  function esLinea(o: Recta, desde: Recta): boolean {
    return (largo(o) >= minimo * 2 && !deLetras(o)) || perpendiculares(o).some((e) => e.o !== desde && largo(e.o) >= minimo * 2 && !deLetras(e.o) && (e.enO === 'punta' || conPunto(e.p, o, e.o)) && e.enR === 'punta');
  }

  /** Una recta corta con más tinta pegada a lo largo no es un cable: son letras. Si la tinta está siempre a la misma distancia es otro cable, al lado. */
  function deLetras(o: Recta): boolean {
    if (largo(o) >= letra * 2.5) return false;
    let total = 0, con = 0;
    const lejos = new Map<number, number>();
    for (let u = o.a + 1; u < o.b; u += 2) {
      total++;
      cerca: for (const s of [-1, 1]) for (let v = Math.ceil(o.g / 2 + 2); v < letra * 0.6; v++) { const w = centro(o, u) + s * v; if (o.h ? hay(u, w) : hay(w, u)) { con++; lejos.set(s * v, (lejos.get(s * v) ?? 0) + 1); break cerca; } }
    }
    const parejo = Math.max(0, ...[...lejos].map(([v, n]) => n + (lejos.get(v + 1) ?? 0)));
    return con > total * 0.6 && parejo < con * 0.8;
  }

  /** En el hueco entre dos puntas, ¿hay solo texto? Una línea que cruza o un símbolo más grande que una letra quieren decir que ahí hay algo. */
  function soloLetras(r: Recta, q0: number, q1: number): boolean {
    const [m0, m1] = [Math.min(q0, q1), Math.max(q0, q1)], v = centro(r, (m0 + m1) / 2), medio = letra * 0.6;
    for (let u = m0 + 2; u < m1 - 2; u += 3) for (let w = v - medio; w <= v + medio; w += 3) {
      const c: Coord = r.h ? [u, w] : [w, u];
      if (enZona(c)) return false;
      if (hay(...c) && !esLetra(mancha(c, Math.ceil(letra * 1.5), (x, y) => { const z = r.h ? x : y; return z > m0 + 1 && z < m1 - 1; }), r.h)) return false;
    }
    return true;
  }

  /**
   * ¿Hay un texto en el camino de la línea? El que está al lado no le llega. Cuentan los trazos de las letras, no los píxeles sueltos que deja una
   * imagen comprimida. Medido en hojas de verdad: sin texto hubo trazos en el 10 % del hueco o menos, y con texto, en el 14 % o más.
   */
  function conTexto(r: Recta, q0: number, q1: number): boolean {
    const desde = Math.min(q0, q1) + 2, hasta = Math.max(q0, q1) - 2, cerca = Math.round(letra * 0.35);
    let con = 0;
    for (let u = desde; u < hasta; u++) for (let w = -cerca, seguidos = 0, v = centro(r, u); w <= cerca; w++) {
      seguidos = hay(...(r.h ? [u, v + w] : [v + w, u]) as Coord) ? seguidos + 1 : 0;
      if (seguidos === 2) { con++; break; }
    }
    return con >= (hasta - desde) * 0.12;
  }
  /**
   * El hueco está en blanco: no hay un texto que lo explique. Uno chiquito es un corte del escaneo. Si es más grande, solo es la misma línea cuando
   * es corto, más que ella y que la otra, y ninguna de las dos dobla justo ahí: dos llaves una debajo de la otra, o las casillas de los números de
   * una ficha, quedan alineadas y son de cables distintos.
   */
  function enBlanco(r: Recta, cual: 'a' | 'b', o: Recta): boolean {
    const otra = cual === 'a' ? 'b' : 'a', hueco = Math.abs(o[otra] - r[cual]);
    const dobla = (q: Recta, punta: 'a' | 'b') => {
      // Si la línea termina contra un texto que tiene adelante, lo que hay a su costado son las letras.
      const v = centro(q, q[punta]), suyos = rotulos.filter((k) => (q.h ? v > k.y + 2 && v < k.y + k.alto - 2 : v > k.x + 2 && v < k.x + k.ancho - 2));
      for (let t = 0, s = punta === 'a' ? 1 : -1; t <= grueso * 2; t++) for (const w of [-1, 1]) {
        const u = q[punta] + s * t, x = v + w * (q.g / 2 + 3), c: Coord = q.h ? [u, x] : [x, u];
        if (hay(...c) && !suyos.some((k) => lejosDe(k, ...c) <= 1)) return true;
      }
      return false;
    };
    return hueco <= grueso * 2 + 2 || hueco <= Math.min(letra * 2, largo(r) * 1.1, largo(o) * 1.1) && !dobla(r, cual) && !dobla(o, otra);
  }

  interface Mancha { ancho: number; alto: number; tiene(q: Coord): boolean }
  /** Una letra o varias pegadas: escritas para el mismo lado que la línea, o cruzadas, como «ro/sw» en un cable parado. Cruzado y fino es otra línea. */
  function esLetra(m: Mancha, h: boolean): boolean {
    const [alLargo, alAncho] = h ? [m.ancho, m.alto] : [m.alto, m.ancho];
    return alAncho <= letra && (alLargo <= letra * 2 || alAncho <= letra * 0.6) || alLargo <= letra * 1.1 && alLargo > Math.max(grueso * 2, letra * 0.3);
  }

  /** La tinta pegada a un punto, sin salirse de un cuadro alrededor ni de lo que `vale`. */
  function mancha(p: Coord, R: number, vale: (x: number, y: number) => boolean): Mancha {
    const lado = R * 2 + 1, x0 = Math.round(p[0]) - R, y0 = Math.round(p[1]) - R, visto = new Uint8Array(lado * lado), pila: number[] = [];
    let [izq, der, arr, aba] = [lado, -1, lado, -1];
    const entra = (i: number, j: number) => {
      if (i < 0 || j < 0 || i >= lado || j >= lado || visto[j * lado + i] || !hay(x0 + i + 0.5, y0 + j + 0.5) || !vale(x0 + i + 0.5, y0 + j + 0.5)) return;
      visto[j * lado + i] = 1; pila.push(j * lado + i);
      izq = Math.min(izq, i); der = Math.max(der, i); arr = Math.min(arr, j); aba = Math.max(aba, j);
    };
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) entra(R + i, R + j);
    while (pila.length) { const k = pila.pop()!, i = k % lado, j = Math.floor(k / lado); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (a || b) entra(i + a, j + b); }
    return {
      ancho: Math.max(0, der - izq + 1), alto: Math.max(0, aba - arr + 1),
      tiene(q) { const a = Math.round(q[0]) - x0, b = Math.round(q[1]) - y0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (a + i >= 0 && b + j >= 0 && a + i < lado && b + j < lado && visto[(b + j) * lado + a + i]) return true; return false; },
    };
  }
}

/** Las líneas de la imagen que van de una pieza marcada a otra. Para comparar un cable con el diagrama sin tener que buscarlo. */
export function lineasEntre(t: Trazos, marcadas: ZonaPx[], una: string, otra: string): Seguida[] {
  const salida = new Map<string, Seguida>(), paso = t.grueso * 2 + 4;
  for (const z of marcadas.filter((m) => m.id === una)) {
    const k = aSuBorde(z, t.cajas);
    for (const r of t.rectas) {
      const c = largo(r) >= t.minimo * 1.5 && cruza(r, k, 1) || (Math.abs(r.a - (r.h ? k.x + k.ancho : k.y + k.alto)) < paso || Math.abs(r.b - (r.h ? k.x : k.y)) < paso) && cruza({ ...r, a: r.a - paso, b: r.b + paso }, k, 1);
      if (c) for (const u of [c[0] - paso, c[1] + paso]) {
        if (u <= r.a || u >= r.b) continue;
        const s = seguirLinea(t, marcadas, ...en(r, u), paso);
        if (s?.finales.some((f) => f.zona === otra)) salida.set(s.tramos.map((q) => Math.round(q.de[0] + q.a[0]) + Math.round(q.de[1] + q.a[1]) * 1e5).sort((p, q) => p - q).join(), s);
      }
    }
  }
  return [...salida.values()];
}

/** Dónde termina una línea contra el borde de una pieza: un punto de cada una, apenas afuera. Ahí suele haber un pin, aunque no se haya leído. */
export function dondeLlegan(t: Trazos, k: Caja): Coord[] {
  const paso = t.grueso * 2 + 4, cerca = paso + letraDe(t.lado);
  return t.rectas.flatMap((r) => {
    if (largo(r) < t.minimo || t.bordes.has(r)) return [];
    const [u0, u1, v0, v1] = r.h ? [k.x, k.x + k.ancho, k.y, k.y + k.alto] : [k.y, k.y + k.alto, k.x, k.x + k.ancho];
    // La línea puede empezar un poco adentro: el punto se toma desde el borde, para que quede siempre del lado de afuera.
    return ([[r.b, u0, Math.min(r.b, u0) - paso], [r.a, u1, Math.max(r.a, u1) + paso]] as const).flatMap(([fin, borde, u]) => { const v = centro(r, fin); return Math.abs(fin - borde) < cerca && v > v0 && v < v1 && u > r.a && u < r.b ? [en(r, u)] : []; });
  });
}

/** Las marcas se hacen a dedo y pueden pisar un cable de al lado. Si adentro está dibujado el borde de la pieza, vale ese borde. */
function aSuBorde(z: ZonaPx, cajas: Caja[]): ZonaPx {
  const k = cajas.find((c) => encimadas(z, c) && c.ancho * c.alto > z.ancho * z.alto * 0.4 && c.ancho * c.alto < z.ancho * z.alto * 1.6);
  return k ? { ...k, id: z.id } : z;
}

/** Si una recta es uno de los cuatro lados de una caja, o una parte de él: `entero` es cuánto tiene que cubrir. */
function esBorde(r: Recta, k: Caja, grueso: number, entero: number): boolean {
  const cerca = Math.max(4, grueso * 1.5), medio = centro(r, (r.a + r.b) / 2);
  const [v0, v1, u0, u1] = r.h ? [k.y, k.y + k.alto, k.x, k.x + k.ancho] : [k.x, k.x + k.ancho, k.y, k.y + k.alto];
  return (Math.abs(medio - v0) <= cerca || Math.abs(medio - v1) <= cerca) && r.a >= u0 - cerca * 2 && r.b <= u1 + cerca * 2 && largo(r) > (u1 - u0) * entero;
}

/** Si la marca de una pieza y una caja del dibujo son la misma cosa: se pisan en más de la mitad de la más chica. */
const encimadas = (p: Caja, q: Caja): boolean => seTapan(p, q) > 0.5 * Math.min(p.ancho * p.alto, q.ancho * q.alto);

/** Cuánto se pisan dos cajas, en píxeles. */
function seTapan(p: Caja, q: Caja): number {
  const w = Math.min(p.x + p.ancho, q.x + q.ancho) - Math.max(p.x, q.x), h = Math.min(p.y + p.alto, q.y + q.alto) - Math.max(p.y, q.y);
  return w > 0 && h > 0 ? w * h : 0;
}
