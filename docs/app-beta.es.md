# Probar la app de CosmioCraft (beta)

[English](app-beta.md)

La **app de CosmioCraft** es un programa de Windows que instala, actualiza, repara y quita el pack. Reemplaza al
menú de PowerShell que describe la [guía para jugadores](players.md) (en inglés). La versión 0.1 es una beta:
debería andar bien, pero sos de las primeras personas en probarla. Contanos qué falla y qué no se entiende (ver
[Si algo sale mal](#si-algo-sale-mal)).

## Antes de empezar

- Necesitás Windows 10 (versión 1903 o posterior) o Windows 11. No hay que instalar nada más.
- **No hace falta desinstalar nada.** Si el menú de PowerShell instaló el pack, la app lo encuentra y desde ahí se
  encarga de mantenerlo. Tus mundos, teclas y configuración quedan como están. El instalador de la app reemplaza
  al menú: la misma entrada en el menú Inicio, la misma carpeta.
- Cerrá Minecraft y tu launcher. SKlauncher puede quedar abierto en la bandeja del sistema (al lado del reloj):
  hacé clic derecho en su ícono y elegí **Salir**.
- La primera instalación descarga unos 500 MB.

## 1. Descargar

Abrí la [página de versiones](https://github.com/CosmioBeans/cosmiocraft-modpack/releases) del proyecto. Buscá la
versión más nueva que se llama **CosmioCraft app 0.1.x**, marcada como *Pre-release*, y descargá
**CosmioCraft-Setup.exe** de sus *Assets*. La versión marcada *Latest* es el pack en sí. La descarga la app, no
vos.

La app todavía no está firmada (está planeado), y la descargó poca gente. Por eso el navegador te puede avisar
antes de guardar el archivo:

- **Microsoft Edge** puede decir que el archivo no se descarga con frecuencia. Pasá el mouse por la descarga y
  hacé clic en **Más acciones (...)**, después en **Conservar**. En la ventana siguiente, hacé clic en
  **Mostrar más** y después en **Conservar de todas formas**.
- **Google Chrome** puede decir *Se bloqueó una descarga sospechosa*. Abrí la lista de descargas (Ctrl+J) y elegí
  **Descargar archivo sospechoso** para CosmioCraft-Setup.exe. El lugar de ese botón cambia según la versión de
  Chrome.

Hacé esto solo con un archivo que bajaste de la página de versiones de arriba.

## 2. Instalar

1. Hacé doble clic en **CosmioCraft-Setup.exe**.
2. Windows puede mostrar **Windows protegió su PC**. Hacé clic en **Más información**. La ventana tiene que decir
   *Aplicación: CosmioCraft-Setup.exe* y *Editor: Editor desconocido*. Después hacé clic en
   **Ejecutar de todas formas**.
3. El instalador nunca pide la contraseña de administrador, porque instala solo para tu cuenta de Windows. **Si
   aparece una ventana que pregunta si querés permitir que la app haga cambios en el dispositivo, o que pide una
   contraseña, hacé clic en No** y avisanos: algo no está bien.
4. El instalador está en inglés o en español, según Windows (con otro idioma, pregunta). Hacé clic en
   **Instalar** y después en **Finalizar**. Dejá marcado **Ejecutar CosmioCraft**.

La app queda en `%LOCALAPPDATA%\Programs\CosmioCraft`, y **CosmioCraft** aparece en el menú Inicio.

**Control Inteligente de Aplicaciones.** En algunas PC con Windows 11, un mensaje del *Control Inteligente de
Aplicaciones* bloquea el instalador, sin **Ejecutar de todas formas**. Microsoft no permite excepciones para una
sola app, solo apagar esa protección para toda la PC
([preguntas frecuentes de Microsoft](https://support.microsoft.com/es-es/windows/preguntas-m%C3%A1s-frecuentes-sobre-el-control-inteligente-de-aplicaciones-285ea03d-fa88-4d56-882e-6698afdb7003)).
Por favor, no la apagues para esta beta. Avisanos: la versión firmada de la app lo va a resolver.

## 3. Antivirus (360 Total Security y otros)

A veces un antivirus marca un programa nuevo que todavía no está firmado, aunque esté limpio. La app nunca pide
permisos de administrador. No lee otros programas, y solo descarga de los sitios que lista
[privacy.md](privacy.md) (en inglés), revisando cada archivo antes de usarlo.

Si **360 Total Security** bloquea o quita el instalador o la app:

1. **Recuperá el archivo.** En 360, abrí **Virus Scan** y después la cuarentena (**View Quarantine** o
   **Quarantine**). Marcá el archivo de CosmioCraft y hacé clic en **Restore**. Si ofrece **agregar el archivo a
   la Trust List**, marcalo también.
2. **Confiá en la carpeta de la app.** Abrí el menú principal (arriba a la derecha), después **Settings** y
   **Trust List** a la izquierda. Hacé clic en **Add Directory** y elegí la carpeta
   `C:\Users\<tu usuario de Windows>\AppData\Local\Programs\CosmioCraft`. `AppData` está oculta: si no la ves,
   escribí o pegá la ruta. Hacé clic en **OK**. Agregá solo esta carpeta, nunca toda la carpeta Descargas ni un
   disco entero.
3. **Avisanos** qué archivo marcó 360 y qué nombre de amenaza mostró (mejor con una captura). Les informamos las
   falsas alarmas a los fabricantes de antivirus.

360 no publica una ayuda paso a paso para esto, así que los nombres de arriba salen de otras guías (en inglés) y
pueden cambiar un poco en tu versión. Con 360 en español los nombres son otros: su ayuda llama a la Trust List
«lista de confianza». En otros antivirus son los mismos dos pasos: restaurar de la cuarentena y después agregar
una exclusión para esa carpeta.

## 4. La primera vez

La app abre en **Inicio** y busca la última versión del pack.

**Si el pack ya está instalado** (por el menú de PowerShell), Inicio dice *Se encontró el pack en ...*. *Desde
ahora la app se encarga de mantenerlo.* No hay que hacer nada más. Si jugaste desde más de una carpeta, antes
pregunta **¿Desde qué carpeta jugás?**. También puede decir que se encontraron *restos de instalaciones
anteriores*: **Revisar** abre la página **Limpiar**. Mirá la lista antes de tocar
**Mandar lo marcado a la Papelera de reciclaje**. Todo va a la Papelera de reciclaje, así que no se pierde nada
para siempre.

**Si el pack todavía no está instalado,** tocá **Instalar**. La app pregunta solo lo necesario:

1. **¿Qué launcher usás?**
   - **Minecraft Launcher (el de Microsoft)**
   - **SKlauncher**
   - **Otro launcher (Prism, CurseForge, Modrinth App, ATLauncher...)**

   Los launchers que encontró la app dicen *(está en esta PC)*.
2. **Elegí los extras:** los mods opcionales (Iris Shaders, Distant Horizons, Sodium Extra). Iris y Distant
   Horizons necesitan una buena placa de video y más memoria. Lo podés cambiar después en la página **Extras**.
3. Solo si la carpeta ya tiene mods de otro lado: **Ya hay mods en esta carpeta**. **Moverlos** los pone en una
   carpeta de respaldo; los mods de otro pack suelen hacer que el juego se cierre.
4. Solo si tu PC no tiene Java 21: **Hace falta Java**. **Descargar** baja Java 21 (unos 45 MB) solo para la app.
   No cambia ningún otro programa.

Después descarga los mods, instala NeoForge, agrega una instalación **CosmioCraft** a tu launcher con su propia
carpeta del juego (`%APPDATA%\.minecraft\instances\CosmioCraft`), y pone las teclas y la configuración del pack.
Para jugar, abrí tu launcher e iniciá **CosmioCraft**. La primera vez el juego tarda unos minutos en abrir.

### SKlauncher

- Cerrá SKlauncher del todo antes de tocar Instalar, Actualizar o Reparar, también de la bandeja del sistema. Lee
  su lista de instalaciones solo al abrirse, y puede borrar una nueva cuando guarda. La app lo revisa y te avisa
  si SKlauncher sigue abierto.
- **SKlauncher 3.2** (la versión de siempre): después de instalar, abrí SKlauncher y elegí **CosmioCraft** en la
  barra lateral.
- **SKlauncher 4 (beta)** tiene sus propias instancias, y al importar las *copia*, así que las actualizaciones de
  la app no llegarían a la copia. Con SKlauncher 4, primero creá una instancia de NeoForge en SKlauncher con las
  versiones de Minecraft y NeoForge que muestra la app, y abrila una vez. Después elegí **Otro launcher** en la
  app y la carpeta de esa instancia (dentro de `%APPDATA%\.sklauncher\instances`). Todavía no lo probamos:
  contanos cómo te fue.

### Otro launcher

Primero creá una instancia en ese launcher con las versiones de Minecraft y NeoForge que muestra la app, abrila
una vez y cerrala. Después elegí **Otro launcher** y la carpeta del juego de la instancia: la que tiene (o va a
tener) la carpeta `mods`. La app lista las instancias que encontró. La memoria de la instancia se cambia en ese
launcher.

## 5. Las páginas

| Página | Para qué sirve |
|---|---|
| **Inicio** | La versión instalada y la última, y un botón que hace lo que haga falta: **Instalar**, **Actualizar a ...**, **Reparar** o **Volver a revisar** |
| **Extras** | Prender o apagar los mods opcionales, y después **Aplicar** |
| **Controles** | La distribución de teclas del pack, las teclas que usa más de una acción, y **Volver todas las teclas a la distribución del pack** |
| **Memoria** | Cuánta memoria puede usar el juego (Minecraft Launcher y SKlauncher). Más no es más rápido |
| **Revisar y reparar** | **Revisar archivos** compara cada archivo del pack con la versión publicada, y **Reparar** descarga solo lo que falta o está dañado. **Reinstalación limpia** es para una instalación que Reparar no arregla: la carpeta del juego se renombra, no se borra nada, y tus mundos y configuración se copian de vuelta |
| **Limpiar** | Busca lo que dejaron las formas anteriores de instalar. Lo marcado va a la Papelera de reciclaje |
| **Desinstalar** | Saca el pack de esta PC (ver [Desinstalar](#desinstalar)) |
| **Configuración** | El idioma, el launcher y la carpeta del pack, y **Abrir la carpeta de registros** |
| **Acerca de** | La versión de la app, las novedades y la página del proyecto |

El botón **Detalles**, abajo a la derecha, abre un panel que muestra todo lo que hace la app, mientras lo hace.

## Actualizar

Abrí **CosmioCraft** desde el menú Inicio. Cuando sale una versión nueva del pack, Inicio lo dice y el botón pasa
a **Actualizar a ...**. Solo se descargan los mods que cambiaron. Los mods reemplazados van a `backups\mods-<fecha>`
en la carpeta del juego. Los mods que agregaste vos quedan donde están.

La versión 0.1 de la app todavía no se actualiza sola. Si una versión del pack necesita una app más nueva, Inicio
lo dice y ofrece **Abrir la página de descarga**. Ejecutá el instalador nuevo encima del viejo; tu configuración
se mantiene.

## Si algo sale mal

Mandanos:

1. **Qué hiciste y qué pasó.** Si la app mostró **Algo salió mal**, tocá **Copiar detalles** y pegalos en tu
   mensaje. Una captura también ayuda.
2. **El registro de la app.** **Configuración** y después **Abrir la carpeta de registros**
   (`%LOCALAPPDATA%\CosmioCraft\logs`). Mandá el archivo más nuevo. Los registros nunca tienen contraseñas, tokens
   de inicio de sesión ni identificadores de cuenta, pero las rutas de carpetas pueden mostrar tu usuario de
   Windows.
3. Tu versión de Windows, tu launcher y tu antivirus.

Si el que se cierra es el **juego**, mandá también `logs\latest.log` y el archivo más nuevo de `crash-reports`,
de la carpeta del juego. **Abrir la carpeta del juego**, en Inicio, te lleva ahí.

Avisanos en la [página de issues](https://github.com/CosmioBeans/cosmiocraft-modpack/issues) del proyecto, o a
quien te pasó esta guía.

## Desinstalar

- **El pack:** en la app, abrí **Desinstalar**. Elegí qué quitar: la instalación de CosmioCraft del launcher, y la
  carpeta del juego (a la Papelera de reciclaje, después de mover tus mundos, capturas y configuración a
  `Documentos\CosmioCraft (kept)` si querés). Con otro launcher, saca solo los mods del pack; tus propios mods
  quedan. Minecraft, tus otras instalaciones y NeoForge no se tocan.
- **La app:** Configuración de Windows, **Aplicaciones**, **Aplicaciones instaladas**, después **...** al lado de
  CosmioCraft y **Desinstalar** (en Windows 10: **Aplicaciones y características**, clic en CosmioCraft,
  **Desinstalar**). El botón **Abrir Aplicaciones instaladas** de la página Desinstalar te lleva directo. Esto
  quita la app y sus propios archivos en `%LOCALAPPDATA%\CosmioCraft` (configuración, descargas, registros, su
  Java), pero no el pack. Para quitar las dos cosas, desinstalá primero el pack.
