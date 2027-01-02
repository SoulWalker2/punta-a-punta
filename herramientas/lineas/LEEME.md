# Medir qué tan bien sigue una línea

`src/dominio/lineas.ts` sigue los cables en la imagen de una lámina. Antes de cambiarlo, mide; después, mide otra vez.

`generar.py`, `generar_vw.py` y `generar_llenos.py` dibujan diagramas inventados, parecidos a los de taller, y guardan la respuesta correcta. `probar.ts` toca cada cable, como lo haría una persona, y compara.

```
pip install pillow numpy
python herramientas/lineas/generar.py 1 /tmp/a1 3508 4 escaneo      # semilla, salida, ancho, grueso, estilo
python herramientas/lineas/generar.py 2 /tmp/a2 3000 3 color        # estilos: escaneo, torcida, color, limpio
python herramientas/lineas/generar_vw.py 3 /tmp/a3 2600 3 foto        # cables parados, cortados por su texto: limpio, escaneo, foto
python herramientas/lineas/generar_llenos.py 4 /tmp/a4 1680 3 limpio  # piezas pintadas, fusibles, masas y cables con el color escrito encima: limpio, comprimido, foto
PUNTO=4 python herramientas/lineas/generar.py 5 /tmp/a5 1800 3 limpio          # puntos de unión de 4 veces el grueso de la línea; sirve en los tres
MASA=tupida python herramientas/lineas/generar_llenos.py 6 /tmp/a6 1680 3 foto  # el símbolo de masa con las rayas bien juntas
node herramientas/lineas/probar.ts /tmp/a1 /tmp/a2 /tmp/a3 /tmp/a4
ZONAS=no node herramientas/lineas/probar.ts /tmp/a1                  # sin piezas marcadas
TEXTOS=no node herramientas/lineas/probar.ts /tmp/a4                 # sin decirle dónde hay textos
node herramientas/lineas/umbral.ts /tmp/a1 /tmp/a2                   # cuánta tinta hay en un cruce con punto y sin punto
```

Hay tres resultados: **bien**, **corto** (se detuvo antes) y **mal** (unió dos cables distintos). Corto molesta; mal engaña. Un cambio que sube «bien» pero deja algún «mal» no sirve: por eso el programa termina con error si hay uno.

Medido el 30/12/2026 en 51 diagramas, de 1.600 a 4.600 píxeles de ancho, y 5.451 toques:

| Estilo | Bien | Corto | Mal |
|---|---|---|---|
| Escaneado, con ruido y hasta medio grado de giro | 99,0 % | 1,0 % | 0 |
| Torcido entre 1,5 y 3 grados | 97,9 % | 2,1 % | 0 |
| Limpio, como sale de un PDF | 99,7 % | 0,3 % | 0 |
| En color, con cables de dos colores | 92,8 % | 7,2 % | 0 |
| Al estilo de Volkswagen: limpio, escaneado y en foto | 98,7 % | 1,3 % | 0 |

Medido otra vez el 1/1/2027, después de enseñarle a reconocer piezas pintadas, textos y masas:

| Dibujos | Toques | Bien, antes | Bien, ahora | Mal, antes | Mal, ahora |
|---|---|---|---|---|---|
| De línea (los dos primeros), con las piezas marcadas | 1.502 | 94,1 % | 99,3 % | 1 | 1, el mismo |
| De línea, sin marcar | 1.502 | 93,5 % | 99,0 % | 0 | 0 |
| Con piezas pintadas, marcadas | 1.513 | 36,4 % | 99,3 % | 3 | 0 |
| Con piezas pintadas, sin marcar | 1.513 | 22,6 % | 99,3 % | 249 | 0 |
| En color, con cables gruesos de dos colores, marcadas | 1.178 | 45,8 % | 98,9 % | 30 | 0 |

El «mal» que queda no une nada: el dedo simulado cayó más cerca de otro cable que del tramito que se quería tocar, y la app siguió ese otro, entero y bien.

La última fila son nueve dibujos de `generar.py` con el estilo `color`; seis se generaron después de terminar el cambio, para no medir con los mismos que se usaron para hacerlo (en esos seis: de 62,6 a 98,8 %). La tabla de arriba decía 92,8 % porque aquellos dibujos tenían cables más finos: con los gruesos casi siempre se detenía en el primer cruce.

Y el 2/1/2027, después de enseñarle a leer hojas apretadas. Casi todo estaba en los puntos de unión: los de un manual son más grandes que los de los primeros dibujos, y tienen otros cables, textos y fusibles pegados. Con las piezas marcadas:

| Dibujos | Toques | Bien, antes | Bien, ahora | Mal, antes | Mal, ahora |
|---|---|---|---|---|---|
| Los de la tabla anterior, y algunos más | 5.335 | 99,0 % | 99,2 % | 3 | 3, los mismos |
| Con la masa de rayas bien juntas | 245 | 99,6 % | 99,6 % | 0 | 0 |
| De línea, con puntos de 2,5 y 3,2 veces el grueso | 1.100 | 89,3 % | 99,2 % | 0 | 0 |
| De línea, con puntos de 4 y 5 veces | 1.099 | 56,5 % | 81,8 % | 48 | 0 |
| Con piezas pintadas y al estilo de Volkswagen, con puntos de 2,5 y 3,2 | 660 | 90,8 % | 98,0 % | 13 | 0 |
| Con piezas pintadas y al estilo de Volkswagen, con puntos de 4 y 5 | 749 | 75,7 % | 96,1 % | 5 | 0 |

Sin marcar las piezas da lo mismo, medio punto más o menos. De los 60 dibujos con puntos grandes, 20 se hicieron al final, para no medir con los mismos que se usaron para hacer el cambio: en esos 20, de 75,3 a 95,0 %, y de 23 uniones falsas a ninguna. Los tres «mal» que quedan son otra vez el dedo simulado, que cayó más cerca de otro cable.

Son dibujos hechos aquí, y los diagramas de verdad mandan. Con hojas de un manual, que no se publican, hoy llega a todas las puntas de nueve de cada diez cables, sean una pieza, una masa o algo escrito. Ahí no hay una respuesta correcta guardada: se miraron a ojo muchos de los lugares que cambiaban con cada arreglo, y lo que apareció mal se corrigió.

## Lo que costó y conviene no perder

- **El papel se mide por partes y las piezas pintadas se buscan aparte**, en la hoja a la mitad de tamaño. Sin eso, un cable que llega a un bloque de color sigue de largo por su costado.
- **Los textos ya leídos ayudan.** Si se sabe dónde está escrito un color, el cable sigue del otro lado, y tocar el color es tocar el cable.
- **Una línea que termina justo en el medio de otra está unida aunque le falte el punto.** Con cuatro condiciones: que del otro lado no siga a rayitas, que no asome con su mismo ancho, que no haya un número de pin adelante y que la línea que termina venga de algún lado. La segunda y la última son por los cables blindados: el anillo que los rodea acaba contra los cables y la malla los cruza y termina un poco después, pero no los unen.
- **Un cable que pasa por debajo de otro más ancho se lee cortado en dos**, porque el centro claro del que cruza parece papel. Los dos pedazos se juntan al leer la hoja, si el hueco cae entero adentro del que cruza. Sin eso el cable se detenía ahí o, peor, tomaba el pedazo de al lado por una esquina.
- **Las medidas salen del ancho de la hoja.** Una hoja altísima son varias pegadas, y sus letras no son más grandes.
- **Un punto de unión grande parece una pieza chica**, y el cable se cortaba ahí. Es un redondel lleno, sin texto adentro, del que salen líneas. Un punto también se puede leer como si fuera una letra: si lo que dice el texto está sobre un redondel lleno, ahí no hay ningún texto.
- **Un punto con un texto o un fusible a tres píxeles sigue siendo un punto.** Se lo reconoce por redondo, mirando en diagonal, que es por donde no sale ninguna línea. Se le pide un radio mínimo: en una foto, un cruce de líneas gruesas sin punto también queda casi redondo.
- **El punto es de la línea que le pasa por el medio.** La malla de un cable blindado corre pegada a los cables de señal, y sus puntos los tocan. Si el cruce queda lejos del centro del punto, o si otra línea le pasa más por el medio, ese punto es de otros.
- **Una línea que termina contra otra está unida a ella solo si del otro lado no hay nada.** Si hay letras, aunque nadie las haya leído, el texto cortó un cable que seguía. Si hay un bloque grande de tinta, es una pieza o el punto de otros dos: ese punto parte la línea justo donde la cruza el cable que lo roza, y parece que terminara ahí. Era casi todo lo que unía de más.
- **Un hueco en blanco no es un cable cortado por su nombre.** Dos llaves una debajo de la otra, las casillas de los números de una ficha o un interruptor abierto quedan en fila y son de cables distintos. Se salta si hay letras en el medio, si es tan chico como un corte del escaneo, o si es corto al lado de las dos líneas y ninguna dobla ahí.
- **No toda línea derecha es un cable.** Entre los números de una ficha, o a lo largo de una columna de círculos, queda una franja que parece una línea y une todo lo que llega. Un cable tiene su grueso casi todo el largo; la franja se ensancha a cada paso.
- **Un fusible con el borde pegado a las letras no se ve en la hoja a la mitad de tamaño**, y el cable lo atravesaba. Se mide en la hoja entera, siguiendo sus bordes de arriba y de abajo: el cable que sale del medio no los toca.
- **La masa son tres rayas que se achican, con papel a los costados.** El borde de un pin pintado también queda como una escalera: por eso se pide que la primera raya salga de golpe del cable y que vayan pegadas.
- **Una pieza puede estar colgada de un punto, o justo después de una esquina**, con un tramito de pocos píxeles. Cuenta como llegada solo si la línea la toca.
- **Lo que se probó y no sirvió:** achicar el recuadro de las piezas pintadas (unía cables distintos) y sacar todas las medidas del tamaño de los textos (cambia demasiado de una hoja a otra). Los textos solo deciden qué tan chico puede ser un fusible.

## Lo que todavía no sale

Casi todo es detenerse antes, que molesta pero no engaña:

- Con puntos de cuatro y cinco veces el grueso de la línea, uno de cada cinco toques en los dibujos de línea.
- Un punto pegado a un fusible, a menos de tres píxeles: el cable llega al fusible y no sigue por el otro lado.
- Un punto manchado, que no quedó redondo, con un texto encima.
- Un fusible que no se reconoció y tiene un color escrito a cada lado: el cable lo atraviesa. Este no se detiene antes: dice lo que hay después del fusible. En hojas de verdad quedan muy pocos.

En los dibujos ya no une dos cables distintos. En hojas de verdad todavía pasa en unas pocas, sobre todo con la malla a rayitas de un cable blindado. Por eso la app siempre muestra por dónde fue, y manda la imagen.

## Cómo no equivocarse al cambiarlo

Hay que mirar las dos cosas: los dibujos, con lo de esta carpeta, y las hojas de verdad, con `comparar-lineas.mjs`, que está en el repositorio privado junto a ellas. Varios de estos casos aparecieron en hojas de verdad y ningún dibujo los mostraba. Y al revés: un arreglo que iba bien en las hojas unía de más en los dibujos en foto. Después de arreglar algo, suma un dibujo chico a `pruebas/lineas.test.ts` y comprueba que falle con la versión anterior.
