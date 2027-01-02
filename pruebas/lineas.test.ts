// Seguir una línea en la imagen. Los dibujos se arman aquí mismo, píxel por píxel.
import { describe, expect, it } from 'vitest';
import { dondeLlegan, leerTrazos, lineasEntre, seguirLinea, type Rotulo, type Seguida, type ZonaPx } from '../src/dominio/lineas';

type Color = [number, number, number];
const AZUL: Color = [40, 70, 130], ROJO: Color = [200, 30, 30], BLANCO: Color = [250, 250, 250];
/** Una hoja y lo que se puede dibujar en ella. */
function hoja({ papel = 245, tinta = [30, 30, 30], g = 3, w: W = 800, h: H = 600 }: { papel?: number; tinta?: Color; g?: number; w?: number; h?: number } = {}) {
  const px = new Uint8ClampedArray(W * H * 4).fill(papel), rotulos: Rotulo[] = [];
  const punto = (x: number, y: number, c = tinta) => { if (x >= 0 && y >= 0 && x < W && y < H) px.set(c, (Math.floor(y) * W + Math.floor(x)) * 4); };
  const lleno = (x0: number, y0: number, x1: number, y1: number, c = tinta) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) punto(x, y, c); };
  const yo = {
    linea(x0: number, y0: number, x1: number, y1: number, c = tinta) { const m = Math.floor(g / 2); lleno(Math.min(x0, x1) - m, Math.min(y0, y1) - m, Math.max(x0, x1) - m + g, Math.max(y0, y1) - m + g, c); return yo; },
    unir(x: number, y: number, r = g * 1.6 + 1, c = tinta) { for (let j = -r; j <= r; j += 0.5) for (let i = -r; i <= r; i += 0.5) if (i * i + j * j <= r * r) punto(x + i + 0.5, y + j + 0.5, c); return yo; },
    caja(x: number, y: number, w: number, h: number) { return yo.linea(x, y, x + w, y).linea(x, y + h, x + w, y + h).linea(x, y, x, y + h).linea(x + w, y, x + w, y + h); },
    /** Un cable de dos colores: los bordes oscuros y el centro claro. Tapa lo que ya estaba dibujado. */
    doble(x0: number, y0: number, x1: number, y1: number) { const v = x0 === x1, m = (d: number) => lleno(Math.min(x0, x1) - (v ? 4 : 0) + (v ? d : 0), Math.min(y0, y1) - (v ? 0 : 4) + (v ? 0 : d), v ? x0 - 4 + d + 3 : Math.max(x0, x1), v ? Math.max(y0, y1) : y0 - 4 + d + 3, d === 3 ? BLANCO : tinta); [3, 0, 6].forEach(m); return yo; },
    /** Palitos sueltos del tamaño de una letra. */
    texto(x: number, y: number, letras = 4) { for (let i = 0; i < letras; i++) { lleno(x, y + i * 13, x + 7, y + i * 13 + 2); lleno(x, y + i * 13, x + 2, y + i * 13 + 8); } return yo; },
    bloque(x: number, y: number, w: number, h: number, c: Color = AZUL) { lleno(x, y, x + w, y + h, c); return yo; },
    /** Una palabra acostada, con letras de 7 por 10 y su lugar ya sabido. `cable`: es el color de un cable. */
    palabra(x: number, y: number, letras: number, { cable = false, c = tinta, sabida = true }: { cable?: boolean; c?: Color; sabida?: boolean } = {}) {
      for (let i = 0; i < letras; i++) { const a = x + i * 9; lleno(a, y, a + 2, y + 10, c); for (const d of [0, 4, 8]) lleno(a, y + d, a + 7, y + d + 2, c); }
      if (sabida) rotulos.push({ x, y, ancho: letras * 9 - 2, alto: 10, corta: cable });
      return yo;
    },
    /** El símbolo de masa al final de una línea que va hacia la derecha. */
    masa(x: number, y: number) { [[0, 13], [6, 8], [12, 4]].forEach(([d, r]) => lleno(x + d!, y - r!, x + d! + 2, y + r! + 1)); return yo; },
    leer: () => leerTrazos((y, alto) => px.subarray(y * W * 4, (y + alto) * W * 4), W, H, undefined, rotulos),
  };
  return yo;
}
const zona = (id: string, x: number, y: number, ancho: number, alto: number): ZonaPx => ({ id, x, y, ancho, alto });
const llega = (s: Seguida | null) => s?.finales.map((f) => f.zona ?? f.que).sort();

const A = zona('A', 98, 48, 84, 64), B = zona('B', 498, 398, 84, 64), C = zona('C', 598, 48, 84, 64);
const dosPiezas = (h = hoja()) => h.caja(100, 50, 80, 60).caja(500, 400, 80, 60);

describe('seguir una línea', () => {
  it('va de una pieza a otra, doblando en las esquinas', async () => {
    const t = await dosPiezas().linea(140, 110, 140, 250).linea(140, 250, 540, 250).linea(540, 250, 540, 400).leer();
    expect(llega(seguirLinea(t, [A, B], 300, 255, 20))).toEqual(['A', 'B']);
    expect(seguirLinea(t, [A, B], 300, 255, 20)!.desde[1]).toBeCloseTo(250.5, 0);
  });

  it('en un cruce sin punto sigue derecho; con punto se abre', async () => {
    const dibujo = () => dosPiezas().caja(600, 50, 80, 60).linea(140, 110, 140, 250).linea(140, 250, 540, 250).linea(540, 250, 540, 400).linea(300, 80, 300, 500).linea(640, 110, 640, 320).linea(300, 320, 640, 320);
    expect(llega(seguirLinea(await dibujo().leer(), [A, B, C], 200, 250, 20))).toEqual(['A', 'B']);
    expect(llega(seguirLinea(await dibujo().unir(300, 250).unir(300, 320).leer(), [A, B, C], 200, 250, 20))).toEqual(['A', 'B', 'C', 'fin', 'fin']);
  });

  it('si llega a otra línea sin un punto, se detiene y lo dice', async () => {
    const t = await dosPiezas().linea(140, 110, 140, 300).linea(60, 300, 700, 300).leer();
    expect(llega(seguirLinea(t, [A, B], 140, 200, 20))).toEqual(['A', 'linea']);
    const desdeLaOtra = seguirLinea(t, [A, B], 500, 300, 20)!;
    expect(desdeLaOtra.dudas).toHaveLength(1);
    expect(llega(desdeLaOtra)).not.toContain('A');
  });

  it('salta el hueco del texto de un cable y avisa; no salta por encima de un símbolo', async () => {
    const cortado = () => dosPiezas().linea(140, 110, 140, 200).linea(140, 262, 140, 330).linea(140, 330, 540, 330).linea(540, 330, 540, 400);
    const conTexto = seguirLinea(await cortado().texto(137, 206).leer(), [A, B], 300, 330, 20)!;
    expect(llega(conTexto)).toEqual(['A', 'B']);
    expect(conTexto.tramos.filter((q) => q.salto)).toHaveLength(1);
    const h = cortado();
    for (let i = 0; i <= 62; i++) h.linea(140 + Math.min(i, 62 - i), 200 + i, 141 + Math.min(i, 62 - i), 200 + i); // un contacto abierto
    expect(llega(seguirLinea(await h.leer(), [A, B], 300, 330, 20))).toEqual(['B', 'simbolo']);
  });

  describe('un hueco en blanco, sin ningún texto que lo explique', () => {
    const baja = (v: Seguida | null, y: number) => v!.tramos.some((q) => Math.max(q.de[1], q.a[1]) > y);
    it('no une dos llaves que quedaron una debajo de la otra', async () => {
      // La de arriba termina en una colita, pegada a un texto que no se pudo leer: sin eso, la esquina alcanza para saber que dobla.
      for (const hueco of [16, 20, 24]) {
        const t = await hoja().bloque(60, 160, 90, 260).linea(150, 180, 300, 180).linea(300, 180, 300, 230).linea(300, 230, 306, 230).palabra(310, 225, 7, { sabida: false })
          .linea(150, 230 + hueco, 300, 230 + hueco).linea(300, 230 + hueco, 300, 290 + hueco).linea(300, 290 + hueco, 500, 290 + hueco).leer();
        expect(baja(seguirLinea(t, [], 220, 180, 12), 234), `hueco de ${hueco}`).toBe(false);
      }
    });
    it('no une las casillas de los números de una ficha', async () => {
      // Arriba y abajo son tan finas que no llegan a contar como líneas; a los costados, sí.
      const h = hoja({ w: 2100 }).bloque(60, 140, 90, 260);
      for (const y of [180, 225]) h.linea(150, y, 240, y).linea(240, y - 12, 240, y + 12).linea(264, y - 12, 264, y + 12).bloque(240, y - 12, 24, 1, [30, 30, 30]).bloque(240, y + 12, 24, 1, [30, 30, 30]).palabra(244, y - 5, 2, { sabida: false }).linea(264, y, 520, y);
      const t = await h.leer();
      expect(baja(seguirLinea(t, [], 400, 180, 12), 200)).toBe(false);
      expect(seguirLinea(t, [], 400, 225, 12)!.tramos.some((q) => Math.min(q.de[1], q.a[1]) < 205)).toBe(false);
    });
    it('no cruza un interruptor dibujado en claro; sí, el borde de un relé, que es corto', async () => {
      const hasta = async (hueco: number) => Math.max(...seguirLinea(await hoja().bloque(60, 160, 90, 60).linea(150, 190, 300, 190).linea(300 + hueco, 190, 420 + hueco, 190).leer(), [], 220, 190, 12)!.tramos.flatMap((q) => [q.de[0], q.a[0]]));
      for (const hueco of [30, 45, 70]) expect(await hasta(hueco), `hueco de ${hueco}`).toBeLessThan(304);
      for (const hueco of [12, 19, 23]) expect(await hasta(hueco), `hueco de ${hueco}`).toBeGreaterThan(415 + hueco);
    });
    it('un corte chiquito del escaneo se salta aunque justo ahí salga una colita', async () => {
      for (const corte of [3, 5, 7]) {
        const t = await hoja().bloque(280, 60, 40, 40).bloque(280, 480, 40, 40).linea(300, 100, 300, 250).linea(300, 250, 306, 250).palabra(310, 245, 7, { sabida: false }).linea(300, 251 + corte, 300, 480).leer();
        expect(baja(seguirLinea(t, [], 300, 160, 12), 470), `corte de ${corte}`).toBe(true);
      }
    });
  });

  it('un cable que pasa por debajo de otro de dos colores es uno solo, y no se une a él', async () => {
    const t = await dosPiezas().caja(600, 50, 80, 60).linea(140, 110, 140, 250).linea(140, 250, 540, 250).linea(540, 250, 540, 400).doble(300, 150, 300, 334).doble(300, 330, 640, 330).doble(640, 110, 640, 334).doble(60, 230, 720, 230).leer();
    for (const x of [200, 380, 500]) expect(llega(seguirLinea(t, [A, B, C], x, 250, 6)), `tocando en ${x}`).toEqual(['A', 'B']);
  });

  it('una pieza sin marcar la frena igual, y dice dónde está', async () => {
    const t = await dosPiezas().linea(140, 110, 140, 250).linea(140, 250, 540, 250).linea(540, 250, 540, 400).leer();
    const s = seguirLinea(t, [A], 300, 250, 20)!, f = s.finales.find((x) => x.que === 'caja')!;
    expect(f.caja!.x).toBeCloseTo(500, -1);
    expect(f.caja!.ancho).toBeCloseTo(80, -1);
    expect(seguirLinea(t, [], 500, 430, 20)!.borde).toBeTruthy(); // se tocó el borde de la pieza
  });

  it('una marca hecha a dedo que pisa el cable de al lado no lo corta', async () => {
    const t = await dosPiezas().linea(190, 20, 190, 250).linea(190, 250, 540, 250).linea(540, 250, 540, 400).leer();
    expect(llega(seguirLinea(t, [zona('A', 92, 40, 104, 80), B], 300, 250, 20))).toEqual(['B', 'fin']);
  });

  it('una barra con muchas uniones no enciende media hoja', async () => {
    const h = hoja().caja(100, 400, 80, 60).linea(40, 100, 760, 100).linea(140, 100, 140, 400).unir(140, 100);
    for (const x of [250, 350, 450, 550]) h.linea(x, 100, x, 350).unir(x, 100);
    expect(llega(seguirLinea(await h.leer(), [zona('A', 98, 398, 84, 64)], 140, 250, 20))).toEqual(['A', 'larga']);
  });

  it('ve cables de color y papel gastado, y no confunde una mancha con una línea', async () => {
    for (const tinta of [[250, 214, 20], [40, 90, 200], [246, 150, 180]] as [number, number, number][]) {
      const t = await dosPiezas(hoja({ papel: 215, tinta })).linea(140, 110, 140, 250).linea(140, 250, 540, 250).linea(540, 250, 540, 400).leer();
      expect(llega(seguirLinea(t, [A, B], 300, 250, 20)), String(tinta)).toEqual(['A', 'B']);
    }
    const vacia = await hoja().texto(300, 300).leer();
    expect(seguirLinea(vacia, [], 303, 310, 20)).toBeNull();
  });

  it('encuentra las líneas que unen dos piezas', async () => {
    const t = await dosPiezas().caja(600, 50, 80, 60).linea(140, 110, 140, 250).linea(140, 250, 540, 250).linea(540, 250, 540, 400).linea(160, 110, 160, 220).linea(160, 220, 560, 220).linea(560, 220, 560, 400).leer();
    expect(lineasEntre(t, [A, B, C], 'A', 'B')).toHaveLength(2);
    expect(lineasEntre(t, [A, B, C], 'A', 'C')).toHaveLength(0);
  });
});

describe('seguir una línea en una hoja con piezas pintadas', () => {
  /** Dos bloques de color a la misma altura, con lugar para un cable en y = 200. */
  const dosBloques = (h = hoja()) => h.bloque(60, 120, 120, 160).bloque(600, 120, 120, 160);

  it('llega a un bloque de color aunque nadie lo haya marcado', async () => {
    const t = await dosBloques().palabra(80, 190, 6, { c: BLANCO }).linea(180, 200, 600, 200).leer(), s = seguirLinea(t, [], 400, 204, 20)!;
    expect(llega(s)).toEqual(['caja', 'caja']);
    const izquierda = s.finales.find((f) => f.x < 400)!.caja!;
    for (const [dio, es] of [[izquierda.x, 60], [izquierda.y, 120], [izquierda.ancho, 120], [izquierda.alto, 160]] as const) expect(Math.abs(dio - es)).toBeLessThanOrEqual(4);
  });

  it('un fusible en el camino es una pieza: no lo atraviesa', async () => {
    const t = await dosBloques().linea(180, 200, 600, 200).bloque(360, 187, 62, 26, ROJO).palabra(370, 195, 5, { c: BLANCO }).leer(), s = seguirLinea(t, [], 250, 203, 20)!;
    expect(llega(s)).toEqual(['caja', 'caja']);
    expect(Math.abs(Math.max(...s.finales.map((f) => f.x)) - 360)).toBeLessThanOrEqual(6);
  });

  it('el color escrito en el medio no corta el cable, y tocarlo es tocar el cable', async () => {
    const dibujo = () => dosBloques().linea(180, 200, 300, 200).palabra(304, 195, 12, { cable: true }).linea(414, 200, 600, 200);
    const t = await dibujo().leer();
    for (const x of [240, 350, 500]) expect(llega(seguirLinea(t, [], x, 200, 24)), `tocando en ${x}`).toEqual(['caja', 'caja']);
  });

  it('dos colores seguidos, con una rayita en el medio, son el mismo cable', async () => {
    const t = await dosBloques().linea(180, 200, 260, 200).palabra(264, 195, 10, { cable: true }).linea(356, 200, 376, 200).palabra(380, 195, 10, { cable: true }).linea(472, 200, 600, 200).leer();
    expect(llega(seguirLinea(t, [], 220, 200, 20))).toEqual(['caja', 'caja']);
  });

  it('un cable tan corto que su texto lo tapa casi entero también se sigue', async () => {
    const t = await hoja().bloque(200, 120, 120, 160).bloque(440, 120, 120, 160).linea(320, 200, 326, 200).palabra(329, 195, 12, { cable: true }).linea(438, 200, 440, 200).leer();
    expect(llega(seguirLinea(t, [], 380, 200, 24))).toEqual(['caja', 'caja']);
  });

  it('un color escrito en el renglón de una tabla no es un cable', async () => {
    const t = await dosBloques().linea(180, 200, 600, 200).bloque(200, 400, 400, 120, [120, 190, 230]).palabra(300, 440, 8, { cable: true }).leer();
    expect(seguirLinea(t, [], 330, 445, 24)?.tramos ?? []).toEqual([]);
  });

  it('reconoce el símbolo de masa y dice que va a masa', async () => {
    const t = await hoja().bloque(60, 120, 120, 160).linea(180, 200, 480, 200).masa(480, 200).leer();
    expect(llega(seguirLinea(t, [], 300, 200, 20))).toEqual(['caja', 'masa']);
  });

  it('una masa chica y tupida no es un punto de unión, aunque de lejos parezca redonda', async () => {
    // Cinco rayas pegadas, con gris en el medio: así quedan en una imagen chica.
    const h = hoja({ w: 1600 }).bloque(60, 120, 120, 160).linea(180, 200, 480, 200);
    [13, 9, 6, 4, 3].forEach((r, n) => [123, 26, 26, 73].forEach((v, k) => h.bloque(479 + n * 4 + k, 200 - r, 1, r * 2 + 1, [v, v, v])));
    expect(llega(seguirLinea(await h.leer(), [], 300, 200, 20))).toEqual(['caja', 'masa']);
  });

  it('el borde de un pin pintado también puede quedar como una escalera, y no es una masa', async () => {
    const h = hoja().bloque(60, 120, 120, 160).linea(180, 200, 480, 200);
    for (const [d, ancho, r] of [[0, 2, 13], [3, 4, 9], [8, 4, 5]] as const) h.bloque(480 + d, 200 - r, ancho, r * 2 + 1);
    expect(llega(seguirLinea(await h.leer(), [], 300, 200, 20))).toEqual(['caja', 'masa']);
    // Igual, pero con lo pintado que sigue a los costados.
    expect(llega(seguirLinea(await h.bloque(483, 186, 9, 3).bloque(483, 212, 9, 3).leer(), [], 300, 200, 20))).not.toContain('masa');
  });

  it('un redondel pintado con su número no es una masa, aunque su mitad también se vaya achicando', async () => {
    const h = hoja({ w: 1600, papel: 255 }).bloque(60, 120, 120, 160), r = 13;
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.hypot(x, y) <= r) h.bloque(480 + r + x, 200 + y, 1, 1, [70, 160, 220]);
    h.palabra(480 + r - 9, 195, 2, { c: BLANCO, sabida: false }).linea(180, 200, 480, 200);
    expect(llega(seguirLinea(await h.leer(), [], 300, 200, 20))).not.toContain('masa');
  });

  it('la marca de un conector y las letras que siguen no son una masa: en una masa las rayas van pegadas', async () => {
    const rayas = (...q: [number, number][]) => { const h = hoja().bloque(60, 120, 120, 160).linea(180, 200, 480, 200); for (const [x, r] of q) h.bloque(x, 200 - r, 3, r * 2 + 1, [30, 30, 30]); return h.leer(); };
    expect(llega(seguirLinea(await rayas([480, 8], [488, 5], [496, 3]), [], 300, 200, 20))).not.toContain('masa');
    expect(llega(seguirLinea(await rayas([480, 13], [485, 9], [490, 5]), [], 300, 200, 20))).toEqual(['caja', 'masa']);
  });

  it('una masa de cuatro rayas se reconoce aunque de un lado tenga algo cerca', async () => {
    const rayas = (...q: number[]) => { const h = hoja().bloque(60, 120, 120, 160).linea(180, 200, 480, 200); q.forEach((r, n) => h.bloque(480 + n * 5, 200 - r, 2, r * 2 + 1, [30, 30, 30])); return h.bloque(484, 212, 4, 3, [30, 30, 30]).bloque(489, 209, 40, 3, [30, 30, 30]); };
    expect(llega(seguirLinea(await rayas(14, 9, 6, 3).leer(), [], 300, 200, 20))).toContain('masa');
  });

  it('un cable que termina justo en el medio de otro está unido, aunque falte el punto', async () => {
    const dibujo = () => dosBloques().linea(180, 200, 600, 200).bloque(300, 420, 120, 100), t = await dibujo().linea(360, 200, 360, 420).leer();
    expect(llega(seguirLinea(t, [], 250, 200, 20))).toEqual(['caja', 'caja', 'caja']);
    expect(llega(seguirLinea(t, [], 360, 320, 20))).toEqual(['caja', 'caja', 'caja']);
  });

  it('si del otro lado hay un texto, aunque nadie lo haya leído, no los une', async () => {
    // El medio de la línea cae entre dos letras bajas: mirando solo por ahí parece que no hubiera nada.
    for (const x of [356, 357]) {
      const h = dosBloques().linea(180, 200, 600, 200).bloque(300, 420, 120, 100).linea(360, 200, 360, 420);
      for (const a of [x - 5, x, x + 7, x + 12]) h.bloque(a, 188, 2, 6, [20, 20, 20]);
      const t = await h.bloque(x - 5, 192, 7, 2, [20, 20, 20]).bloque(x + 7, 192, 7, 2, [20, 20, 20]).leer();
      expect(llega(seguirLinea(t, [], 250, 200, 20)), `texto en ${x}`).toEqual(['caja', 'caja']);
    }
  });

  it('si del otro lado sigue a rayitas, es un cruce y no los une', async () => {
    const h = dosBloques().linea(180, 200, 600, 200).bloque(300, 420, 120, 100).linea(360, 200, 360, 420);
    for (let y = 190; y > 60; y -= 14) h.linea(360, y, 360, y - 7);
    expect(llega(seguirLinea(await h.leer(), [], 250, 200, 20))).toEqual(['caja', 'caja']);
  });

  it('el anillo de un cable blindado no une los cables que encierra', async () => {
    const h = dosBloques().linea(180, 180, 600, 180).linea(180, 220, 600, 220);
    h.linea(380, 180, 380, 220).linea(400, 180, 400, 220);
    const t = await h.leer();
    for (const y of [180, 220]) { const s = seguirLinea(t, [], 260, y, 12)!; expect(s.finales.filter((f) => f.que === 'caja')).toHaveLength(2); expect(s.tramos.every((q) => Math.abs(q.de[1] - y) < 3 && Math.abs(q.a[1] - y) < 3)).toBe(true); }
  });

  it('el anillo que pasa al lado de una pieza tampoco los une: el cable que termina ahí cerca no dobla hacia el otro', async () => {
    for (const largo of [450, 470, 520]) {
      const t = await hoja().bloque(60, 160, 90, 220).bloque(440, 208, 24, 24).bloque(largo, 308, 24, 24).linea(150, 220, 440, 220).linea(150, 320, largo, 320).linea(432, 220, 432, 320).leer();
      for (const [y, otro] of [[220, 320], [320, 220]] as const) expect(seguirLinea(t, [], 300, y, 12)!.tramos.some((q) => Math.abs(q.de[1] - otro) < 3 && Math.abs(q.a[1] - otro) < 3), `hasta ${largo}, tocando en ${y}`).toBe(false);
    }
  });

  it('la malla de un cable blindado cruza el cable y termina un poco después: no los une. Un punto chico, sí', async () => {
    const dibujo = (hasta: number) => dosBloques().bloque(300, 420, 120, 100).linea(180, 200, 600, 200).linea(360, hasta, 360, 420);
    expect(llega(seguirLinea(await dibujo(194).leer(), [], 250, 200, 20))).toEqual(['caja', 'caja']);
    expect(llega(seguirLinea(await dibujo(200).unir(360, 200, 4).leer(), [], 250, 200, 20))).toEqual(['caja', 'caja', 'caja']);
  });

  it('en una hoja altísima las letras y los cables miden lo mismo que en una normal', async () => {
    const t = await hoja({ w: 800, h: 6000 }).bloque(60, 5000, 120, 160).bloque(600, 5000, 120, 160).linea(180, 5080, 300, 5080).palabra(304, 5075, 12, { cable: true }).linea(414, 5080, 600, 5080).leer();
    expect(llega(seguirLinea(t, [], 350, 5080, 24))).toEqual(['caja', 'caja']);
  });
});

describe('un punto de unión grande', () => {
  // En una hoja de este ancho, desde 17 píxeles el punto corta las líneas en su borde y parece una pieza pintada.
  const grandes = [6, 8, 9, 10, 11, 13], tres = (h = hoja()) => dosPiezas(h).caja(600, 50, 80, 60).linea(140, 110, 140, 250);
  const disco = (h: ReturnType<typeof hoja>, x: number, y: number, r: number, c: Color) => { for (let j = -r; j < r; j++) { const w = Math.round(Math.sqrt(r * r - (j + 0.5) ** 2)); h.bloque(x + 0.5 - w, y + j, w * 2, 1, c); } return h; };

  it.each(grandes)('de %i píxeles de radio, une las tres líneas que le llegan', async (r) => {
    const t = await tres().linea(140, 250, 640, 250).linea(640, 110, 640, 250).linea(540, 250, 540, 400).unir(540, 250, r).leer();
    for (const [x, y] of [[200, 250], [600, 250], [540, 330]] as const) expect(llega(seguirLinea(t, [A, B, C], x, y, 20))).toEqual(['A', 'B', 'C']);
  });

  it.each(grandes)('de %i píxeles de radio, en una esquina, en una cruz y en el medio de una línea', async (r) => {
    const t = await tres().linea(140, 250, 540, 250).linea(540, 250, 540, 400).unir(140, 250, r).unir(540, 250, r).unir(340, 250, r).leer();
    for (const x of [200, 440]) expect(llega(seguirLinea(t, [A, B], x, 250, 20))).toEqual(['A', 'B']);
    const cruz = await tres().linea(140, 250, 740, 250).linea(540, 180, 540, 400).unir(540, 250, r).leer();
    expect(llega(seguirLinea(cruz, [A, B, C], 200, 250, 20))).toEqual(['A', 'B', 'fin', 'fin']);
  });

  it('pegado a la línea de otro cable, no se une a ella ni parece una masa', async () => {
    for (const r of [10, 12, 15, 18]) {
      const t = await tres(hoja({ w: 1800, h: 700 })).linea(140, 250, 540, 250).linea(540, 250, 540, 400).linea(60, 250 + r + 7, 740, 250 + r + 7).unir(200, 250, r).unir(540, 250, r).leer();
      expect(llega(seguirLinea(t, [A, B], 300, 250, 20))).toEqual(['A', 'B']);
      expect(llega(seguirLinea(t, [A, B], 700, 250 + r + 7, 20))).toEqual(['fin', 'fin']);
    }
  });

  it('de color, si es del color de sus líneas', async () => {
    const h = hoja({ tinta: [0, 140, 220] }), t = await tres(h).linea(140, 250, 640, 250).linea(640, 110, 640, 250).linea(540, 250, 540, 400).unir(540, 250, 10).leer();
    expect(llega(seguirLinea(t, [A, B, C], 200, 250, 20))).toEqual(['A', 'B', 'C']);
  });

  it('un borne de color, una ficha cuadrada y un redondel con su número son piezas: ahí termina el cable', async () => {
    const camino = () => tres().linea(140, 250, 540, 250).linea(540, 250, 540, 400), sigue = async (h: ReturnType<typeof hoja>) => llega(seguirLinea(await h.leer(), [A, B], 200, 250, 20));
    expect(await sigue(disco(camino(), 340, 250, 10, [250, 220, 0]))).toEqual(['A', 'caja']);
    expect(await sigue(disco(camino(), 540, 250, 10, [0, 150, 230]))).toEqual(['A', 'caja']);
    expect(await sigue(camino().bloque(331, 241, 19, 19, [30, 30, 30]))).toEqual(['A', 'caja']);
    expect(await sigue(disco(camino(), 340, 250, 12, [30, 30, 30]).palabra(337, 245, 1, { c: BLANCO }))).not.toContain('B');
  });

  it('dos cables que llegan a la esquina de una misma pieza siguen siendo dos', async () => {
    const t = await hoja({ w: 920, papel: 255 }).bloque(300, 200, 120, 90).linea(100, 212, 306, 212).linea(310, 60, 310, 208).leer();
    expect(seguirLinea(t, [], 200, 212, 20)!.finales.every((f) => f.y > 190)).toBe(true);
    expect(seguirLinea(t, [], 310, 120, 20)!.finales.every((f) => f.x > 290)).toBe(true);
  });

  it('si las líneas no le llegan al centro, no las une', async () => {
    const t = await tres().linea(140, 250, 335, 250).linea(345, 258, 540, 258).linea(540, 258, 540, 400).unir(340, 254, 12).leer();
    expect(llega(seguirLinea(t, [A, B], 200, 250, 20))).toEqual(['A', 'caja']);
  });
});

describe('una hoja apretada', () => {
  const sube = (v: Seguida | null, y: number) => v!.tramos.some((q) => Math.min(q.de[1], q.a[1]) < y);

  it('un punto de unión con un texto o un fusible a tres píxeles sigue siendo un punto', async () => {
    const T = () => hoja().bloque(60, 220, 60, 60).linea(120, 250, 400, 250).linea(400, 250, 400, 400).bloque(360, 400, 80, 60).unir(400, 250, 6);
    const conTexto = await T().palabra(410, 245, 5, { cable: true }).linea(456, 250, 600, 250).bloque(600, 220, 60, 60).leer();
    for (const [x, y] of [[250, 250], [400, 330], [520, 250]] as const) expect(llega(seguirLinea(conTexto, [], x, y, 15)), `texto ${x},${y}`).toEqual(['caja', 'caja', 'caja']);
    const conFusible = await T().linea(400, 250, 410, 250).bloque(410, 240, 60, 20, ROJO).linea(470, 250, 600, 250).bloque(600, 220, 60, 60).leer();
    for (const [x, y] of [[250, 250], [400, 330]] as const) expect(llega(seguirLinea(conFusible, [], x, y, 15)), `fusible ${x},${y}`).toEqual(['caja', 'caja', 'caja']);
  });

  it('un punto de unión que se leyó como una letra sigue siendo un punto', async () => {
    for (const r of [5, 6, 7]) {
      // La letra no está dibujada: solo dicen que ahí hay una.
      const h = hoja().palabra(398, 246, 1, { c: [245, 245, 245] }).bloque(60, 220, 60, 60).linea(120, 250, 600, 250).bloque(600, 220, 60, 60).linea(400, 250, 400, 400).bloque(360, 400, 80, 60);
      const t = await h.unir(400, 250, r).leer();
      for (const [x, y] of [[250, 250], [520, 250], [400, 330]] as const) expect(llega(seguirLinea(t, [], x, y, 15)), `punto de ${r}, desde ${x},${y}`).toEqual(['caja', 'caja', 'caja']);
    }
  });

  it('un cable que pasa rozando el punto de otros dos no es de ellos', async () => {
    // El punto es del cable a rayitas y del que sube. El otro, liso, pasa pegado y lo toca, pero no le llega al centro.
    for (const [r, lejos, g] of [[5, 7, 3], [5.5, 5, 4], [6, 5, 4], [6.5, 5, 3], [6.5, 5, 4], [7, 5, 4], [7, 6, 4]] as const) {
      const h = hoja({ h: 400 }).linea(400, 50, 400, 320).unir(400, 150, r).bloque(60, 149 - lejos, 640, g);
      for (let x = 60; x < 700; x += 14) h.bloque(x, 149, 9, 4);
      const v = seguirLinea(await h.leer(), [], 650, 149 - lejos, 5)!;
      expect(v.tramos.every((q) => Math.abs(q.de[0] - q.a[0]) > 20), `punto de ${r} a ${lejos}`).toBe(true);
    }
  });

  it('un cable que toca el borde del punto enorme de otros dos tampoco es de ellos', async () => {
    // El punto corta la línea que baja justo donde la cruza el otro cable, y parece que terminara ahí.
    for (const r of [12, 14, 16]) {
      const h = hoja().bloque(60, 180, 60, 40).linea(120, 200, 600, 200).bloque(600, 180, 60, 40), y = 200 + r + 2;
      h.bloque(360, 60, 80, 40).linea(400, 100, 400, 420).bloque(340, 420, 100, 80).linea(400, y, 500, y).linea(500, y, 500, 420).bloque(470, 420, 80, 80);
      expect(llega(seguirLinea(await h.unir(400, y, r).leer(), [], 250, 200, 20)), `punto de ${r}`).toEqual(['caja', 'caja']);
    }
  });

  it('un fusible con las letras casi en el borde es una pieza: el cable termina ahí', async () => {
    const h = dosPiezas().linea(140, 110, 140, 250).linea(140, 250, 540, 250).linea(540, 250, 540, 400).bloque(300, 243, 50, 14, ROJO).palabra(303, 245, 5, { c: ROJO });
    for (let i = 0; i < 7; i++) h.bloque(304 + i * 6, 245, 2, 10, BLANCO);
    const t = await h.leer();
    for (const [x, pieza] of [[220, 'A'], [450, 'B']] as const) expect(llega(seguirLinea(t, [A, B], x, 250, 20)), `desde ${pieza}`).toEqual([pieza, 'caja']);
    expect(t.pintadas.some((k) => Math.abs(k.x - 300) < 3 && Math.abs(k.ancho - 50) < 5 && Math.abs(k.y - 243) < 3 && Math.abs(k.alto - 14) < 4)).toBe(true);
  });

  it('la franja que queda al lado de los números de una ficha no une los cables que llegan', async () => {
    const h = hoja().bloque(500, 100, 100, 210, ROJO);
    for (let i = 0; i < 5; i++) h.bloque(507, 108 + i * 40, 60, 26, BLANCO).palabra(520, 116 + i * 40, 2).bloque(490, 113 + i * 40, 10, 16, ROJO).linea(80 + i * 20, 121 + i * 40, 490, 121 + i * 40);
    const t = await h.leer();
    for (let i = 1; i < 5; i++) expect(sube(seguirLinea(t, [], 300, 121 + i * 40, 15), 121 + i * 40 - 16), `cable ${i}`).toBe(false);
  });

  it('una columna de redondeles de color no es un cable', async () => {
    const h = hoja();
    for (let i = 0; i < 8; i++) h.linea(80 + i * 12, 100 + i * 20, 500, 100 + i * 20).unir(508, 100 + i * 20, 9, [240, 220, 20]);
    const t = await h.leer();
    for (let i = 1; i < 8; i++) expect(sube(seguirLinea(t, [], 300, 100 + i * 20, 8), 100 + i * 20 - 16), `cable ${i}`).toBe(false);
  });
});

describe('una pieza pegada a una unión', () => {
  const pone = (s: Seguida | null) => s!.finales.map((f) => `${f.que} ${Math.round(f.x / 10)},${Math.round(f.y / 10)}`).sort();

  // Con un punto de 7 píxeles de radio a 1, 2 o 3 del fusible, todavía se detiene antes: dice de menos, nada falso.
  it.each([[0, [5, 6, 7]], [1, [5, 6]], [2, [5, 6]], [4, [5, 6, 7]]] as [number, number[]][])('un fusible a %i píxeles del punto: el cable llega a él y también sigue por el otro lado', async (hueco, radios) => {
    for (const r of radios) {
      const x = 382 + hueco + r, h = hoja({ w: 920, papel: 255 }).bloque(600, 140, 90, 200).bloque(100, 300, 90, 120).bloque(304, 252, 78, 18, ROJO).linea(190, 261, 304, 261).linea(x - r - 4, 261, 600, 261).linea(x, 261, x, 330).linea(190, 330, x, 330);
      const donde = pone(seguirLinea(await h.unir(x, 261, r).leer(), [], 500, 261, 24));
      expect(donde).toContain('caja 60,26');
      expect(donde).toContain('caja 19,33');
      expect(donde.some((d) => /^caja (38|39|40),26$/.test(d))).toBe(true);
    }
  });

  it.each([14, 16, 20])('fusibles colgados de una línea larga, con su punto y un tramito de %i píxeles', async (tramo) => {
    const h = hoja({ h: 900 }).bloque(500, 60, 120, 80).linea(200, 100, 500, 100).linea(200, 100, 200, 760);
    for (const y of [220, 400, 580]) h.bloque(200 + tramo, y - 9, 70, 18, ROJO).linea(200, y, 200 + tramo, y).unir(200, y, 6);
    const donde = pone(seguirLinea(await h.leer(), [], 350, 100, 20));
    for (const y of [22, 40, 58]) expect(donde.filter((d) => new RegExp(`^caja 2[0-2],${y}$`).test(d))).toHaveLength(1);
  });

  it.each([5, 7, 12])('con un tramito de %i píxeles se detiene en el primer fusible: dice de menos, pero nada falso', async (tramo) => {
    const h = hoja({ h: 900 }).bloque(500, 60, 120, 80).linea(200, 100, 500, 100).linea(200, 100, 200, 760);
    for (const y of [220, 400, 580]) h.bloque(200 + tramo, y - 9, 70, 18, ROJO).linea(200, y, 200 + tramo, y).unir(200, y, 6);
    expect(pone(seguirLinea(await h.leer(), [], 350, 100, 20))).toEqual(['caja 20,21', 'caja 50,10']);
  });

  it('si la línea cruza el tramito sin un punto, o pasa al lado sin tocar la pieza, no llega a ella', async () => {
    const h = hoja().linea(200, 60, 200, 540).bloque(212, 211, 70, 18, ROJO).linea(60, 220, 212, 220).bloque(212, 391, 70, 18, ROJO);
    expect(pone(seguirLinea(await h.leer(), [], 200, 130, 20))).toEqual(['fin 20,54', 'fin 20,6']);
  });

  it.each([8, 12, 20])('donde la línea dobla, a %i píxeles de una pieza, también llega a ella', async (tramo) => {
    const h = hoja({ w: 900 }).bloque(60, 180, 104, 200).bloque(600, 190, 60, 60).bloque(600, 290, 60, 60), x = 164 + tramo;
    const donde = pone(seguirLinea(await h.linea(164, 220, 600, 220).linea(x, 220, x, 320).linea(x, 320, 600, 320).leer(), [], 400, 320, 20));
    expect(donde).toEqual(['caja 16,22', 'caja 60,22', 'caja 60,32']);
  });

  it('una esquina al lado de una pieza, sin tocarla, no llega a ella', async () => {
    const h = hoja({ w: 900 }).bloque(60, 180, 90, 200).bloque(600, 190, 60, 60).bloque(600, 290, 60, 60);
    for (const x of [160, 166, 175]) expect(pone(seguirLinea(await h.linea(x, 220, 600, 220).linea(x, 220, x, 320).linea(x, 320, 600, 320).leer(), [], 400, 320, 20))).toEqual(['caja 60,22', 'caja 60,32']);
  });
});

describe('los cables que llegan a una pieza', () => {
  it('los encuentra desde afuera de su borde, y no cuenta los que pasan de largo', async () => {
    const t = await hoja().bloque(300, 200, 160, 120).linea(100, 230, 300, 230).linea(460, 290, 700, 290).linea(100, 400, 700, 400).linea(380, 320, 380, 400).leer(), c = t.cajas.find((k) => Math.abs(k.x - 300) < 6 && Math.abs(k.ancho - 160) < 12)!;
    const llegan = dondeLlegan(t, c).map(([x, y]) => (x < 300 ? 'izquierda' : x > 460 ? 'derecha' : y > 320 ? 'abajo' : 'adentro'));
    expect(llegan.sort()).toEqual(['abajo', 'derecha', 'izquierda']);
    for (const [x, y] of dondeLlegan(t, c)) expect(seguirLinea(t, [], x, y, t.grueso)?.finales.some((f) => f.caja?.x === c.x)).toBe(true);
  });
});
