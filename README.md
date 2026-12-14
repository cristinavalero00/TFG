# Mise en Place

**Diseña tus emplatados.** Aplicación web para escritorio, con composición 3D ilustrada y guardado manual local.

## Descargar la aplicación preparada

Descarga [Mise-en-Place.zip](entrega/Mise-en-Place.zip) desde la carpeta `entrega/` y descomprímelo. El paquete incluye la aplicación compilada y el código fuente. Sigue `LEEME-APLICACION.txt` para abrirla; necesitas Node.js LTS y un navegador con WebGL.

## Abrir en tu ordenador

Necesitas Node.js LTS (22.12 o posterior) y un navegador de escritorio con WebGL. No necesitas cuentas, claves ni servicios externos.

Desde esta carpeta:

```sh
npm ci
npm run build
node iniciar.mjs
```

El servidor indica la dirección que debes abrir. Mantén la terminal abierta mientras utilizas la aplicación. Para detenerla, pulsa Ctrl+C.

En el paquete que incluye `dist/`, la aplicación ya está compilada: basta `node iniciar.mjs`. Los archivos `Iniciar Mise en Place.bat` (Windows) y `Iniciar Mise en Place.command` (macOS) facilitan el inicio cuando Node está instalado. En macOS, si no permite abrir el `.command`, ejecuta el comando desde Terminal. No abras `dist/index.html` directamente como archivo.

## Desarrollo

```sh
npm ci
npm run dev
```

Comprobaciones:

```sh
npm test
npm run build
```

Prueba funcional de navegador, con Python Playwright y Chromium instalados, contra el servidor de desarrollo o el compilado:

```sh
python tests/browser.py
python tests/recipes.py
```

Admite `MISE_URL` y `CHROMIUM_PATH`. Los resultados y capturas se generan en `test-results/` (ignorado por Git).

## Funciones

- Inicio vacío, galería de composiciones y ejemplo opcional que no se guarda sin tu acción.
- Crear, renombrar, duplicar, abrir y eliminar proyectos con confirmación.
- Seis vajillas: redonda, honda, rectangular, ovalada, cuadrada y pizarra; color configurable.
- Biblioteca de 25 ingredientes, guarniciones, decoración, salsas y formas. Formas tridimensionales procedurales con acabado ilustrado.
- Añadir por clic o arrastre. Selección sincronizada entre lienzo, inspector y capas.
- Mover, rotar, escalar, reflejar, duplicar y eliminar elementos. Ancho y fondo independientes, grosor, color principal, opacidad y elevación editables. Ocho tiradores: esquinas proporcionales y lados independientes; Mayús permite proporción libre.
- Modos de transformación con gizmos en cenital y campos numéricos en ambas vistas.
- Ocultar, bloquear y organizar la lista de capas. Al reordenarlas cambia la superposición de los elementos que se solapan, mediante apilado geométrico. También hay controles para subir, bajar, traer al frente y enviar al fondo. Gravedad apoya las piezas de abajo arriba. Al editar Elevación pasas al modo manual.
- Cámara cenital y oblicua sobre la misma escena. Giro, inclinación, zoom, encuadre y restablecimiento de vista.
- Ocho guías de composición y consulta contextual de teoría del color. La paleta del plato se calcula a partir de los materiales principales de los elementos visibles, con análogos y complementarios según el color elegido. No analiza píxeles de texturas ni iluminación.
- Deshacer/rehacer hasta 100 acciones. Un arrastre equivale a una acción.
- Guardado manual en el navegador, advertencia al salir y estados reales de error.
- Exportación PNG a 1000 × 1000 px y ficha PDF A4 con listado de elementos visibles y notas; paginación de notas largas.
- Exportación cenital o de cámara actual, con guías opcionales y sin controles/selección.
- Copia editable JSON e importación validada para trasladar un proyecto a otro navegador.
- Ayuda y atajos de teclado. Fuentes locales DM Serif Display y Public Sans.

## Fichas técnicas y presentación

Desde el editor, abre **Ficha técnica** para recoger la imagen cenital y una fila por nombre visible. Las nuevas incorporaciones se recogen al abrir desde el plato. Las filas previas se conservan para que puedas revisar cantidades y retirar ingredientes manualmente. La ficha y el emplatado se guardan por separado en este navegador. La biblioteca usa la clave `mise-en-place.recipes.v1`.

- En **Ingredientes** introduce cantidades totales y precios de compra por kg, litro o unidad indicada. El editor propone cantidades orientativas a partir de porciones de referencia, el tamaño relativo de las piezas visibles y las raciones. Comprueba los pesos reales. Las cantidades editadas en la ficha se mantienen al guardarla. Los cambios de cantidades y precios en Exportar solo afectan al documento actual. En **Costes**, indica PVP con IVA por ración y el porcentaje de IVA. El margen solo descuenta ingredientes.
- En **Mis fichas técnicas** puedes crear, buscar, asociar, duplicar y eliminar fichas. Para llevarte la receta utiliza Excel o JSON y vuelve a vincularla al proyecto tras importarla. La copia editable del proyecto contiene la composición gráfica.
- La importación admite fichas JSON, la primera hoja de un XLSX o un CSV con cabeceras. Utiliza la plantilla para conservar los campos generales. Para otras tablas identifica las columnas de ingredientes, unidades, cantidades y precios. Revisa los datos antes de guardar. Límite de 5 MB y 200 ingredientes por ficha.
- En **Sugerir emplatados** elige una distribución. Los esquemas son orientativos. Puedes cambiar la representación de cada alimento o marcarlo como «No mostrar». Se guarda la ficha de partida y se abre una propuesta como proyecto nuevo con su propia ficha. Guarda también el nuevo proyecto para conservarlo.
- El recorrido de inicio explica la selección, el orden de las capas y el tirador de giro. Mayús ajusta el giro a intervalos de 15°. Ctrl o Cmd + C y V copia y pega el elemento en el editor.

### Documentos de cocina

Tanto en Exportar como en Ficha técnica puedes elegir el documento y el formato (PDF o Excel). La ficha técnica muestra ingredientes y procedimiento sin datos económicos. El escandallo contiene precios, coste de ingredientes, margen y venta neta. Los dos informes son independientes. Para trasladar todos los campos entre navegadores usa JSON.

El símbolo ~ indica una estimación. Los precios de catálogo son ejemplos editables en euros, no cotizaciones de proveedores. Los productos sin referencia usan una base genérica de 8 €/kg o litro. El IVA inicial del 10 % y el objetivo de coste del 30 % de la venta neta sirven para sugerir el PVP. El peso sugerido suma solo los gramos y kilos, sin descontar mermas. Revisa las cifras antes de utilizarlas.

## Conservación de proyectos

El guardado usa `localStorage`, con la clave `mise-en-place.projects.v1`. Depende del navegador y del **origen exacto** (protocolo, dirección y puerto). Abrir desde otra dirección no comparte los proyectos. No sincroniza dispositivos. Borrar datos del navegador elimina el almacenamiento local. El modo privado o una cuota agotada pueden impedir guardar.

Descarga una copia editable para conservar los datos transportables. Un PNG o PDF no permite recuperar los objetos editables. Los datos corruptos no se sustituyen silenciosamente por una lista vacía; la aplicación informa del error.

## Alcance y límites

Aplicación web orientada a ordenador, no instalador nativo. No tiene backend ni autenticación. El editor necesita WebGL; en pantallas pequeñas conserva un espacio mínimo de trabajo y requiere desplazamiento horizontal. La gravedad vertical calcula el apoyo sobre las mallas al soltar una pieza. No simula vuelcos, deslizamientos o deformación. La biblioteca es inicial, no un catálogo exhaustivo. Las salsas son formas parametrizables, no un pincel de dibujo libre.

Las dimensiones utilizan una escala convencional en milímetros; no certifican medidas culinarias de alimentos reales. Las guías son referencias visuales y no recolocan objetos ni puntúan composiciones. El PDF visual incluye los elementos visibles y, si hay ficha vinculada, sus filas y cantidades. La pérdida de cambios no guardados tras un cierre inesperado no se puede impedir de forma absoluta.

La aplicación y las pruebas de integración se verifican en Chromium. No se afirma validación con usuarios ni compatibilidad probada en Safari o Firefox. Se respeta reducción de movimiento y hay alternativas numéricas al arrastre; no constituye una auditoría completa de accesibilidad.

## Estructura

- `src/App.tsx`: pantallas, estados e interacciones.
- `src/Scene.tsx`: modelos procedurales, cámara, selección, arrastre y captura 3D.
- `src/model.ts`: tipos, biblioteca, validación y almacenamiento.
- `src/Illustration.tsx`: miniaturas ilustradas.
- `src/style.css`: sistema visual y distribución.
- `tests/`: comprobaciones de datos y recorridos reales de navegador.
- `iniciar.mjs`: servidor local sin dependencias para `dist/`.

## Licencias de dependencias

React, Three.js, Vite, jsPDF y Lucide se distribuyen con sus respectivas licencias de código abierto. DM Serif Display y Public Sans se incluyen a través de Fontsource; conserva los archivos de licencia de esos paquetes al redistribuir sus fuentes. Los volúmenes y las miniaturas se construyen en el código del proyecto. Un atlas original de materiales ilustrados, generado con OpenAI ImageGen para esta aplicación, se utiliza en las superficies y las miniaturas. No se han copiado las imágenes de referencia aportadas por la usuaria.

## Cambios de la versión 1.1

- Ocho tiradores sobre el marco de la selección. El anclaje opuesto se conserva al estirar y una operación se puede cancelar con Escape.
- Campo Fondo independiente. Los proyectos antiguos sin este dato siguen abriéndose; no se cambia la clave de almacenamiento.
- Orden real de superposición mediante apilado de los elementos que se solapan. Desactiva Gravedad para recuperar las elevaciones manuales de proyectos anteriores.
- Análisis cromático local de los colores principales de ingredientes visibles. Las sugerencias no se aplican automáticamente.
- Materiales ilustrados con mayor detalle, aplicados a los volúmenes y a las miniaturas.
- Pruebas adicionales: `node --import tsx tests/interactions.test.ts` y `python tests/corrections.py`.

## Cambios de la versión 1.1.1

Las salsas y formas utilizan un segundo atlas original de texturas ilustradas, generado con OpenAI ImageGen. Sus materiales neutros se tiñen con el color elegido por la persona usuaria. Puntos, trazos, bases, líneas y círculos presentan variaciones de pigmento y contornos suavemente irregulares. La biblioteca, la escena y la exportación mantienen este acabado. Comprobación específica: `python tests/sauces.py`.
