using System;
using System.Globalization;
using CosmioCraft.Install;
using CosmioCraft.Migration;

namespace CosmioCraft.Ui;

// Spanish as spoken in Argentina (voseo). This file is UTF-8; the other source files are plain ASCII.
internal sealed partial class Texts
{
    private static readonly CultureInfo SpanishCulture = CultureInfo.GetCultureInfo("es-AR");

    public static readonly Texts Spanish = new()
    {
        Code = "es",
        Name = "Español",
        Culture = SpanishCulture,

        Ok = "Aceptar",
        Cancel = "Cancelar",
        Close = "Cerrar",
        Browse = "Buscar...",
        Change = "Cambiar...",
        CopyDetails = "Copiar detalles",
        Copied = "Copiado",
        Details = "Detalles",
        Stop = "Detener",
        Stopping = "Deteniendo...",
        Refresh = "Actualizar",
        Save = "Guardar",
        Apply = "Aplicar",
        Size = b => FormatSize(b, SpanishCulture),
        Gb = n => n + " GB",

        NavHome = "Inicio",
        NavExtras = "Extras",
        NavControls = "Controles",
        NavMemory = "Memoria",
        NavRepair = "Revisar y reparar",
        NavCleanUp = "Limpiar",
        NavUninstall = "Desinstalar",
        NavSettings = "Configuración",
        NavAbout = "Acerca de",

        InstalledVersion = "Versión instalada",
        NewestVersion = "Última versión",
        GameFolder = "Carpeta del juego",
        Launcher = "Launcher",
        MemoryLabel = "Memoria",
        ExtrasLabel = "Extras",
        NotInstalled = "No instalado",
        NotKnown = "Desconocida",
        NoExtras = "Ninguno",
        LauncherName = k => k switch
        {
            LauncherKind.Official => "Minecraft Launcher",
            LauncherKind.SKlauncher => "SKlauncher",
            _ => "Otro launcher",
        },
        ActionInstall = "Instalar",
        ActionUpdate = v => "Actualizar a " + v,
        ActionRepair = "Reparar",
        ActionCheckAgain = "Volver a revisar",
        UpToDate = "Todo está al día.",
        FilesSummary = (ok, bad, theirs) =>
            $"{ok} archivos del pack están bien, {bad} {(bad == 1 ? "falta o está dañado" : "faltan o están dañados")}"
            + (theirs > 0 ? $", y {theirs} {(theirs == 1 ? "mod es tuyo" : "mods son tuyos")}." : "."),
        UpdateReady = v => $"Salió la versión {v}. Tocá Actualizar para tenerla.",
        ProfileMissing = "El launcher no tiene la instalación de CosmioCraft. Tocá Reparar para agregarla.",
        NeoForgeMissing = "Falta NeoForge. Tocá Reparar para instalarlo.",
        Offline = why => $"No se pudo conectar con GitHub ({why}). Se muestra la última versión que ya tiene esta PC.",
        NoPackData = "No se pudo conectar con GitHub, y esta PC todavía no descargó el pack. Revisá la conexión a internet y tocá Volver a revisar.",
        NeedsNewerApp = v => $"La versión {v} del pack necesita una versión más nueva de esta app.",
        OpenDownloadPage = "Abrir la página de descarga",
        AheadOfPack = "La versión instalada es más nueva que los datos del pack en esta PC. Tocá Volver a revisar cuando tengas internet.",
        OpenGameFolder = "Abrir la carpeta del juego",
        TookOver = dir => $"Se encontró el pack en {dir}. Desde ahora la app se encarga de mantenerlo.",
        LeftoversFound = n => n == 1
            ? "Se encontró 1 resto de instalaciones anteriores."
            : $"Se encontraron {n} restos de instalaciones anteriores.",
        Review = "Revisar",
        ReinstallPending = dir => $"La carpeta de antes de la reinstalación limpia sigue en {dir}. Cuando el juego ande bien, borrala en la página Revisar y reparar.",
        PlayHint = k => k == LauncherKind.Other
            ? "Para jugar, iniciá la instancia en tu launcher."
            : "Para jugar, abrí el launcher e iniciá la instalación CosmioCraft.",
        FirstInstallHint = "Tocá Instalar. La app te pregunta qué launcher usás y después descarga el pack (unos 500 MB).",

        CheckingForUpdates = "Buscando actualizaciones...",
        Stage = s => s switch
        {
            InstallStage.Checking => "Revisando los archivos del pack...",
            InstallStage.Downloading => "Descargando mods...",
            InstallStage.GettingJava => "Preparando NeoForge y Java...",
            InstallStage.InstallingNeoForge => "Instalando NeoForge (tarda un minuto)...",
            InstallStage.UpdatingLauncher => "Actualizando la instalación del launcher...",
            InstallStage.PlacingMods => "Poniendo los mods en su lugar...",
            InstallStage.ApplyingSettings => "Aplicando las teclas y la configuración del pack...",
            _ => "Listo.",
        },
        Of = (done, total) => $"{done} de {total}",
        CantStopNow = "Esta parte no se puede detener a la mitad. Termina en un momento.",
        Stopped = "Se detuvo. No se cambió nada.",

        InstalledSummary = (v, added, right) =>
            $"CosmioCraft {v} está instalado: {added} {(added == 1 ? "archivo descargado" : "archivos descargados")}, {right} ya estaban bien.",
        MovedAside = (n, dir) => n == 1
            ? $"1 archivo viejo se movió a {dir}."
            : $"{n} archivos viejos se movieron a {dir}.",
        TheirsKept = n => n == 1
            ? "1 mod tuyo quedó en su lugar."
            : $"{n} mods tuyos quedaron en su lugar.",
        ForeignTitle = "Ya hay mods en esta carpeta",
        ForeignText = (n, list) =>
            $"Esta carpeta ya tiene {n} {(n == 1 ? "mod que no es" : "mods que no son")} de CosmioCraft:\n\n{list}\n\n"
            + "Los mods de otro pack suelen hacer que el juego se cierre. ¿Los movemos a una carpeta de respaldo?",
        MoveThem = "Moverlos",
        LeaveThem = "Dejarlos",
        JavaTitle = "Hace falta Java",
        JavaText = "El instalador de NeoForge necesita Java 21, y esta PC no lo tiene. ¿Descargar Java 21 (Eclipse Temurin, unos 45 MB) solo para CosmioCraft? No cambia ningún otro programa.",
        Download = "Descargar",
        WhichFolderTitle = "¿Desde qué carpeta jugás?",
        WhichFolderText = "El pack se jugó desde más de una carpeta. Elegí la que usás ahora. Las otras aparecen en la página Limpiar.",
        NoneOfThese = "Ninguna de estas",

        ProblemTitle = "Algo salió mal",
        GameOpen = (game, what) => game
            ? "Minecraft está abierto desde esta carpeta. Cerrá el juego y probá de nuevo."
            : $"Primero cerrá el launcher ({string.Join(", ", what)}). Al cerrarse vuelve a escribir sus archivos. SKlauncher puede quedar abierto en la bandeja del sistema: hacé clic derecho en su ícono y elegí Salir.",
        NoMinecraftFolder = dir => $"No hay una carpeta de Minecraft en {dir}. Abrí tu launcher una vez, o elegí la carpeta correcta en Configuración.",
        LauncherNotSetUp = "El Minecraft Launcher todavía no se configuró en esta PC. Abrilo, iniciá sesión, cerralo y probá de nuevo.",
        NotEnoughSpace = (need, free) => $"El disco necesita {FormatSize(need, SpanishCulture)} libres, pero solo tiene {FormatSize(free, SpanishCulture)}. Liberá espacio y probá de nuevo.",
        NoJava = "El instalador de NeoForge necesita Java 21. No se cambió nada.",
        NeoForgeFailed = "NeoForge no se instaló. El launcher quedó como estaba y los mods no se tocaron. El registro dice qué pasó.",
        OpenLog = "Abrir el registro",
        MissingRequirement = what => "Un extra necesita un mod que no está en el pack: " + what,
        DownloadFailed = why => $"Falló una descarga ({why}). No se cambió nada. Revisá la conexión a internet y probá de nuevo.",
        RateLimited = when => $"Se agotó el límite de pedidos a GitHub para esta red hasta las {when.ToLocalTime().ToString("t", SpanishCulture)}. Probá de nuevo después de esa hora.",
        PackDataBroken = why => "Los datos del pack están dañados: " + why,
        LauncherFileBroken = path => $"No se puede leer ni cambiar el archivo del launcher {path}. Cerrá el launcher y probá de nuevo. Si sigue pasando, abrí el launcher una vez para que repare el archivo.",
        FileProblem = why => "No se pudo cambiar un archivo: " + why + " Cerrá el juego y cualquier otra cosa que use la carpeta, y probá de nuevo.",
        Unexpected = "Pasó algo que la app no esperaba. Los detalles de abajo también están en el registro.",
        CleanFailedPutBack = "La carpeta vieja del juego volvió a quedar como estaba.",
        CleanFailedLeft = dir => $"La carpeta vieja del juego está en {dir}.",
        NotInstalledYet = "Primero instalá el pack, en la página Inicio.",

        ExtrasTitle = "Extras opcionales",
        ExtrasIntro = "Los extras son mods que el pack ofrece pero no instala salvo que los quieras. Marcá los que quieras y tocá Aplicar.",
        ExtrasNone = "Esta versión del pack no tiene extras.",
        ExtrasNew = "nuevo",
        ExtrasDialogTitle = "Elegí los extras",
        ExtrasDialogIntro = "Estos mods opcionales vienen con el pack. Marcá los que quieras. Después lo podés cambiar en la página Extras.",

        ControlsTitle = "Controles",
        ControlsIntro = "El pack trae una distribución de teclas donde las de todos los mods encajan. Las instalaciones y actualizaciones ponen las teclas que no cambiaste vos.",
        ResetKeys = "Volver todas las teclas a la distribución del pack",
        ResetKeysAsk = "Todas las teclas vuelven a la distribución del pack, incluso las que cambiaste vos. Se guarda una copia de options.txt en la carpeta backups. ¿Seguimos?",
        KeysReset = n => n == 1
            ? "1 tecla volvió a la distribución del pack. El cambio se ve la próxima vez que abras el juego."
            : $"{n} teclas volvieron a la distribución del pack. El cambio se ve la próxima vez que abras el juego.",
        ClashesTitle = "Teclas usadas por más de una acción",
        NoClashes = "Ninguna tecla choca con otra.",
        KeyColumn = "Tecla",
        UsedByColumn = "La usan",
        NextStart = "Los cambios se ven la próxima vez que abras el juego.",

        MemoryTitle = "Memoria",
        MemoryIntro = "Cuánta memoria (RAM) de la PC puede usar el juego. Más no es más rápido: Windows y el launcher también necesitan.",
        MemoryOf = (gb, total) => $"{gb} GB de {total} GB",
        MemorySuggested = gb => $"Lo sugerido para esta PC: {gb} GB.",
        MemorySaved = gb => $"La instalación de CosmioCraft ahora usa {gb} GB.",
        MemoryOtherLauncher = "Con otro launcher, la memoria se cambia en la configuración de la instancia en ese launcher.",
        MemoryNoInstallation = "El launcher todavía no tiene la instalación de CosmioCraft. Primero instalá o repará.",

        RepairTitle = "Revisar y reparar",
        RepairIntro = "Compara cada archivo del pack con la versión publicada y descarga solo lo que falta o está dañado. No toca los mundos ni la configuración.",
        CheckFiles = "Revisar archivos",
        Repair = "Reparar",
        NothingToRepair = "Todos los archivos del pack están bien. No hay nada para reparar.",
        CleanTitle = "Reinstalación limpia",
        CleanIntro = "Para una instalación que Reparar no arregla. La carpeta del juego se renombra (no se borra nada), el pack se instala de cero, y tus mundos, capturas, lista de servidores, configuración y demás se copian de vuelta.",
        CleanButton = "Reinstalación limpia",
        CleanAsk = name => $"La carpeta del juego se va a renombrar a \"{name}\" y el pack se va a instalar de cero. Se descargan unos 500 MB. ¿Seguimos?",
        CleanDone = dir => $"Listo. Abrí el juego y fijate que esté todo. La carpeta vieja queda en {dir} hasta que la borres acá.",
        RemoveOld = "El juego anda: borrar la carpeta vieja",
        OpenOld = "Abrir la carpeta vieja",
        OldRemoved = "La carpeta vieja está en la Papelera de reciclaje.",

        CleanUpTitle = "Limpiar",
        CleanUpIntro = "Busca lo que dejaron las formas anteriores de instalar el pack: versiones descargadas, scripts de ayuda, archivos temporales, una instalación de NeoForge de más en el launcher y otras carpetas del juego. Lo que marques va a la Papelera de reciclaje.",
        Scan = "Buscar restos",
        NothingFound = "No hay nada para limpiar.",
        RemoveTicked = "Mandar lo marcado a la Papelera de reciclaje",
        LeftoverKindName = k => k switch
        {
            LeftoverKind.ReleaseDownload => "Versión descargada",
            LeftoverKind.HelperScript => "Script de ayuda",
            LeftoverKind.TempFiles => "Archivos temporales",
            LeftoverKind.OldMenu => "Menú viejo de PowerShell",
            LeftoverKind.NeoForgeProfile => "Instalación del launcher",
            _ => "Otra carpeta del juego",
        },
        WhatColumn = "Qué",
        WhereColumn = "Dónde",
        SizeColumn = "Tamaño",
        FolderContents = (worlds, shots) => $"{worlds} {(worlds == 1 ? "mundo" : "mundos")}, {shots} {(shots == 1 ? "captura" : "capturas")}",
        LeftoversRemoved = (removed, failed) =>
            (removed == 1 ? "Se quitó 1." : $"Se quitaron {removed}.")
            + (failed > 0 ? $" {failed} no se {(failed == 1 ? "pudo" : "pudieron")} quitar; el panel Detalles dice por qué." : string.Empty),
        GameFolderTickedAsk = "Marcaste una carpeta del juego. Sus mundos y capturas van con ella a la Papelera de reciclaje. ¿Seguimos?",

        UninstallTitle = "Desinstalar",
        UninstallIntro = "Saca el pack de la parte del juego de esta PC. Minecraft, tus otras instalaciones y NeoForge quedan.",
        RemoveInstallation = "Quitar la instalación de CosmioCraft del launcher",
        RemoveGameFolder = "Mandar la carpeta del juego a la Papelera de reciclaje",
        KeepThings = "Antes, mover mis mundos, capturas y configuración a Documentos\\CosmioCraft (kept)",
        RemovePackMods = "Sacar los mods del pack de la carpeta del juego (tus propios mods quedan)",
        UninstallButton = "Desinstalar",
        UninstallAsk = "¿Desinstalar CosmioCraft de la parte del juego ahora?",
        RemovedInstallation = "Se quitó la instalación del launcher.",
        KeptIn = dir => $"Tus cosas se movieron a {dir}.",
        FolderRemoved = "La carpeta del juego está en la Papelera de reciclaje.",
        FolderLeft = dir => $"La carpeta del juego quedó en {dir}, porque algo adentro no se pudo mover.",
        ModsRemoved = n => n == 1
            ? "1 mod del pack está en la Papelera de reciclaje."
            : $"{n} mods del pack están en la Papelera de reciclaje.",
        ModsLeft = dir => $"Los mods del pack se movieron a {dir}.",
        NothingToRemove = "El pack no está instalado, así que no hay nada para desinstalar.",
        AppItself = "Para quitar esta app, usá Aplicaciones instaladas en la Configuración de Windows.",
        OpenAppsFeatures = "Abrir Aplicaciones instaladas",

        SettingsTitle = "Configuración",
        LanguageLabel = "Idioma",
        LanguageAuto = "El mismo que Windows",
        WhereLabel = "Dónde está el pack",
        ChangeWhere = "Cambiar launcher o carpeta...",
        ChangeWhereNote = "Después de cambiarlo, tocá Instalar en la página Inicio para instalar el pack ahí.",
        MinecraftFolderLabel = "Carpeta de Minecraft",
        UseDefault = "Usar la de siempre",
        LogsLabel = "Registros",
        OpenLogs = "Abrir la carpeta de registros",

        LauncherDialogTitle = "¿Qué launcher usás?",
        LauncherDialogIntro = "Elegí el launcher con el que jugás CosmioCraft.",
        OptionOfficial = "Minecraft Launcher (el de Microsoft)",
        OptionSKlauncher = "SKlauncher",
        OptionOther = "Otro launcher (Prism, CurseForge, Modrinth App, ATLauncher...)",
        FoundOnPc = "(está en esta PC)",
        OtherInstanceNote = (mc, nf) => $"Primero creá una instancia en ese launcher con Minecraft {mc} y NeoForge {nf}, y después elegí su carpeta del juego: la que tiene (o va a tener) la carpeta \"mods\".",
        InstanceFolder = "Carpeta del juego de la instancia:",
        InstancesFound = "Instancias encontradas en esta PC:",
        PickInstanceFolder = "Elegí la carpeta del juego de la instancia",
        NoFolderPicked = "Primero elegí la carpeta del juego de la instancia.",
        InstanceNeoForge = (need, has) => has.Length == 0
            ? $"Esta instancia no tiene NeoForge. Ponele NeoForge {need} en tu launcher antes de jugar."
            : $"Esta instancia tiene NeoForge {has}, pero el pack necesita {need}. Cambialo en tu launcher antes de jugar.",

        AboutTitle = "Acerca de",
        AppVersion = v => "Versión de la app " + v,
        ProjectPage = "Página del proyecto en GitHub",
        WhatsNew = v => $"Novedades de {v}",
        NoNotes = "Esta versión no tiene notas.",
        Privacy = "La app no manda nada sobre vos a ningún lado. Solo descarga: el pack desde GitHub, los mods desde Modrinth, NeoForge desde su propio sitio y Java desde Adoptium si lo permitís.",
    };
}
