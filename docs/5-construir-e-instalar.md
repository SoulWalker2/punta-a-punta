# Construir, instalar y actualizar

Todo se compila en GitHub, gratis. No hace falta instalar Android Studio ni Rust en la PC.

Qué se probó de todo esto y qué no está en [8-estado.md](8-estado.md).

## 1. Los repositorios

| Repositorio | Visibilidad | Qué lleva |
|---|---|---|
| `codigo-motor` | Público | Código, ejemplos, web instalable, versiones para bajar |
| `codigo-motor-datos` | **Privado** | Diagramas, paquetes reales, notas y audios. En la PC es la carpeta `datos-privados/` |

El código va público por dos razones: GitHub no cobra las compilaciones en repositorios públicos, y la app puede preguntar si hay versión nueva sin llevar una clave adentro. Los diagramas nunca van ahí.

Si prefieren todo privado, funciona igual: el plan gratis incluye USD 12 al mes de compilación, unos 2.000 minutos de Linux. En ese caso el aviso de versión nueva no funciona y el APK se manda por WhatsApp.

## 2. La clave de firma (la crea la persona)

Android solo acepta una actualización si está firmada con la misma clave que la versión instalada. **Si se pierde, hay que desinstalar la app.**

La persona abre una terminal en la carpeta del proyecto y escribe:

```
node herramientas/crear-clave.mjs
```

Pide una contraseña dos veces, crea la clave en la carpeta `claves-codigo-motor` de su usuario, fuera del proyecto, y la carga en GitHub como cuatro secretos: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` y `ANDROID_KEY_PASSWORD`. La contraseña no se muestra ni queda en ningún archivo, y Claude no la ve: solo va a los secretos de GitHub, que la guarda cifrada. Usa Java si está; si no, el OpenSSL que viene con Git.

Si ya hay una clave, no la cambia: pide su contraseña y vuelve a cargar los secretos. Si la clave no es la que firmó las versiones anteriores, se niega.

Después hay que hacer **dos copias**: la carpeta en un pendrive y la contraseña en un gestor de contraseñas.

## 3. Las compilaciones

| Archivo | Cuándo corre | Qué hace |
|---|---|---|
| `.github/workflows/pruebas.yml` | En cada cambio propuesto | `scripts/pruebas.sh`: lo mismo que `npm run comprobar` |
| `.github/workflows/aparatos.yml` | Cuando cambia algo de Android o de Windows, o a mano | Instala el APK en tres teléfonos simulados y el .exe en una PC con Windows, y los usa: toca, guarda, cierra, actualiza encima y recupera la copia. Deja las fotos de cada paso. También corre las pruebas de uso con el navegador más viejo que la app acepta (`scripts/navegador-viejo.sh`) |
| `.github/workflows/publicar.yml` | Cuando algo llega a `main` | Si el número de `package.json` es nuevo: pruebas, APK, .exe, etiqueta, descarga y web |

Para publicar: sube el número en `package.json`, cuenta en `novedades.json` qué trae (en español simple, es lo que lee el mecánico) y pasa el cambio a `main`.

**Antes de la primera**, el repositorio tiene que llamarse como la app, `codigo-motor`, y hay que activar la página en GitHub: *Settings, Pages, Source: GitHub Actions*. Si falta una de las dos cosas, la compilación lo dice y no publica nada. El nombre va primero porque de él sale la dirección donde la app busca versiones nuevas, y [GitHub no redirige esa dirección](https://docs.github.com/en/repositories/creating-and-managing-repositories/renaming-a-repository) si el nombre cambia después.

**Si falla después de crear la descarga**, en GitHub va «Re-run failed jobs», no «Re-run all jobs»: la descarga se deja como está y sigue con la página. Con la otra opción no haría nada, porque esa versión ya existe.

**Mientras no exista `huella-firma.txt` se publica sin APK**, y la descarga lo dice. Desde que existe, sin un APK firmado con esa clave no se publica nada.

**Versión de prueba.** `npm run android` y `npm run windows` arman copias que se instalan al lado de la definitiva, con otro nombre («Código Motor (prueba)»), otro identificador y sus propios datos. Sirven para probar sin fijar nada. El APK de prueba se firma con una clave que se inventa cada máquina: uno hecho en otra PC no se instala encima, hay que desinstalar el anterior.

**En cada cambio:** pruebas, validador de datos y web de prueba.

**Se publica cuando llega a `main` un número de versión nuevo en `package.json`.** La compilación mira si ya existe la etiqueta de esa versión. Si no existe, compila, crea la etiqueta y arma la página de descarga, todo en el mismo archivo, porque una etiqueta creada por una compilación no dispara otra. El permiso para publicar es el sí de la persona para pasar ese cambio a `main`.

**Los archivos de `.github/workflows/` son cortos y llaman a guiones de `scripts/`.** Así casi no cambian. Importa si trabajas en la web, porque GitHub puede rechazar que Claude los suba. Si pasa, los crea la persona en la página del repositorio: *Add file*, *Create new file*, con el nombre `.github/workflows/<archivo>.yml` y el contenido que le da Claude.

| Salida | Pasos | Comprobar |
|---|---|---|
| APK | Node 24, JDK 21 (Temurin), SDK de Android; `npm ci`, `npm run build`, `npx cap sync android`, `./gradlew assembleRelease` con la firma tomada de los secretos | La compilación corre `apksigner verify --print-certs`, compara la huella con `huella-firma.txt` y **falla si cambió** |
| .exe | `windows-latest`, Rust estable, `tauri build` con instalador NSIS por usuario | El instalador abre sin pedir administrador |
| Web | `npm run build` y publicar en Pages | Abre en modo avión después de la primera visita |
| `version.json` | Versión, enlaces, tamaño, SHA-256 y novedades en español simple | La app lo lee |

- `versionCode` tiene que subir siempre. Sácalo del número de versión.
- `huella-firma.txt` guarda la huella de la clave (SHA-256 en minúsculas, sin dos puntos). La escribe el guion que la crea. La compilación falla si falta o si no coincide con la del APK. No es secreta: solo permite notar si se usó otra clave.
- Fija las acciones de terceros a un commit, no a una etiqueta: tienen acceso a los secretos.
- Los secretos se usan solo en la compilación de `main`, nunca en las pruebas de un cambio propuesto.
- WebView2: si la PC del taller no tiene internet, usar el instalador que lo trae incluido (`offlineInstaller`, unos 127 MB más). Windows 11 ya lo tiene.

## 4. Instalar en el teléfono

Hace falta Android 8 o más. Para verlo: *Ajustes, Acerca del teléfono, Versión de Android*.

1. Baja el archivo `.apk` en el teléfono y tócalo desde *Descargas* o desde la app *Archivos*.
2. La primera vez, Android dice que no puede instalar apps desconocidas de esa app (WhatsApp, Chrome, Archivos). Toca **Ajustes**, enciende **Permitir desde esta fuente** y vuelve atrás.
3. Toca **Instalar**.
4. Si Play Protect avisa que no conoce la app, toca **Más detalles** y **Instalar de todas formas**. Avisa porque no viene de la tienda.
5. Toca **Abrir**.

**Si es un Samsung y no deja**, está encendido el «Bloqueador automático»: *Ajustes, Seguridad y privacidad, Bloqueador automático*. Apágalo, instala y vuelve a encenderlo.

Para actualizar se hace lo mismo con el archivo nuevo, **sin desinstalar**: así quedan las notas. Si Android dice que hay un conflicto con la app instalada, es que ese APK está firmado con otra clave. No desinstales sin exportar antes las notas.

Los nombres de los botones cambian un poco según la marca del teléfono.

**Regla nueva de Google.** Durante 2027, y por etapas, Android solo va a dejar instalar apps registradas por un desarrollador verificado, también las que se instalan a mano. En enero empieza por siete tiendas de apps ([calendario](https://developer.android.com/developer-verification/guides/distributor-resources), revisado el 2/1/2027). Hasta que llegue a ese teléfono, se instala con los pasos de arriba. Hay dos salidas gratis:

| Opción | Qué pide | Para quién |
|---|---|---|
| **Cuenta de distribución limitada** (recomendada) | Cuenta de Google con verificación en dos pasos y un perfil de pagos con nombre y dirección. Sin documento de identidad. Hasta 50 dispositivos, autorizados con un QR o un enlace | Se hace una vez y sirve para siempre |
| **Ajuste avanzado en el teléfono** | Activarlo en el teléfono del mecánico, en *Ajustes, Sistema, Opciones de desarrollador* (en inglés se llama *Allow apps from unverified developers*), y esperar 24 horas, una sola vez. Después se elige dejarlo para siempre ([guía oficial](https://support.google.com/android/answer/17588095)) | Respaldo si lo otro no funciona |

La cuenta la crea la persona: [guía oficial](https://developer.android.com/developer-verification/guides/limited-distribution). Google la describe para uso personal y de aficionados. Si algún día venden la app, hace falta la cuenta completa, que es paga y pide documento.

## 5. Instalar en Windows

El .exe no va firmado, porque el certificado es pago. Puede pasar una de dos cosas:

- **SmartScreen** avisa. Se resuelve con «Más información» y «Ejecutar de todas formas».
- **Control inteligente de aplicaciones** (Windows 11) lo bloquea. Microsoft dice que no hay forma de permitir una sola app. **No lo apagues solo por esto**: usa la web instalable, que hace lo mismo desde Edge o Chrome.

Mira cuál es el caso en la fase 0: *Seguridad de Windows, Control de aplicaciones y navegador*.

## 6. Actualizar

Cuando hay internet, la app lee `version.json` una vez al día. Si hay algo nuevo, muestra las novedades y un botón que abre el enlace en el navegador. La persona baja el archivo y lo instala encima.

La app no descarga ni instala por su cuenta: así no necesita permiso para instalar otras apps.

## 7. Sobre la seguridad de la app

- No pide permiso de contactos, ubicación, micrófono ni teléfono. Solo cámara, y al usarla. En Android 8, 9 y 10 pide también el de archivos, porque sin él no puede dejar la copia de seguridad en Documentos.
- No manda nada a ningún lado. La única conexión es para leer `version.json`. El lector de textos y códigos de Google manda estadísticas de uso por su cuenta: en `AndroidManifest.xml` se le quitó el servicio que las envía.
- La app no puede cargar programas de afuera ni ejecutar texto: lo impide la política de seguridad que agrega `vite.config.ts`.
- En Windows, la ventana solo puede pedir tres cosas al sistema: guardar un archivo donde la persona elija, dejar la copia en Documentos y abrir un enlace `https`.
- La copia automática de Google está apagada (`allowBackup`): tiene un límite de 25 MB por app, las láminas lo pasan y sacaría las notas del teléfono sin avisar. Para eso está el archivo de respaldo (`2-arquitectura.md`).
