# De dónde sale lo que se afirma

Consultado el 29/12/2026. Lo marcado con ✔ se comprobó abriendo la fuente o el paquete. Lo demás viene de una investigación previa y conviene confirmarlo antes de apoyarse en ello.

## Tecnología

| Afirmación | Fuente |
|---|---|
| ✔ Capacitor 9.2.1 pide Node 24; su plantilla de Android usa mínimo Android 8 (API 26), API 37 y JDK 21 | Paquetes `@capacitor/cli` y `@capacitor/android` en npm |
| ✔ El plugin de texto `@capacitor-mlkit/text-recognition` 9.0.0 lleva los modelos dentro de la app: funciona sin internet y suma varios MB | README del paquete |
| ✔ En `@capacitor-mlkit/barcode-scanning`, `startScan()` usa el modelo incluido; `scan()` necesita un módulo de Google Play | README y `build.gradle` del paquete |
| ✔ En Android se puede marcar IndexedDB como persistente | [Guía de guardado de Capacitor](https://capacitorjs.com/docs/guides/storage) |
| ✔ Cambiar `androidScheme` equivale a cambiar de dominio: se pierde lo guardado | [Capacitor 6, notas de actualización](https://capacitorjs.com/docs/updating/6-0) |
| ✔ Fallos de Tauri en Android abiertos en las copias consultadas (3/11 y 8/12/2026) | [#16668](https://github.com/tauri-apps/tauri/issues/16668), [#16379](https://github.com/tauri-apps/tauri/issues/16379) |
| ✔ GitHub no cobra las compilaciones en repositorios públicos; el plan gratis incluye USD 12 al mes en privados | [GitHub, uso incluido](https://docs.github.com/en/billing/reference/product-usage-included) |
| El instalador de Tauri con WebView2 incluido pesa unos 127 MB más | Documentación de Tauri |

## Trabajar en la nube

Consultado el 30/12/2026.

| Afirmación | Fuente |
|---|---|
| ✔ Las sesiones en la nube están en los planes Pro, Max, Ultra y Team, y en Enterprise con Claude Code incluido | [Claude Code en la nube](https://code.claude.com/docs/en/claude-code-on-the-web) |
| ✔ La máquina se pausa sin actividad y después se puede borrar. Lo que no se subió a GitHub se pierde | [Entorno vencido](https://code.claude.com/docs/en/claude-code-on-the-web#environment-expired) |
| Desde la web, con la conexión normal del navegador, Claude no puede crear repositorios: solo usar los que existen. Lo cuentan usuarios; la documentación habla de elegir uno | [Caso 1](https://github.com/anthropics/claude-code/issues/107545), [caso 2](https://github.com/anthropics/claude-ai-mcp/issues/655) |
| Un usuario lo resolvió con `/web-setup` en la terminal de Claude Code. Eso guarda en la cuenta de Claude el permiso de GitHub de la PC: que lo decida la persona | [Caso](https://github.com/DexterBrandonJr/DexterBrandonJr/pull/7), [documentación](https://code.claude.com/docs/en/web-quickstart#connect-from-your-terminal) |
| ✔ `gh repo create` crea un repositorio y sube una carpeta con `--source` y `--push` | [GitHub CLI](https://cli.github.com/manual/gh_repo_create) y su ayuda, versión 2.89 |
| Las reglas de permisos de `Bash(...)` y de `PowerShell(...)` van por separado | [Herramientas de Claude Code](https://code.claude.com/docs/en/tools-reference) |
| ✔ Claude no puede subir etiquetas ni usar repositorios que no estén en la sesión | [Proxy de GitHub](https://code.claude.com/docs/en/cloud-environments#github-proxy) |
| ✔ Trae Node 22 y 24, Java 21 y Rust. No figura el SDK de Android | [Herramientas instaladas](https://code.claude.com/docs/en/cloud-environments#installed-tools) |
| ✔ Usa `CLAUDE.md`, `.claude/skills/` y `.claude/agents/` del repositorio. Los permisos de `.claude/settings.json`, solo si la sesión tiene un único repositorio | [Qué se conserva](https://code.claude.com/docs/en/cloud-environments#what-carries-over-from-your-setup) |
| ✔ GitHub puede rechazar un push que cambie archivos de GitHub Actions si la conexión no tiene ese permiso. La página lo dice para la conexión por terminal | [Inicio en la web](https://code.claude.com/docs/en/web-quickstart) |
| Con la conexión normal del navegador también pasó. Lo cuentan usuarios, no la documentación | [Caso 1](https://github.com/Emrys-Merlin/odin/issues/16), [caso 2](https://github.com/nrstough/ht-stock/pull/4) |
| Desde el navegador, GitHub acepta hasta 25 MiB por archivo | [GitHub](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository) |

### Lo que se sumó para mejorar la app

Consultado el 30/12/2026. «Leído» quiere decir que se abrió el repositorio y se miró el código o el texto, no que se usa.

| Qué | De quién | Licencia | Qué se hizo |
|---|---|---|---|
| [three.js](https://github.com/mrdoob/three.js) | mrdoob y otros | MIT | Va en la app: la computadora en 3D |
| [pdf.js](https://github.com/mozilla/pdf.js) | Mozilla | Apache 2.0 | Va en la app: abre los PDF y entrega sus textos |
| [oxlint](https://github.com/oxc-project/oxc) | Oxc | MIT | Revisa el código en cada comprobación |
| [axe-core](https://github.com/dequelabs/axe-core) | Deque | MPL 2.0 | Revisa contraste, nombres y botones de cada pantalla. No va en la app |
| [web-interface-guidelines](https://github.com/vercel-labs/web-interface-guidelines) | Vercel | MIT | Guía copiada en la skill `revisar-pantallas` |
| [skills](https://github.com/emilkowalski/skills) | Emil Kowalski | MIT | Dos guías copiadas: gestos y cómo se siente en un teléfono |
| [skills](https://github.com/microsoft/skills) | Microsoft | MIT | Una guía copiada: revisar un recorrido entero |
| [impeccable](https://github.com/pbakaus/impeccable) | Paul Bakaus | Apache 2.0 | Leído. Pide decisiones de estilo que aquí ya están tomadas |
| [astryx](https://github.com/facebook/astryx) | Meta | MIT | Leído. Son piezas para páginas web; la app ya tiene las suyas, pensadas para guantes |
| [sam-3d-objects](https://github.com/facebookresearch/sam-3d-objects) | Meta | SAM License | Leído. Hace un modelo 3D con una foto, pero pide una placa de video de 32 GB |
| [TRELLIS.2](https://github.com/microsoft/TRELLIS.2) | Microsoft | MIT | Leído. Lo mismo, con 24 GB |
| [OBDex](https://github.com/foerbsnavi/OBDex) | foerbsnavi | Datos CC0, código MIT | Leído, para los códigos del escáner |

También se leyeron, y no hacían falta, las skills públicas de [Anthropic](https://github.com/anthropics/skills), [Vercel](https://github.com/vercel-labs/agent-skills), [Google Labs](https://github.com/google-labs-code/stitch-skills) y [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill).

### Comprobado al construir, el 30/12/2026

| Afirmación | Cómo se vio |
|---|---|
| ✔ Conectando GitHub desde Claude, se puede leer y escribir en repositorios que ya existen, pero no crearlos en una cuenta personal | GitHub contestó 403 al intentarlo |
| ✔ Además de conectar la cuenta, hay que darle a la app de Claude acceso a cada repositorio. Sin eso, el público se lee pero no se escribe, y el privado ni aparece | Pasó con los dos |
| ✔ Desde la nube se pueden bajar el SDK de Android, Gradle y lo de Rust, y compilar el APK y el .exe | Se hizo |

## Instalación

| Afirmación | Fuente |
|---|---|
| ✔ La verificación de desarrolladores empieza a aplicarse en todo el mundo en enero de 2027, por etapas, y llegará a todas las vías de instalación | [Android, recursos para distribuidores](https://developer.android.com/developer-verification/guides/distributor-resources) |
| ✔ Cuenta de distribución limitada: gratis, hasta 50 dispositivos autorizados, sin documento de identidad | [Android, distribución limitada](https://developer.android.com/developer-verification/guides/limited-distribution) |
| ✔ Hay un ajuste de una sola vez en el teléfono para instalar apps sin verificar, con 24 horas de espera | [Ayuda de Android](https://support.google.com/android/answer/17588095) |
| La espera de ese ajuste es de 24 horas | Prensa especializada |
| Los Samsung con One UI 6.1.1 o más traen encendido el «Bloqueador automático», que no deja instalar APK a mano. Se apaga, se instala y se vuelve a encender | Ayuda de Samsung y prensa especializada |
| ✔ El Control inteligente de aplicaciones no permite exceptuar una sola app | [Microsoft](https://support.microsoft.com/en-us/windows/security/threat-malware-protection/smart-app-control-frequently-asked-questions) |

## Autos

| Afirmación | Fuente |
|---|---|
| ✔ Prefijo del VIN: 3VW México, 8AW Argentina, 9BW Brasil | [Club VW Australia](https://clubvw.org.au/vwvin) |
| ✔ El Fox se importó de Brasil a Argentina, salvo un diésel 1.6 armado allí entre 2008 y 2010. El SpaceFox (Suran) sí se armaba en Argentina | [Autocosmos](https://noticias.autocosmos.com.ar/2021/10/10/volkswagen-fox-su-historia) |
| ✔ Las piezas del motor 2.5 (códigos BGP y BGQ) llevan el prefijo 07K | [Catálogo de piezas](https://www.scribd.com/doc/16255540/Mkv-Engine) |
| ✔ Señal del sensor de cigüeñal: pin 53 en Bosch ME7.5.10, 20 y 30; pin 54 en Marelli IAW 4BV; 53 en 4GV; 82 en 4LV y 4SV | [Tury T37](https://tury.net.br/manuais/t37.pdf) |
| ✔ Sensor Hall de 3 vías para el Fox 1.6 desde 2003, **sin imán**, para rueda magnetizada | [Injepel DS1848](https://www.injepel.com.br/injecao-eletronica/sensor-de-rotacao-gol-power-8v-16v-fox-1-6-4cil-8v-03-gt) |
| ✔ Otro sensor de 3 vías para el Fox 1.6 de 2003 a 2005, **con imán**, para rueda sin imanes | [Tomodati, Ymax 0329](https://www.tomodatipecas.com.br/injecao-eletronica/sensor-rotacao/sensor-de-rotacao-vw-fox-1-01-6-golf-1-41-6-kombi-1-4-audi-a1-1-4-audi-a3-1-6) |
| ✔ Un sensor Hall no se prueba midiendo resistencia; se alimenta con 5 V o 12 V según el auto | [DS, informativo técnico](https://www.ds.ind.br/media/downloads/document/9d/fa/b7/Informativo_Tecnico_Unificado.pdf) |

### Qué computadora lleva cada auto

Viene de la investigación previa y sirve solo de orientación. **Manda la etiqueta de la computadora.**

| Auto | Familia probable | Confianza |
|---|---|---|
| Fox 1.6 2003-2008 | Bosch ME7.5.10 o ME7.5.20. Un manual dice Marelli 4BV | Media |
| Fox 1.0 2004-2008 | Marelli IAW 4BV | Alta |
| Gol G3 | Marelli 1AVP, 4AVP, 4BV, 4LV o 4SV según el motor | Media |
| Gol G4 1.0 desde 2008 | Marelli IAW 4GV | Media |
| Jetta 2.5 2006 | Bosch ME7.1.1 | Alta |
| Passat 2.0 turbo 2006 | Bosch MED9.1 | Media |
| Gol G2 TBI, Golf Manhattan, Fox 2012-2014 | No encontrado | — |

## Qué se sabe de la IA leyendo diagramas

En los estudios publicados, los modelos reconocen bien piezas y conexiones sueltas, pero no logran reconstruir un circuito completo sin errores ([AMSbench, 2025](https://arxiv.org/html/2505.24138v2)). Ninguno evaluó diagramas de autos. Por eso todo lo que lee Claude queda `sin_verificar`.

Para seguir una línea en la imagen no se usó IA: hay trabajos recientes sobre leer esquemas electrónicos ([SINA](https://arxiv.org/abs/2601.22114)), pero siguen en la computadora de un laboratorio y con errores. El código propio está medido en `herramientas/lineas/LEEME.md`, solo con dibujos inventados.

### Qué significa cada código

Lo que dice la app de un código del diagrama sale de `datos/nomenclatura-vw.json`, y de un código del escáner, de `datos/codigos-falla.json`. Cada archivo lleva adentro sus fuentes. Los resumió Claude y **nadie del oficio los revisó**: la app los muestra como lo que ese código *suele* ser, no como un dato del auto.

## Lo que no se encontró

- Colores y pines del conector del sensor de cigüeñal del Fox, completos y con fuente abierta.
- Esquemas públicos del interior de estas computadoras.
- Si el portal oficial de Volkswagen (erWin) cubre los modelos de Brasil.
- Qué computadora llevan el Gol G2 TBI, el Golf Manhattan y el Fox 2012-2014.
