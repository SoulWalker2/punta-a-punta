# Código Motor

App para un taller mecánico: tocas un cable o una pieza y ves qué es, a dónde va y cuánto debe medir. Funciona sin internet en el teléfono (Android), en la PC (Windows) y en el navegador.

- **Circuito que se toca.** Cada cable se sigue de punta a punta, con lo que hay en medio.
- **Tus diagramas.** Un PDF o la foto de un papel se abre en el momento: tocas una línea y la sigue, también de una hoja a otra.
- **Medir.** Dónde va cada punta, cuánto debe dar, cuánto te dio y qué hacer si no coincide.
- **Buscar un corte.** La app dice dónde medir y descarta la mitad del camino con cada medida.
- **Computadoras.** Se reconocen con media etiqueta borrada, y se ven sus pines y la placa por dentro, también en 3D.
- **Notas.** Todo lo que se anota sale en un archivo que otra persona, o una IA, puede leer.

Cada dato dice de dónde sale y cuánto se puede confiar en él. Si falta, dice que falta.

Este repositorio trae el programa y dos ejemplos: un auto inventado para practicar y el piloto de un Fox 1.6 con datos públicos, sin confirmar. No trae diagramas.

## Instalarla

| Dónde | Qué bajar |
|---|---|
| Teléfono con Android 8 o más | El archivo `.apk` de la [última versión](https://github.com/SoulWalker2/codigo-motor/releases/latest) |
| PC con Windows | El archivo `-instalador.exe` de la misma página |
| Navegador | Nada: se abre en [soulwalker2.github.io/codigo-motor](https://soulwalker2.github.io/codigo-motor/) y se puede instalar desde ahí |

No pide cuenta ni contraseña. Los avisos que muestran Android y Windows al instalar, y qué tocar en cada uno, están en [docs/5-construir-e-instalar.md](docs/5-construir-e-instalar.md#4-instalar-en-el-teléfono).

## Para trabajar en ella

Hace falta Node 24.

```
npm install
npm run dev          # la app en el navegador
npm run comprobar    # tipos, reglas, datos, y la app en un teléfono y una PC simulados
```

| Quiero | Leo |
|---|---|
| Saber qué está hecho y qué falta | [docs/8-estado.md](docs/8-estado.md) |
| Entender cómo está armada | [docs/2-arquitectura.md](docs/2-arquitectura.md) |
| Cargar un auto | [docs/3-datos.md](docs/3-datos.md) |
| Compilar, firmar y publicar | [docs/5-construir-e-instalar.md](docs/5-construir-e-instalar.md) |

Las licencias de los programas que usa están en la app, en *Ajustes*, y las arma `scripts/licencias.mjs`.

No es un producto de Volkswagen ni tiene relación con esa marca. Las advertencias son criterio técnico general: ante la duda, manda el manual del vehículo.
