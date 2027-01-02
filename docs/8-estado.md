# En qué está cada cosa

Actualizado el 2/1/2027, con la versión 0.0.1.

El código de las seis fases está escrito. Lo que falta casi siempre es lo mismo: probarlo en el teléfono y en la PC de verdad, y cargar diagramas reales.

| Marca | Quiere decir |
|---|---|
| ✔ | Comprobado con una prueba que se puede repetir |
| ◐ | Comprobado en un aparato simulado, o en una PC de GitHub. Falta el de verdad |
| ○ | Falta, y depende de una persona, de un aparato o de un diagrama |

## Fase 0: que llegue al teléfono y a la PC

| Listo cuando | Estado | Cómo se sabe o qué falta |
|---|---|---|
| La web abre en modo avión | ◐ | `e2e/sin-internet.spec.ts`, con el servidor apagado. Falta publicarla y abrirla en el teléfono |
| Instalar la siguiente encima no pierde las notas | ◐ | En la web, `e2e/sin-internet.spec.ts`. En Android 14 y 16 y en Windows, `e2e/aparatos/`, en GitHub |
| El APK definitivo se arma y sale firmado | ◐ | Ensayado en GitHub el 2/1/2027 con una clave inventada: el nombre, el identificador y la firma salen bien. Falta con la clave de la persona, que se usa recién al publicar |
| El guion de la firma falla con otra clave | ✔ | `pruebas/publicar.test.ts`, con un APK firmado con dos claves |
| El .exe abre en la PC del taller | ◐ | En una PC con Windows de GitHub se instala sin pedir administrador, abre, guarda y se actualiza. Falta la del taller. Anotar aquí si Windows lo bloquea y con cuál de los dos avisos |
| Ninguna clave en el repositorio | ✔ | `herramientas/revisar-publico.mjs`, antes de cada subida |

## Fase 1: fichas, medidas y notas

| Listo cuando | Estado | Cómo se sabe o qué falta |
|---|---|---|
| Los dos ejemplos se importan sin internet | ◐ | `e2e/sin-internet.spec.ts` |
| Un paquete roto se rechaza, dice qué tiene y no toca lo que había | ✔ | Los 10 casos de `datos/casos-rotos.mjs`, contra el validador y contra la app |
| «bulbo», «CKP», «rotação» y «G28» encuentran su pieza | ✔ | `pruebas/dominio.test.ts` |
| Tres toques o menos hasta el valor | ✔ | `e2e/fichas-y-notas.spec.ts` |
| En S1, 3,1 está fuera y 4,97 dentro, con coma o punto | ✔ | `pruebas/dominio.test.ts` y `e2e/fichas-y-notas.spec.ts` |
| Lo exportado pasa `node datos/validar.mjs` | ✔ | Cada prueba que exporta lo revisa |
| Importar dos veces no duplica | ✔ | `pruebas/notas.test.ts` y `e2e/fichas-y-notas.spec.ts` |
| Desinstalar, instalar, recuperar, y vuelve todo con fotos | ◐ | En la web, con fotos. En Android 14 y 16, `e2e/aparatos/telefono.mjs`, desde la copia que quedó en Documentos |
| Ninguna instalación pisa la copia de otra | ◐ | `e2e/aparatos/`, en Android 14 y 16 y en Windows, con una copia ajena puesta antes |
| El mecánico revisó los textos de advertencia | ○ | Los escribió Claude a partir de `docs/3-datos.md`. Nadie del oficio los leyó |

## Fase 2: el circuito que se toca

| Listo cuando | Estado | Cómo se sabe o qué falta |
|---|---|---|
| La tabla de recorridos y la regla general | ✔ | `pruebas/recorrido.test.ts`, también con 300 circuitos inventados al azar |
| Acertar el cable con el dedo 9 de 10 veces | ◐ | Dedo simulado, corrido hasta 5 mm: 55 de 56. Falta un dedo de verdad, y con grasa |
| Cambiar de país cambia c6, c8 y c9, y nada más | ✔ | `pruebas/recorrido.test.ts` y `e2e/circuito.spec.ts` |
| Una lámina de 4000 × 3000 sin tirones | ◐ | 60 cuadros por segundo con el procesador frenado cuatro veces. Falta el teléfono |
| En grises se distingue cada cable | ✔ | Cada cable lleva su sigla escrita |
| En la PC la ficha no tapa el dibujo | ✔ | `e2e/pc.spec.ts` |
| Con el teléfono acostado, el dibujo usa todo el alto | ✔ | `e2e/acostado.spec.ts`, también girándolo con una ficha abierta y con el teclado abierto |

### Seguir una línea en la imagen del diagrama

| Qué | Estado | Cómo se sabe o qué falta |
|---|---|---|
| Sigue el cable tocado sin unirlo con otro | ◐ | En dibujos inventados, 97 % de 9.188 toques y ninguna unión falsa. Con puntos de unión enormes se detiene antes más seguido: `herramientas/lineas/LEEME.md`. En hojas de un manual de verdad se miró a ojo lo que cambiaba con cada arreglo: **quedan unos pocos cables unidos de más, así que manda la imagen**. Falta que lo use alguien del oficio |
| Una pieza de la hoja dice sus cables, y cada cable a dónde va | ◐ | `pruebas/manual.test.ts`, `pruebas/pines.test.ts` y `e2e/laminas.spec.ts`, con un manual inventado. En Android 14, 16 y Windows, `e2e/aparatos/`: de la pieza a sus cables, y de un pin a su cable. Si un número no se leyó, lo dice |
| Encontrar una lámina entre muchas | ✔ | `e2e/laminas.spec.ts`: por sistema, con sus palabras, y de una a la siguiente |
| Un carro con pocas láminas, sin el esquema de la inyección o solo con los pines | ✔ | `e2e/manual-corto.spec.ts`: los nombres largos se leen enteros, y el pin dice por qué no se ve su cable |
| Una lámina abre lista para leer, sin trabar la pantalla | ◐ | `pruebas/encuadre.test.ts` y `e2e/laminas.spec.ts`. En Android 14, 16 y Windows, `e2e/aparatos/` anota si la hoja se leyó en otro hilo y cuánto se trabó la pantalla. Falta el teléfono |
| Abre un PDF, elige hojas y pasa de una a otra | ◐ | `e2e/diagramas.spec.ts`, y en Android 14, 16 y Windows con `e2e/aparatos/`. El PDF es inventado |
| Sus diagramas pasan a otro aparato con el archivo de las notas | ✔ | `e2e/diagramas.spec.ts` |
| Endereza la foto de un papel | ◐ | `e2e/diagramas.spec.ts`, con una foto simulada. Falta una de verdad, con sombra y arrugas |
| Lee los textos de una foto | ◐ | En Android 14 y 16. En la PC y en la web no: ahí solo se buscan los textos de un PDF |
| Abre lo que llega de otra app | ◐ | `e2e/aparatos/telefono.mjs`, con «Abrir con» y «Compartir». Falta con WhatsApp de verdad |

## Fase 3: el primer diagrama de verdad

La pantalla de revisión (se abre desde cada carro, con «Comparar con el diagrama»), el pedido de un auto nuevo y el ciclo de ida y vuelta están hechos y probados con el auto inventado. **No hay ningún circuito real cargado**: falta poner un diagrama en `datos-privados/entrada/` y usar `/cargar-diagrama`.

## Fase 4: las computadoras

| Listo cuando | Estado | Cómo se sabe o qué falta |
|---|---|---|
| `0009?6000X?` encuentra dos y `000906000XY` una | ✔ | `pruebas/dominio.test.ts` y `e2e/computadora.spec.ts` |
| Leer el código de barras de una computadora real en modo avión | ○ | Falta la computadora, con el teléfono |
| Con la etiqueta medio borrada, propone y él decide | ✔ | `pruebas/dominio.test.ts`. Nunca elige sola |
| Cargar una completa desde el teléfono y que vuelva en un paquete | ◐ | `e2e/computadora.spec.ts` hasta el archivo exportado. Falta el paquete de vuelta |
| De un pin a su cable, y de vuelta | ✔ | `e2e/computadora.spec.ts` |
| Girarla en 3D y tocar un pin o una pieza de la placa | ◐ | `e2e/computadora.spec.ts`, dibujada por el procesador. Falta verla con la placa de video de un teléfono |

## Fase 5: que ayude a encontrar la falla

| Listo cuando | Estado | Cómo se sabe o qué falta |
|---|---|---|
| Con un corte en cada cable de la bomba, llega al tramo en tres medidas o menos | ✔ | `pruebas/dominio.test.ts` y `e2e/circuito.spec.ts` |
| Lo usó en una falla real y dijo si le ahorró tiempo | ○ | Falta un circuito real confirmado |
| Las medidas de autos con falla no entran en la referencia | ✔ | `pruebas/dominio.test.ts` |

## Cómo se ve

| Qué | Estado | Cómo se sabe o qué falta |
|---|---|---|
| Elegir el logo y el nombre escrito | ✔ | El 31/12/2026 la persona eligió L6, la luz de motor, y N1 |
| Elegir cómo se ven las pantallas | ✔ | El 31/12/2026: de día el final 2 y de noche el 3, con el tester del 1 también en oscuro. Está en la app: `docs/4-diseno.md` |
| Se lee en todas las pantallas, de día y de noche | ◐ | `e2e/accesibilidad.spec.ts`, y `diseno/atlas/recorrido.mjs` con 23 pantallas. Falta mirarlo en un teléfono de verdad, **sobre todo al sol**: el circuito va siempre sobre un fondo oscuro |

## En qué teléfonos anda

- **Android 8 o más**, con el navegador interno (Android System WebView) en la versión 111 o más, de marzo de 2023. Todas las pruebas de uso se corren también con un Chrome 111 de verdad: `scripts/navegador-viejo.sh`, en GitHub, dentro de *Aparatos*. Si es más viejo, la app explica cómo actualizarlo.
- **La letra grande del sistema** agranda la de la app hasta 130 %. Más que eso no entra en las pantallas y se frena ahí (`MainActivity.java`).
- **Se usó entera en teléfonos simulados con Android 14 y 16**, en modo avión: `e2e/aparatos/telefono.mjs`, en GitHub, porque la nube no puede acelerar el simulador. Toca con el dedo, guarda, cierra, actualiza encima, lee una etiqueta y un código de barras, y recupera la copia. En uno con Android 11 y un navegador interno viejo, explica qué actualizar.
- **Todavía no se abrió en un teléfono de verdad.**

## Lo que después no se puede cambiar

- **El nombre y el `appId`.** La persona eligió «Código Motor» el 30/12/2026, y el identificador es `app.codigomotor.taller`. Se pueden cambiar hasta que el mecánico instale la primera versión firmada. Después, no.
- **El nombre del repositorio público.** Desde el 31/12/2026 es `codigo-motor`, y el privado, `codigo-motor-datos`. Los cambió la persona. Hasta ese día eran `punta-a-punta` y `punta-a-punta-datos`: GitHub reenvía los enlaces viejos mientras no se cree otro repositorio con esos nombres en la cuenta.
- **La clave de firma.** La persona la creó el 2/1/2027 con `node herramientas/crear-clave.mjs` y quedó cargada en los secretos de GitHub. Su huella está en `huella-firma.txt`: desde ahora, sin un APK firmado con esa clave no se publica nada. Todavía no firmó ningún APK.

## Lo que escribió Claude y tiene que revisar alguien del oficio

- Los textos de peligro y de cómo medir.
- La lista de códigos del escáner, `datos/codigos-falla.json`, y la de códigos de los diagramas, `datos/nomenclatura-vw.json`. Tienen sus fuentes, pero las resumió una IA. La app los muestra como «suele ser».

## Avisos conocidos

- `npm audit` marca cuatro avisos moderados en `workbox-build`, que solo trabaja al compilar la web y no va adentro de la app. La corrección que propone vuelve a una versión vieja de `vite-plugin-pwa`: no conviene. Revisar cuando salga una nueva.
- El instalador de Windows no lleva firma pagada: Windows va a avisar que no lo conoce. Qué hacer está en [5-construir-e-instalar.md](5-construir-e-instalar.md).

## Datos de autos y ayudas (31/12/2026)

- **Botones «?»**: listos y probados. Explican magnitudes, estados y funciones de pin. Falta sumarlos en más pantallas si hace falta.
- **Los diagramas reales** van en el repositorio privado, y ahí está en qué quedó cada uno. No llevan zonas marcadas: la app reconoce las piezas y los cables por los textos y las líneas de cada hoja.
