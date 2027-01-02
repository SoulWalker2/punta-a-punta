#!/usr/bin/env node
// La app instalada en un Android simulado: tocar con el dedo, guardar, cerrar, leer una etiqueta y actualizar encima,
// todo en modo avión.
//
//   node e2e/aparatos/telefono.mjs <app.apk> [<la misma con un número de versión más alto>.apk]
//
// Hace falta un emulador encendido y un APK hecho con «scripts/compilar-android.sh simulador». En un teléfono de verdad
// no corre: desinstala, borra copias y cambia ajustes.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { _android } from '@playwright/test';
import { X, pdfDePrueba } from '../pdf-de-prueba.ts';
import { CAPTURAS, abrirNotas, cortar, esperar, exigir, hasta, paso, pestana, seguirEnUnPdf, terminar, unCarroConManual, versionQueDice } from './comun.mjs';

const [apk, apkNuevo] = process.argv.slice(2);
if (!apk) { console.error('Uso: node e2e/aparatos/telefono.mjs <app.apk> [<versión siguiente>.apk]'); process.exit(2); }
const APP = 'app.codigomotor.taller.prueba', ACTIVIDAD = `${APP}/app.codigomotor.taller.MainActivity`;
const LENTO = Number(process.env.LENTO ?? 1); // sin aceleración, el simulador va muchas veces más despacio

/** Si el simulador se muere, `adb` no avisa: se queda esperando para siempre. Con un límite, la prueba termina y dice cómo quedó el simulador. */
function sinSimulador(porque) {
  try { console.log(`Lo último que dijo el simulador:\n${readFileSync('/tmp/simulador.log', 'utf8').split('\n').slice(-25).join('\n')}`); } catch { /* lo encendió otro */ }
  // Si lo cerró la máquina, por falta de memoria o por una falla, queda escrito en su registro.
  const nucleo = String(spawnSync('sudo', ['-n', 'dmesg'], { maxBuffer: 1 << 26, timeout: 10_000 }).stdout ?? '').split('\n').filter((l) => /oom|killed process|segfault|traps:/i.test(l)).slice(-8);
  if (nucleo.length) console.log(`Lo que dijo la máquina:\n${nucleo.join('\n')}`);
  cortar(porque);
}
setTimeout(() => sinSimulador(`Pasaron ${20 * LENTO} minutos y no terminó`), 20 * 60_000 * LENTO).unref();
function adb(...args) {
  const r = spawnSync('adb', args, { maxBuffer: 1 << 28, timeout: 180_000 * LENTO });
  if (r.error?.code === 'ETIMEDOUT') sinSimulador(`El simulador dejó de contestar: «adb ${args.slice(0, 4).join(' ')}» esperó ${180 * LENTO} s`);
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`adb ${args.join(' ')}: ${r.stderr}${r.stdout}`.trim());
  return r.stdout;
}
const sh = (...args) => adb('shell', ...args).toString();
const foto = (nombre) => writeFileSync(join(CAPTURAS, `telefono-${nombre}.png`), adb('exec-out', 'screencap', '-p'));
const alFrente = () => /(?:topResumedActivity|mResumedActivity|ResumedActivity)[=:].*?([\w.]+)\/([\w.$]+)/.exec(sh('dumpsys', 'activity', 'activities'));

let page, origen = null; // la página no empieza arriba de todo: primero está la barra de la hora
async function abrir(con = []) {
  sh('am', 'start', '-n', ACTIVIDAD, ...con);
  const [aparato] = await _android.devices({ omitDriverInstall: true });
  aparato.setDefaultTimeout(90_000 * LENTO);
  page = await hasta('la app abre su ventana', async () => {
    const p = await (await aparato.webView({ pkg: APP }, { timeout: 60_000 * LENTO })).page();
    await p.evaluate(() => document.readyState); // la ventana de antes de cerrar puede seguir un rato en la lista: esa ya no contesta
    return p;
  }, 150 * LENTO);
  page.setDefaultTimeout(20_000 * LENTO);
  await page.locator('.nav').waitFor({ timeout: 90_000 * LENTO });
  if (!origen) origen = await hasta('se sabe dónde empieza la página', () => { sh('uiautomator', 'dump', '/sdcard/ventana.xml'); return /class="android\.webkit\.WebView"[^>]*bounds="\[(\d+),(\d+)\]/.exec(sh('cat', '/sdcard/ventana.xml'))?.slice(1).map(Number); }, 60 * LENTO);
}
const cerrar = async () => { sh('am', 'force-stop', APP); await esperar(1000); };

/** Un toque de verdad, por el sistema: pasa por los mismos lugares que el dedo. */
async function dedo(lugar) {
  await lugar.scrollIntoViewIfNeeded();
  const c = await lugar.boundingBox(), escala = await page.evaluate(() => devicePixelRatio);
  sh('input', 'tap', String(Math.round(origen[0] + (c.x + c.width / 2) * escala)), String(Math.round(origen[1] + (c.y + c.height / 2) * escala)));
}
const volver = () => sh('input', 'keyevent', '4');
const notas = async () => { await pestana(page, 'Notas'); return page.locator('.nota').allInnerTexts(); };
const conFoto = { alFallar: async () => foto(`falla-${Date.now()}`) };

/** Una etiqueta inventada: el número escrito y en código de barras (Code 39). */
const etiqueta = async (numero, codigo) => {
  const BARRAS = { 0: 'nnnwwnwnn', 6: 'nnwwwnnnn', 9: 'nnwwnnwnn', X: 'nwnnwnnnw', Y: 'wwnnwnnnn', '*': 'nwnnwnwnn' };
  const url = await page.evaluate(({ numero, trazos }) => {
    const c = Object.assign(document.createElement('canvas'), { width: 1400, height: 800 }), x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, 1400, 800); x.fillStyle = '#111';
    x.font = 'bold 110px sans-serif'; x.fillText(numero, 90, 190);
    let px = 90;
    for (const t of trazos) { [...t].forEach((a, i) => { const w = a === 'w' ? 15 : 6; if (i % 2 === 0) x.fillRect(px, 330, w, 300); px += w; }); px += 6; }
    return c.toDataURL('image/png');
  }, { numero, trazos: [...`*${codigo}*`].map((l) => BARRAS[l]) });
  return { name: 'etiqueta.png', mimeType: 'image/png', buffer: Buffer.from(url.split(',')[1], 'base64') };
};

// ------------------------------------------------------------------------------------------------

if (!['ro.boot.qemu', 'ro.kernel.qemu'].some((p) => sh('getprop', p).trim() === '1') && !/ranchu|goldfish/.test(sh('getprop', 'ro.hardware'))) {
  console.error('✘ Lo que está conectado no es un simulador. Esta prueba borra copias de seguridad: no la corras en un teléfono de verdad.'); process.exit(2);
}
try { adb('uninstall', APP); } catch { /* no estaba */ }
try { sh('rm', '-f', '/sdcard/Documents/respaldo-taller*.vwnotas'); } catch { /* no había */ }
sh('cmd', 'connectivity', 'airplane-mode', 'enable');

await paso('Se instala', () => { adb('install', '-r', apk); }, { imprescindible: true });

// Recién prendido, el simulador trabaja en sus cosas con el procesador lleno, y Android llega a decir que la app no responde.
const carga = () => Number(/load average:\s*([\d.]+)/.exec(sh('uptime'))?.[1] ?? 0), alPrincipio = carga();
await hasta('el teléfono termina de arrancar', () => carga() < 4, 180).catch(() => {});
console.log(`  Carga del teléfono: ${alPrincipio} al prenderlo, ${carga()} al empezar`);

// Todo se dibuja con el navegador interno de Android. Si es muy viejo, la app no puede andar y lo tiene que decir.
const minimo = JSON.parse(readFileSync(join(import.meta.dirname, '../../capacitor.config.json'), 'utf8')).android.minWebViewVersion;
const webview = Number(/Current WebView package.*?,\s*(\d+)\./.exec(sh('dumpsys', 'webviewupdate'))?.[1]);
if (webview < minimo) {
  await paso(`Con un WebView viejo (${webview}) explica qué actualizar`, async () => {
    sh('am', 'start', '-n', ACTIVIDAD);
    await hasta('se ve el aviso', () => { sh('uiautomator', 'dump', '/sdcard/ventana.xml'); return sh('cat', '/sdcard/ventana.xml').includes('Falta actualizar'); }, 90 * LENTO);
    foto('webview-viejo');
  }, conFoto);
  terminar();
}

await paso('Abre en modo avión, recién instalada', async () => { await abrir(); foto('1-carros'); return `Android ${sh('getprop', 'ro.build.version.release').trim()}, ${await page.evaluate(() => /Chrome\/[\d.]+/.exec(navigator.userAgent)[0])}`; }, { imprescindible: true, ...conFoto });

await paso('Con el dedo: abre el auto, toca S1 y guarda lo que marcó', async () => {
  await dedo(page.locator('[data-auto="demo-inventado"] .btn.lleno').first());
  await page.locator('.lienzo .mundo').waitFor();
  await esperar(500 * LENTO);
  await dedo(page.locator('[data-pieza="s1"]').first());
  await page.locator('.ficha').waitFor();
  await esperar(600 * LENTO);
  foto('2-circuito');
  const prueba = page.locator('[data-prueba="s1-alimentacion"]');
  if (!(await prueba.locator('.dentro').count())) await dedo(prueba.locator('> button'));
  await dedo(prueba.locator('.campo'));
  await esperar(1500 * LENTO);
  sh('input', 'text', '4,97');
  await hasta('el número entra en el campo', async () => (await prueba.locator('.campo').inputValue()) === '4,97', 20 * LENTO);
  foto('3-teclado');
  await dedo(prueba.getByRole('button', { name: 'Guardar' }));
  await page.locator('.veredicto').waitFor();
  exigir((await page.locator('.veredicto').innerText()).includes('dentro'), 'No dijo que está dentro');
  // El teclado de verdad tarda en irse. Cuando termina, se ven los dos números y el resultado entero. El marco del tester puede quedar cortado: no siempre entra.
  await hasta('los números del tester y el resultado quedan a la vista', () => page.evaluate(() => {
    const caja = (q) => document.querySelector(q).getBoundingClientRect(), desde = caja('.ficha > header').bottom - 1, tope = caja('.ficha').bottom + 1;
    return caja('[data-prueba="s1-alimentacion"] .lectura .g').top >= desde && caja('.veredicto').top >= desde && caja('.veredicto').bottom <= tope;
  }), 15 * LENTO);
  await esperar(400 * LENTO);
  foto('4-medida');
}, { imprescindible: true, ...conFoto });

await paso('El botón de volver cierra la ficha, no la app', async () => {
  for (let i = 0; i < 3 && (await page.locator('.ficha').count()); i++) { volver(); await esperar(1500 * LENTO); }
  exigir(!(await page.locator('.ficha').count()), 'La ficha sigue abierta');
  exigir(alFrente()?.[1] === APP, `Al frente está ${alFrente()?.[1]}`);
}, conFoto);

await paso('Se cierra de golpe y al volver la nota sigue, en el mismo auto', async () => {
  await cerrar(); await abrir();
  await page.locator('.lienzo .mundo').waitFor();
  const n = await notas();
  exigir(n.length === 1 && n[0].includes('4,97 V'), `Hay ${n.length} notas`);
}, { imprescindible: true, ...conFoto });

let copia, dejada;
await paso('Al salir deja la copia en Documentos, y la copia está sana', async () => {
  sh('input', 'keyevent', '3');
  await hasta('aparece la copia', () => sh('ls', '/sdcard/Documents/').includes('respaldo-taller.vwnotas'), 30 * LENTO);
  await esperar(1500 * LENTO);
  copia = adb('exec-out', 'cat', '/sdcard/Documents/respaldo-taller.vwnotas');
  const eventos = abrirNotas(copia);
  exigir(eventos.length === 1 && eventos[0].equipo === 'telefono', JSON.stringify(eventos));
  await abrir();
}, conFoto);

await paso('Exportar abre la lista para compartir', async () => {
  await pestana(page, 'Notas');
  await page.getByRole('button', { name: 'Exportar para la IA' }).click();
  await page.getByRole('button', { name: 'Mandar el archivo' }).click();
  const donde = await hasta('se abre el cuadro de compartir', () => { const a = alFrente(); return a && a[1] !== APP && a[2]; }, 40 * LENTO);
  await esperar(1000 * LENTO); foto('5-compartir');
  volver(); await esperar(2000 * LENTO);
  exigir(alFrente()?.[1] === APP, 'No volvió a la app');
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  return donde.split('.').pop();
}, conFoto);

await paso('Lee el número y el código de barras de una foto, sin internet', async () => {
  await pestana(page, 'Computadora');
  const f = page.locator('[data-etiqueta]');
  await f.locator('input[type="file"]').last().setInputFiles(await etiqueta('000 906 000 XY', '000906000XY'));
  await f.locator('.leido').waitFor({ timeout: 90_000 * LENTO });
  await f.locator('.leido').scrollIntoViewIfNeeded(); foto('6-etiqueta');
  const t = (await f.locator('.leido').innerText()).replace(/\s+/g, ' ');
  exigir(/000 ?906 ?000 ?XY/.test(t), `Leyó: ${t}`);
}, conFoto);

await paso('Abre la cámara para leer un código y se puede cancelar', async () => {
  sh('pm', 'grant', APP, 'android.permission.CAMERA');
  await page.getByRole('button', { name: 'Leer el código de barras o QR' }).click();
  await esperar(5000 * LENTO); foto('7-camara');
  const abierta = await page.locator('.lector').count();
  if (abierta) await page.locator('.lector').getByRole('button', { name: 'Cancelar' }).click();
  exigir(!(await page.locator('html.escaneando').count()), 'La app quedó transparente');
  exigir(alFrente()?.[1] === APP, 'La app se cerró');
  return abierta ? 'la cámara abrió' : 'este simulador no tiene cámara: avisó y siguió';
}, conFoto);

await paso('Abre un PDF, lee lo que dice y sigue un cable de una hoja a la otra', async () => { await seguirEnUnPdf(page, pdfDePrueba()); foto('8-pdf'); }, conFoto);

await paso('Lee lo que dice la foto de un diagrama, sin internet', async () => {
  // La misma hoja, pero como imagen: aquí no hay textos que traer, los tiene que leer el teléfono.
  const url = await page.evaluate(async () => {
    const i = document.querySelector('img.lamina'), c = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }), x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); await i.decode(); x.drawImage(i, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.85);
  });
  await page.getByRole('button', { name: 'Cerrar ficha' }).click();
  await page.getByRole('button', { name: 'Agregar un diagrama' }).click();
  await page.locator('[data-prueba="elegir-diagrama"]').setInputFiles({ name: 'foto.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(url.split(',')[1], 'base64') });
  await page.locator('.esquinas img').waitFor();
  await page.getByRole('button', { name: 'Seguir', exact: true }).click();
  await page.getByRole('button', { name: 'Alemán' }).click();
  await page.getByRole('button', { name: 'Guardar' }).click();
  await hasta('se ve la foto', async () => (await page.locator('.cab p').innerText()) === 'Foto del diagrama', 90 * LENTO);
  await page.locator('.ocupado').waitFor({ state: 'detached' });
  await esperar(2500 * LENTO);
  const m = await page.locator('.lienzo .mundo').boundingBox();
  await page.mouse.click(m.x + m.width * X(4) / 842, m.y + m.height * 150 / 595);
  await page.locator('.ficha').waitFor();
  await esperar(1500 * LENTO); foto('9-foto');
  const t = (await page.locator('.ficha').innerText()).replace(/\s+/g, ' ');
  exigir(/J17/.test(t) && /rojo con raya negra/.test(t), `La ficha dice: ${t.slice(0, 300)}`);
}, conFoto);

await paso('«Abrir con» y «Compartir», desde otra app', async () => {
  // Un PDF en Descargas y la dirección que le da Android: es lo mismo que hacen WhatsApp y Archivos.
  const local = join(CAPTURAS, 'manual-de-prueba.pdf'), titulo = () => page.getByRole('heading', { name: '¿Qué hojas quieres?' });
  writeFileSync(local, pdfDePrueba());
  adb('push', local, '/sdcard/Download/manual-de-prueba.pdf');
  sh('content call --uri content://media --method scan_volume --arg external_primary');
  const id = await hasta('Android conoce el archivo', () => /_id=(\d+)/.exec(sh(`content query --uri content://media/external/file --projection _id --where "_display_name='manual-de-prueba.pdf'"`))?.[1], 40 * LENTO);
  const archivo = `content://media/external/file/${id}`, dar = ['-t', 'application/pdf', '--grant-read-uri-permission'];
  const llego = async () => {
    await titulo().waitFor();
    exigir((await page.locator('.capa').innerText()).includes('manual de prueba, 3 hojas'), 'No trajo el nombre del archivo');
    await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
    await titulo().waitFor({ state: 'detached' });
  };
  // Con la app cerrada, y después con la app ya abierta.
  await cerrar();
  await abrir(['-a', 'android.intent.action.VIEW', '-d', archivo, ...dar]);
  await titulo().waitFor(); foto('10-abrir-con');
  await llego();
  sh('am', 'start', '-n', ACTIVIDAD, '-a', 'android.intent.action.SEND', '--eu', 'android.intent.extra.STREAM', archivo, ...dar);
  await llego();
}, { alFallar: async () => { await conFoto.alFallar(); await cerrar(); await abrir(); } });

if (apkNuevo) await paso('La versión siguiente se instala encima, y las notas y los diagramas siguen', async () => {
  const antes = await versionQueDice(page), habia = (await notas()).length;
  // Cerrada: si no, por un momento quedan dos ventanas y no se sabe cuál se está mirando.
  await cerrar();
  adb('install', '-r', apkNuevo);
  await abrir();
  const despues = await versionQueDice(page), n = await notas();
  exigir(despues !== antes, `Sigue diciendo ${despues}`);
  exigir(n.length === habia && n.some((t) => t.includes('4,97 V')), `Había ${habia} notas y después de actualizar hay ${n.length}`);
  await pestana(page, 'Circuito');
  await page.locator('.lienzo .lamina').first().waitFor();
  return `${antes} → ${despues}`;
}, conFoto);

await paso('Desinstalada y vuelta a instalar, recupera todo de la copia', async () => {
  await cerrar();
  adb('uninstall', APP); adb('install', '-r', apkNuevo ?? apk);
  dejada = adb('exec-out', 'cat', '/sdcard/Documents/respaldo-taller.vwnotas');
  await abrir();
  exigir(!(await notas()).length, 'Tenía notas sin haberlas recuperado');
  await page.locator('[data-prueba="abrir-archivo"]').first().setInputFiles({ name: 'respaldo-taller.vwnotas', mimeType: 'application/octet-stream', buffer: copia });
  await hasta('vuelven las notas', async () => (await notas()).some((t) => t.includes('4,97 V')), 30 * LENTO);
}, conFoto);

await paso('La copia de la instalación anterior no se pisa: escribe otra al lado', async () => {
  await pestana(page, 'Carros');
  await page.getByRole('button', { name: 'Ajustes y copia de seguridad' }).click();
  await page.getByRole('button', { name: 'Hacer una copia ahora' }).click();
  const t = await hasta('avisa dónde quedó', async () => /en Documentos, (respaldo-taller[\w-]*\.vwnotas)/.exec(await page.locator('body').innerText())?.[1], 30 * LENTO);
  foto('11-ajustes');
  exigir(t === 'respaldo-taller-2.vwnotas', t);
  // La siguiente reemplaza esa misma, y la de antes sigue igual.
  const cuando = () => sh('stat', '-c', '%Y', `/sdcard/Documents/${t}`).trim(), antes = cuando();
  await esperar(1500);
  await page.getByRole('button', { name: 'Hacer una copia ahora' }).click();
  await hasta('la reemplaza', () => cuando() !== antes, 30 * LENTO);
  await esperar(1500 * LENTO);
  const hay = sh('ls', '/sdcard/Documents/').trim().split(/\s+/).filter((n) => n.startsWith('respaldo-taller'));
  exigir(hay.length === 2, hay.join(', '));
  exigir(abrirNotas(adb('exec-out', 'cat', `/sdcard/Documents/${t}`)).length === 1, 'La copia nueva no tiene la nota');
  exigir(adb('exec-out', 'cat', '/sdcard/Documents/respaldo-taller.vwnotas').equals(dejada), 'Cambió la copia de la instalación anterior');
  return t;
}, conFoto);

await paso('Un carro con el manual entero: la lista, una pieza con sus cables y un pin', async () => { const nota = await unCarroConManual(page); foto('12-manual'); return nota; }, conFoto);

await paso('Está en la lista de aplicaciones, con su ícono y su nombre', async () => {
  const [ancho, alto] = /(\d+)x(\d+)/.exec(sh('wm', 'size')).slice(1).map(Number), medio = String(Math.round(ancho / 2));
  sh('input', 'keyevent', '3');
  await hasta('aparece en la lista', async () => {
    await esperar(1500 * LENTO);
    sh('uiautomator', 'dump', '/sdcard/ventana.xml');
    if (/C(ó|&#243;)digo Motor \(prueba\)/.test(sh('cat', '/sdcard/ventana.xml'))) return true;
    sh('input', 'swipe', medio, String(Math.round(alto * 0.75)), medio, String(Math.round(alto * 0.25)), '250');
    return false;
  }, 60 * LENTO);
  await esperar(1000 * LENTO); foto('13-icono');
}, conFoto);

const caidas = adb('logcat', '-d', '-b', 'crash').toString();
const registro = adb('logcat', '-d').toString();
writeFileSync(join(CAPTURAS, 'telefono-registro.txt'), registro);
await paso('No hubo ninguna caída', () => {
  exigir(!caidas.includes(APP), caidas.slice(0, 2000));
  const trabada = registro.split('\n').find((l) => l.includes(`ANR in ${APP}`));
  exigir(!trabada, `Se trabó: ${trabada}`);
});
sh('cmd', 'connectivity', 'airplane-mode', 'disable');
terminar();
