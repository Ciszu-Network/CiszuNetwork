# To Do List — CiszuBot

> Este archivo solo puede ser editado por Ciszuko Antony.

- [X] La opcion de +18 debe tener un tag +18 en el dashbaord, se debe activar en la opcion "general" de la configuracion del servidor antes. Y en las preferencias del (actualmente no existe un togle o boton para activar el +18 en preferencias del bot, agregalo y vinculalo)

  No pude debuggear todo lo demas por que la config en preferencias del bot n oexsite:

  En las configuracion de +18 el canal de autopics nsfw puede ser independiente es decir, 1 por servidor pero se eligue aparte o usar el mismo canal nsfw. Tambien para mas ocnfiguracion crea comandos nsfw como los de nekotina, es decir, gif para usar con otra persona con actos pornograficos, con flags, subcomandos o sufijos de anime, cartoon, real, etc. Tambien comandos de waifu (mujeres de anime), todos lo mostrable deben ser persona +18, y por default se muestra mujeres pero tambien se puede activar opciones para que salga solo mujeres, solo hombres, o mixto. Y cada comando tambien es usable es decir por ejemplo cz!boobsanimegirl (tetas estilo anime de chica) o cz!dickrealboy (polla real de chico) y asi suseviamente, tambien existiran comandos inclusivos LGBT separados de los normales, activable o desactivable por servidor. como gay, lesbian u transexual y otros. Y por ultimo activable o no comadnos de fetiches por cada comando como femboy, tomboy, rubias, negras, pies. Etc, basicamente gustos o caracteristicas exactas. Entre otros. Siempre todos los personajes mostrables mayor de edad, Finalmente una triple verificacion, para activar el nsfw bot del servidor, ademas de activarlo primero en general y luego la opcion del nsfw. Tambien debe activarlo en las opciones de preferencias del bot de servidor, solamente cuando los 3 esten activos podra configurar el bot +18.
- [X] Actualmente se utilizo el textbox de discord para la opcion config de invitaciones, pero se ve horrible.

  Vamos a desarrollarlo mejor, segun lo que ya esta construido. La lista de emojis, roles y canales No deberian estar estilo lista fuera del textbox, deberian ser iconos. Que al presionar salgau n minimodal popup arriba estilo submenu, como el menu de emojis de windows. Donde se cargara a tiempo real los emojis y su apariencia. Al darle click a uno insertar en el texto y su ubicacion. En vista previa se ve el emoji, en edicion no. Por otro lado, dentro del submenu de emojis de discord debe estar dividido entre 1. emojis del servidor   y 2. emojis de discord (vyarias secciones de emojis directamente de discord), la listya de ryoles y canales igual, submenu popup slider del boton, con la diferencia de que salga una lista con cada canal o rol (son botones diferentes) pero para darle algo mas de diseño cada canal o rol color diferente.

  Finalemnte no utilices diseños de navegador default, usa las liystyas o submenus diseñados. Actualmente se usa el default y se ve horrible, por otro lado. la cadena de opyciones del textbox no debee estar arriba por fuera,y es mejor que este adentro debajo. Has que el textbox tenga altura, agrega un placeholder de texto.  Yy finalmente SIEMPRE agrega estilo lista cuando el textbox es un editable con variables encerrado en llaves. Con posibildiad de copiar.

  Esta textbox utiliza componente que se comparte en otros componentes como las listas,y roles o emojis.

  Por ejemplo en la opcion de cambiar el icono de dashboard de la economia,y para cambiarlo usas el boton de emoji de discord.

  Tambien crearas una variacion de las listas de roles o canales con seleccion multiple para exclusion o inclusion de canales.

  Y finalmente ytanto los submenus de emojis, roles y canales. Debe tener su minisearch para buscar directamente.

  Finalmente en la fila de estilos de texto, agrega el de censura y el de cita.

  Tambien vi un error, existe algunas listas donde se eligue un canal o rol pero luego no puedes deseleccionarlo o quitarlo, debe siempre existir un boton de reniciar, y una opcion en la lista de "quitar" o algo asi.

  Quiero que apliques esto para todas las subopciones o opciones config donde se necesitaba este ecosistema de componentes. Nada de default browser, los bot dashboard profesionales utilizan esto. Utiliza la API de discord si es necesario.
- [X] Sistema de encuestas con votos anonimos o publicos, tiempo de realizacion etc. Estilo pulls actualizacion y animacion visual. Con comandos o botones de discord, registro o cofniguracion en dashboard o con comandos. Limites de encuestas por tiempo o por limites de cantidad simultanea, exclusion de roles. Al finalizar mostrar ganador de ncuenta o pull. Actualmente el sistema no tiene registro ni historial, tampoco tiene opcion para crear una encuesta desde el dashboard. Con las opciones que pedi.

  Al intentar ahcer una encuesta desde dashboard simplemente salio este codigo crudo:

  {"action":"create","question":"TEST","options":["test1","test2"],"anonymous":false,"duration_minutes":0,"channel_id":"1221927081752006656","author_id":"627304822017622016"}

  Y peor aun no se guardo o funciono el historial.

  Actualmente el sistema de añadir o quitar opcioens para la encuesta es una simple textbox, no me gusta, necesito que sea mas profesional, agregar por indice opcion 1 hasta 4 (llimite fremium, con premium ilimitado o hasta que discord pueda). Por cada opcion el texto. Boton de agragar y quitar.
- [ ] Cuando intento casarme yo siendo owner con un admin (no se si afecta por eso) la propeusta "expira" en menos de lo que dice, literalmente al momento, no se si es un error por que YO intento aceptarlo.

  Entonces, para aclarar el tramite o acciones, cuando el usuario envia la propuesta de casamiento, para todos el bot avisa que ese usuario en el canal donde se envio la pateicion, envia el mensaje de que el usuario se queire casar con... Pero. Nunca se mostrara el nombre hasta que el otro usuario rechaze o acepte. El mensaje de aceptar o no, se envia de vista unica al usuario opuesto. Si acepta, se muestra y aparece un mensaje de feliz casados, si no, se muestra con un rechazo y ya...  La accion de divorcio no necesita permiso de la otra persona, pero el de casarse si. Si el otro usuario no presiona nada, simplemente se menciona que nadie respondio SIN decir el nombre de quien se lo envio. Finalmente cada usuario en su configuracion de perfil del servidor puede activar o desactivarse la opcion de que le envien casamiento o no. (en caos de que se le envie mostrar error, asi como cuando muestras errores por bot o admin o rol exclusido por servidor)
- [ ] Se debe forzar y mejorar los cambios de langs, ya que aveces no cambia al momento. O existen ciertas palabras que estan en español. Ademas de que al cambiar el lang, muchos de los textos siguen sin traducirse en todos los langs.
- [X] Agregar configuracion para el comando de bumpear, actualmente creo que solo muestra el bump de las paginas de disboard topgg y otro pero de ciszugamens, lo cual esta bien si esta en el esrvidor de ciszugamens si no.

  Necesito que por default sea ciszugamens, pero si no. El usuario lo puede modificar por comandos o desde el dashboard en la subopcion de bumpear, y modifica el link del servidor (y usar variable para el nombre del servidor)
