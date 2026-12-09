import type { Article } from './types'

const articles: Article[] = [
  {
    id: 'what-is-a-csv-file',
    title: '¿Qué es un archivo CSV?',
    summary: 'El archivo de texto, con forma de hoja de cálculo, que BlackBook usa para importar y exportar.',
    group: 'Lo básico',
    body: `CSV significa «comma-separated values», es decir, «valores separados por comas». Es casi la forma más sencilla que existe de guardar una tabla: un archivo de texto en el que cada línea es una fila y las comas separan las columnas.

Una libreta de direcciones diminuta en formato CSV se ve así en un editor de texto:

- Name,Email,Phone
- Sam Okonkwo,sam@example.com,07700 900123
- Priya Shah,priya@example.com,

La primera línea contiene los nombres de las columnas. Cada línea posterior es una persona. Si no hay nada entre dos comas, esa celda está vacía. Si un valor contiene una coma propia, se escribe entre comillas dobles para que no se confunda con el comienzo de una nueva columna.

## Por qué es útil

- **Casi todo puede leerlo.** Excel, Numbers, Google Sheets y LibreOffice abren los archivos CSV como una hoja de cálculo, y la mayoría de las libretas de direcciones pueden exportar uno.
- **Una persona puede leerlo.** No tiene formato oculto: puede abrir el archivo y ver exactamente lo que contiene.
- **No le ata a nada.** Una exportación CSV es suya: puede guardarla, moverla o abrirla en otro sitio, con BlackBook o sin él.

## Lo que no puede hacer

Un archivo CSV solo contiene texto. No tiene imágenes, ni contraseña, ni cifrado, así que cualquiera que consiga el archivo puede leer todos los nombres, números y notas. Guarde los archivos exportados en un lugar de confianza y borre las copias que ya no necesite.

## Fechas y hojas de cálculo

Las hojas de cálculo a veces cambian el formato de lo que abren y convierten un cumpleaños o un número de teléfono largo en otra cosa. Si edita una exportación en una hoja de cálculo antes de volver a importarla, revise esas columnas antes de guardar.`,
  },
  {
    id: 'where-your-book-lives',
    title: 'Dónde se guarda su libreta',
    summary: 'En este dispositivo, sin necesidad de cuenta, y lo que eso significa para usted.',
    group: 'Lo básico',
    body: `BlackBook guarda su libreta de direcciones en el dispositivo que está usando. En un navegador, vive en el almacenamiento que ese navegador reserva para este sitio; en la aplicación del teléfono, vive en el almacenamiento propio de la aplicación. Nada sobre las personas de su libreta se envía a ningún sitio, salvo que inicie sesión, lo que activa la copia de seguridad en línea.

No necesita una cuenta para usar BlackBook. Todo funciona sin iniciar sesión.

## Qué significa en la práctica

- **Cada dispositivo tiene su propia libreta.** Las personas que añade en el portátil no aparecen solos en el teléfono. La copia de seguridad en línea es lo que los une. Un archivo de copia de seguridad es la forma de pasarlos de uno a otro.
- **Borrar el navegador puede borrar la libreta.** Eliminar los datos o el historial de este sitio, usar una ventana privada o desinstalar la aplicación elimina la libreta guardada allí.
- **Los contactos del dispositivo son aparte.** BlackBook no añade nada, no modifica ni se sincroniza con la libreta de direcciones integrada en su teléfono.

## Tener una copia

Como la libreta de su dispositivo puede ser la única copia, conviene tener otra:

1. Inicie sesión con su Universal ID. La copia de seguridad en línea cifrada se pone en marcha sola.
2. Guarde de vez en cuando un archivo de copia de seguridad (Ajustes y luego Copia y exportar en la aplicación del teléfono; Acciones, luego Avanzado y luego Copia y exportar en el sitio web) y consérvelo en un lugar seguro. Lo contiene todo, tareas incluidas, y puede llevar contraseña.
3. O exporte un archivo CSV, que cualquier hoja de cálculo o libreta de direcciones puede leer, pero que deja fuera sus tareas.

## Ajustar esta app

Las opciones sobre el aspecto y el funcionamiento de la aplicación en este dispositivo, como las pestañas que se muestran, se guardan en este dispositivo. Un archivo de copia de seguridad también las incluye, pero solo Sustituir todo las recupera.`,
  },
  {
    id: 'importing-and-exporting',
    title: 'Añadir personas y sacarlas',
    summary: 'Un solo Importar para personas, notas, tareas y copias de seguridad, y una exportación CSV.',
    group: 'Cómo funciona',
    body: `## Una puerta para entrar y otra para salir

Todo lo que entra en BlackBook pasa por **Importar**: Ajustes y luego Importar en la aplicación del teléfono, o Acciones, luego Avanzado y luego Importar en el sitio web. Ofrece cinco opciones:

- **Personas**, desde un archivo CSV y, en la aplicación del teléfono, desde los contactos de su teléfono.
- **Personas desde OneNote**, una persona por cada página. Consulte Trae tus notas de OneNote.
- **Notas**, desde archivos de Word, páginas web (.html, .htm, .mht), texto sin formato o Markdown. Consulte Trae tus notas de OneNote.
- **Tareas**, desde una lista en un archivo de texto, Markdown, hoja de cálculo o calendario (más abajo).
- **Restaurar una copia de BlackBook**, que abre un archivo de copia de seguridad que usted guardó (consulte Su archivo de copia de seguridad).

Todo lo que sale está en **Copia y exportar**: Ajustes y luego Copia y exportar en la aplicación del teléfono, o Acciones, luego Avanzado y luego Copia y exportar en el sitio web. Ahí se guarda un archivo de copia de seguridad y se exporta un CSV.

## Exportar

La exportación guarda toda su libreta en un archivo CSV con la fecha de hoy en el nombre. Tiene una columna para el nombre, el correo, las etiquetas, las notas, el cumpleaños, el teléfono, la empresa y para indicar si el cumpleaños o la ficha de una persona están ocultos, de modo que volver a importarlo restaura a sus personas tal como las dejó. El archivo se abre en cualquier hoja de cálculo. Deja fuera sus tareas: para una copia completa, guarde mejor un archivo de copia de seguridad (consulte Su archivo de copia de seguridad).

## Importar un archivo CSV

Elija Importar y luego Personas. Puede importar un archivo CSV exportado desde BlackBook o desde otra libreta de direcciones. Usted elige si **añadir** las personas del archivo a su libreta o **sustituir** su libreta por ellas.

BlackBook entiende los nombres de columna que usan Google Contacts y Outlook. Por ejemplo:

- Una columna «Categories», «Groups» o «Labels» se lee como etiquetas.
- «Mobile», «Telephone» o las columnas de teléfono numeradas de Google se leen como el número de teléfono.
- «Organisation» y la columna de organización de Google se leen como la empresa.

Las filas sin nombre ni correo electrónico se omiten.

## Cumpleaños en un archivo

Los cumpleaños se aceptan como 1990-06-04, 4 June 1990, June 4 o --06-04 (un cumpleaños sin año). Una fecha escrita como 04/06/1990 se rechaza a propósito: en el Reino Unido es el 4 de junio y en Estados Unidos el 6 de abril, y adivinar sería un error para la mitad de los usuarios.

## Desde los contactos de su teléfono

En la aplicación del teléfono, puede elegir a una persona de los contactos del teléfono para rellenar una ficha nueva, o importar toda la libreta del teléfono de una vez con Importar y luego Personas. La importación completa omite a quien ya está en su libreta, así que puede repetirla más adelante sin problema. En Chrome para Android, el selector de contactos del navegador ofrece lo mismo para un nombre, un correo y un número.

BlackBook solo lee los contactos de su teléfono cuando usted lo pide y nunca escribe nada en ellos. La nota de la ficha de contacto del teléfono no se copia.

## Importar tareas

Elija Importar y luego Tareas para traer una lista que ya lleva en otro sitio. Puede elegir varios archivos a la vez, y cada archivo se lee en su dispositivo; no se sube nada.

- **Texto y Markdown (.txt, .md).** Una tarea por línea. Las viñetas y los números se quitan, una casilla marcada ([x]) llega como hecha y las líneas con sangría bajo una tarea pasan a ser sus detalles. Los encabezados de Markdown son nombres de sección, no tareas, así que se dejan fuera.
- **Hojas de cálculo (.csv, .tsv).** Las columnas se leen por su nombre: Title, Task o Content para la tarea, Notes o Description para sus detalles, Due o Deadline para su fecha, y Done, Completed o Status para saber si está hecha. La exportación de Todoist funciona tal cual; sus secciones se dejan fuera.
- **Archivos de calendario (.ics).** Las tareas del archivo, con sus detalles, sus fechas de vencimiento y si estaban hechas.

Se leen fechas de vencimiento escritas como 2026-10-25 o 25 October 2026. Una fecha escrita como 04/06/2026 se deja fuera a propósito, igual que con los cumpleaños: la tarea llega igualmente, solo que sin fecha.

Verá lo que se ha encontrado antes de que se añada nada, y puede quitar cualquier elemento deslizándolo. Importar activa la pestaña Tareas, para que vea lo que ha llegado.`,
  },
  {
    id: 'tags-lists-and-hiding',
    title: 'Etiquetas, listas de correo y personas ocultas',
    summary: 'Formas de organizar su libreta sin borrar a nadie.',
    group: 'Cómo funciona',
    body: `## Etiquetas

Las etiquetas son sus propios rótulos, como Familia, Trabajo o Club de lectura. Una libreta nueva empieza sin ninguna, porque la forma de clasificar a las personas es cosa suya. Puede crear tantas como quiera, dar un color a cada una y poner a una persona en todas las etiquetas que correspondan. El filtro muestra a todas las personas que tengan alguna de las etiquetas elegidas.

## Listas de correo

Si muestra la pestaña Envíos (su ojo en Orden de las pestañas, en **Ajustar esta app**), puede guardar grupos de personas a las que escribe a la vez. Una lista es un tipo de etiqueta. Al copiar una lista obtiene una línea de nombres y direcciones lista para pegar en el campo Para de Gmail, Outlook o Apple Mail. Las personas sin correo quedan fuera, y una dirección repetida se incluye una sola vez.

## Ocultar a alguien de la lista

Deslice una ficha hacia la derecha en el teléfono, o use el botón redondo de su esquina, para quitar a alguien de la lista principal. Queda oculto al navegar, nunca al buscar: escriba su nombre y aparecerá atenuado, con el mismo botón para devolverlo. Un cajón al final de la lista muestra a todas las personas ocultas.

## Ocultar un recordatorio de cumpleaños

La vista de cumpleaños muestra a todas las personas con un cumpleaños registrado, del más cercano al más lejano. Puede ocultar a una persona de esa vista sin borrar la fecha. Ocultar a alguien de la lista principal y ocultar su cumpleaños son decisiones independientes.

## Borrar

Borrar siempre pide confirmación y nombra a quién se va a borrar. En el teléfono, deslizar una ficha hacia la izquierda solo descubre el botón Borrar; el gesto por sí solo no borra nada. También puede seleccionar a varias personas para borrarlas, etiquetarlas u ocultarlas a la vez.`,
  },
  {
    id: 'the-pin-lock',
    title: 'Lo que hace el PIN y lo que no hace',
    summary: 'Un bloqueo de 4 dígitos para la aplicación, no un cifrado de la libreta.',
    group: 'Privacidad y seguridad',
    body: `Puede establecer un PIN de 4 dígitos para que BlackBook lo pida cada vez que se inicie en ese dispositivo: después de cerrarlo o de recargar la página. Volver a él desde otra app no lo vuelve a pedir. Sirve para impedir el paso a alguien que coja su teléfono u ordenador.

## Lo que protege

- Impide que nadie abra la aplicación en este dispositivo sin el PIN.
- Tras cinco intentos fallidos seguidos, el teclado le hace esperar antes de volver a intentarlo, y la espera se duplica cada vez.
- Su PIN nunca se guarda. BlackBook solo conserva una huella codificada, deliberadamente lenta de comprobar, lo que encarece los intentos de adivinarlo.
- El bloqueo pertenece solo a este dispositivo y nunca se sube a internet.

## Lo que no hace

El PIN bloquea la aplicación, no los datos. Su libreta sigue en el almacenamiento del dispositivo igual que antes, así que no sustituye al bloqueo de pantalla ni al código de su dispositivo. Cuatro dígitos solo permiten 10 000 combinaciones, muy pocas para ser una clave de cifrado segura.

## Si olvida su PIN

Nadie puede decirle su PIN ni quitar el bloqueo por usted. La única forma de pasar un PIN olvidado es el botón «Forgotten your PIN?» de la pantalla de bloqueo, que **borra la libreta de este dispositivo** y empieza de nuevo, sin bloqueo. Eso es lo que hace que sea seguro ofrecerlo: un desconocido podría vaciar la aplicación, pero nunca leerla.

Si usa la copia de seguridad en línea cifrada, olvidar el PIN es solo una molestia: vuelva a iniciar sesión (e introduzca su frase de contraseña de la copia, si añadió una) y su libreta volverá. Si tiene un archivo de copia de seguridad, olvidar el PIN es solo una molestia: después del restablecimiento, elija Importar y luego Restaurar una copia de BlackBook, seleccione el archivo y su libreta volverá. Sin ella no hay nada que restaurar, así que guarde una copia de seguridad antes de establecer un PIN.`,
  },
  {
    id: 'encrypted-online-backup',
    title: 'La copia de seguridad en línea cifrada',
    summary: 'Cómo se cifra su libreta antes de salir del dispositivo, quién tiene la clave y qué añade una frase de contraseña.',
    group: 'Privacidad y seguridad',
    body: `La copia de seguridad en línea es opcional y necesita una Universal ID. Iniciar sesión la activa (en la aplicación del teléfono, inicie sesión desde Ajustes y luego Cuenta), y a partir de ahí BlackBook guarda una copia de su libreta en los servidores de UNI·SIM, para que sobreviva a la pérdida de un dispositivo y se abra en cada dispositivo en el que inicie sesión. Las opciones de la copia están en Copia en línea: Ajustes, luego Cuenta y luego Copia en línea en la aplicación del teléfono, o Acciones, luego Avanzado y luego Copia en línea en el sitio web.

## Cifrada antes de salir

Su libreta se cifra en su dispositivo antes de enviar nada, con **AES-GCM y una clave de 256 bits**, un estándar muy extendido. Quién puede leer la copia en línea depende de dónde se guarde esa clave, y eso lo decide usted.

## Sin frase de contraseña (la opción predeterminada)

La clave es una clave aleatoria que se guarda con su cuenta en los servidores de UNI·SIM. Eso es lo que permite que un dispositivo nuevo abra su libreta solo con iniciar sesión. Solo su propia cuenta puede obtenerla, pero UNI·SIM **podría** técnicamente leer la copia en línea, como ocurre con la mayoría de las aplicaciones que sincronizan.

## Con una frase de contraseña

Marque Protegerla con una frase de contraseña al activar la copia, o elija más tarde Añadir una frase de contraseña en Copia en línea. Así nadie más que usted puede leer la copia en línea, ni siquiera UNI·SIM.

- La clave se obtiene a partir de su frase de contraseña mediante PBKDF2 con SHA-256 y 600 000 rondas, lo que hace que cada intento de adivinarla sea lento y costoso, y la clave se retira del servidor.
- Su frase de contraseña nunca sale de su dispositivo. **No** es la contraseña de su Universal ID, y cambiar esa contraseña no la afecta.
- Cada uno de sus otros dispositivos se la pide una vez.

Esto importa porque las personas de su libreta no se han registrado en nada. Sus nombres, direcciones y sus notas privadas sobre ellas merecen el mismo cuidado que sus propios datos.

## Con frase de contraseña no hay recuperación

UNI·SIM no guarda entonces ninguna copia de su clave ni tiene forma de restablecer su frase de contraseña. Si la olvida, nadie podrá abrir la copia en línea. La libreta de su dispositivo no se ve afectada, y por eso la copia en línea es una copia de seguridad y no la copia principal.

## Recordar un dispositivo

Con una frase de contraseña, puede pedir a un dispositivo que recuerde la clave para no tener que escribir la frase cada vez. La clave se guarda de forma que la aplicación puede usarla pero no extraerla. Cerrar sesión, o elegir Olvidar este dispositivo, la elimina.

## Cambiarla o borrarla

Cambiar la frase de contraseña, o elegir Quitar la frase de contraseña, exige la actual, incluso en un dispositivo que la recuerda, y vuelve a cifrar la copia en un solo paso. Quitarla vuelve a guardar una clave aleatoria con su cuenta, de modo que sus dispositivos abren la copia en línea solo con volver a iniciar sesión. Desactivar y eliminar la copia en línea borra por completo la copia en línea, deja la libreta de su dispositivo tal como está y hace que volver a iniciar sesión en ese dispositivo no vuelva a activar la copia. Si elimina su Universal ID, la copia en línea se elimina con él.

La copia de seguridad tiene un límite de unos 2 MB de datos cifrados, lo que equivale a muchos miles de personas. Las notas muy largas suelen ser la causa cuando una libreta lo alcanza.`,
  },
  {
    id: 'backup-file',
    title: 'Su archivo de copia de seguridad',
    summary: 'Un solo archivo con todo lo que hay en su libreta, una contraseña opcional y cómo volver a abrirlo.',
    group: 'Privacidad y seguridad',
    body: `Un archivo de copia de seguridad es una copia completa de su libreta en un solo archivo. Para guardar uno, abra Copia y exportar (Ajustes y luego Copia y exportar en la aplicación del teléfono; Acciones, luego Avanzado y luego Copia y exportar en el sitio web) y elija Guardar una copia. En un teléfono se abre el menú de compartir, para que pueda guardar el archivo en Archivos, en una nube o en un correo a sí mismo; en un navegador, se descarga.

## Qué contiene

- Cada persona, con todos sus campos: nombre, correo, teléfono, empresa, dirección, cumpleaños, notas, etiquetas, fijados y quién está oculto.
- Sus etiquetas y listas de correo.
- Su lista de tareas.
- Sus opciones en Ajustar esta app y la vista con la que se abre la lista.

Su PIN no está incluido. El PIN pertenece al dispositivo.

## Protegerlo con contraseña

Su libreta trata de otras personas, que no se han registrado en nada, así que puede bloquear el archivo con una contraseña. Una copia nueva pide una contraseña. Marque Exportar sin contraseña solo si quiere un archivo sin cifrar.

- El archivo se cifra con **AES-GCM y una clave de 256 bits**, un estándar muy extendido.
- La clave se obtiene de su contraseña mediante PBKDF2, SHA-256 y 600 000 rondas, lo que hace que cada intento de adivinarla sea lento y costoso.
- La contraseña nunca se guarda ni se envía a ningún sitio. Nadie, ni siquiera UNI·SIM, puede abrir el archivo sin ella, y no hay forma de restablecerla.

Sin contraseña, el archivo es texto sin cifrar, como una exportación CSV: cualquiera que se haga con él puede leerlo.

## Abrir una copia de seguridad

Elija Importar y luego Restaurar una copia de BlackBook (Ajustes y luego Importar en la aplicación del teléfono; Acciones, luego Avanzado y luego Importar en el sitio web). Elija Abrir una copia y seleccione el archivo, o suéltelo sobre la ventana en un navegador. Si tiene contraseña, se le pedirá. Después elija:

- **Añadir a lo que hay.** Todo lo que ya está en este dispositivo se queda. Se añaden las personas y tareas del archivo y, si alguna está en ambos, se conserva la copia editada más recientemente. Quien ya esté aquí con el mismo nombre y el mismo correo o teléfono no se añade dos veces, y las etiquetas con el mismo nombre se convierten en una sola.
- **Sustituir todo.** La libreta de este dispositivo se cambia por la del archivo, después de que usted lo confirme.

BlackBook comprueba cada campo de un archivo antes de usarlo, así que un archivo dañado o modificado no puede estropear la aplicación.`,
  },
  {
    id: 'using-two-devices',
    title: 'Usar BlackBook en más de un dispositivo',
    summary: 'La fusión al iniciar sesión, el guardado automático y qué pasa cuando dos dispositivos no coinciden.',
    group: 'Privacidad y seguridad',
    body: `Con la copia de seguridad en línea activada, puede abrir la misma libreta en su teléfono, su tableta y su ordenador. Cada dispositivo guarda su propia copia y la copia en línea los mantiene al día.

## Iniciar sesión en un dispositivo nuevo

1. Inicie sesión con su Universal ID (en la aplicación del teléfono, desde Ajustes y luego Cuenta).
2. Si protegió la copia con una frase de contraseña, introdúzcala. Sin ella, basta con iniciar sesión.
3. Si este dispositivo ya tiene personas o tareas propias, como los que añadió antes de iniciar sesión, BlackBook los fusiona con la copia en línea y la guarda de inmediato. No tiene que elegir nada.

Al fusionar, la copia en línea es el punto de partida y se le añaden las personas de este dispositivo. Quien ya esté allí, reconocido como la misma ficha o por el mismo nombre con el mismo correo o teléfono, no se añade dos veces. Las etiquetas con el mismo nombre se convierten en una sola. Fusionar solo añade, así que alguien a quien borró en otro dispositivo puede volver desde un dispositivo que todavía lo tenga. Para quedarse en cambio con la copia en línea tal como está, abra Copia en línea (Ajustes, luego Cuenta y luego Copia en línea en la aplicación del teléfono; Acciones, luego Avanzado y luego Copia en línea en el sitio web) y elija Traer la copia en línea.

## Guardado

Mientras la copia está activa, cada cambio se cifra y se guarda en línea unos segundos después de hacerlo. El aviso de sincronización junto al título indica que un guardado está en camino. Cuando abre BlackBook en otro dispositivo, este descarga la copia más reciente.

## Cuando dos dispositivos no coinciden

La copia en línea se guarda como una libreta completa. Si dos dispositivos han cambiado la libreta desde su último guardado, BlackBook no elige en silencio. Se detiene y le pregunta cuál conservar: la copia en línea más reciente o la versión de este dispositivo. La que no elija se sustituye, así que exporte antes un archivo CSV si tiene dudas.

## Después de cambiar la frase de contraseña

Cuando añade o cambia la frase de contraseña en un dispositivo, los demás dejan de guardar y se la piden una vez. No se pierde nada en ellos, y al desbloquearlos ofrecen volver a fusionar sus personas. Un dispositivo que todavía tenga la clave antigua no puede sobrescribir el cambio. Cuando quita la frase de contraseña, sus otros dispositivos vuelven a abrir la copia en línea por sí solos.

## Pasar su libreta sin cuenta

1. En el dispositivo que tiene su libreta, guarde un archivo de copia de seguridad desde Copia y exportar. Conviene ponerle contraseña si el archivo va a pasar por el correo o por una nube.
2. Lleve el archivo al otro dispositivo, por ejemplo con AirDrop, una nube o el correo.
3. En el otro dispositivo, abra BlackBook, elija Importar y luego Restaurar una copia de BlackBook, y seleccione el archivo.

Si el otro dispositivo es nuevo, elija Sustituir todo. Si ya tiene personas propias, elija Añadir a lo que hay y las dos libretas se fusionarán.`,
  },
  {
    id: 'notes-from-onenote',
    title: "Trae tus notas de OneNote",
    summary: "Exporta páginas de OneNote e importa los archivos como notas, o como personas con una página cada una.",
    group: "Cómo funciona",
    body: `BlackBook no puede abrir un bloc de notas de OneNote por sí mismo, pero lee los archivos que OneNote exporta. Todo se lee en su dispositivo; no se sube nada.

## OneNote para Windows

1. Abra la página o la sección que quiera traer.
2. Elija **Archivo** ▸ **Exportar**.
3. En **Exportar actual**, elija **Página** o **Sección**.
4. En **Seleccionar formato**, elija **Documento de Word** (.docx), o **Página web de un solo archivo** (.mht) si no se ofrece Word.
5. Elija **Exportar** y guarde el archivo.

Un bloc de notas entero no se puede exportar a Word: expórtelo sección por sección.

## OneNote en Mac o en la web

Según Microsoft, OneNote para Mac y OneNote para la web todavía no pueden exportar páginas. Abra el bloc de notas en OneNote para Windows (en la web: **Edición** ▸ **Abrir en la aplicación de escritorio**) o copie las páginas una a una: seleccione todo lo de la página, cópielo, péguelo en un documento de texto o de Word y guárdelo.

## Importar en BlackBook

Elija **Importar** ▸ **Notas**: en la aplicación del teléfono, Importar está en **Ajustes**; en el sitio web, en **Acciones** ▸ **Avanzado**. Puede elegir varios archivos a la vez: Word (.docx), páginas web (.html, .htm, .mht), texto sin formato (.txt) y Markdown (.md).

- Un archivo de Word con varias páginas de OneNote se convierte en una nota por página, separadas en cada título de página.
- El título de cada nota es el título de la página; si no, su primer encabezado; si no, el nombre del archivo.
- El texto llega como texto sin formato: se conservan los párrafos y las listas; no el formato, las imágenes, los dibujos ni los adjuntos.
- Si OneNote escribió la fecha de la página bajo su título, esa será la fecha de la nota.

Verá lo que se ha encontrado antes de que se añada nada, y puede quitar cualquier elemento deslizándolo. Importar activa la pestaña Notas.

## Una página por persona

Si guarda una página por cada persona, como en una sección Personas, elija **Importar** ▸ **Personas desde OneNote**. Cada página pasa a ser una persona en Personas:

- El título de la página es su nombre, y el texto de la página va a sus notas.
- La fecha que OneNote escribe bajo el título pasa a ser el día en que se añadió a la persona.
- Quien ya esté en su libreta con ese nombre conserva lo que tiene, y la página se añade bajo sus notas. Importar otra vez la misma página no añade nada.

Antes de que se añada nada verá todas las páginas y podrá quitar deslizando las que no sean de una persona. También elige cómo ponerles etiqueta:

- **Por sección**: todas las personas del archivo de una sección reciben su nombre como etiqueta, así que al exportar la sección People - James quedan con la etiqueta "People - James". Para esto el archivo debe conservar el nombre que le dio OneNote.
- **Una etiqueta para todos**: escriba una etiqueta, nueva o una que ya tenga.
- **Sin etiqueta**.`,
  },
]

export default articles
