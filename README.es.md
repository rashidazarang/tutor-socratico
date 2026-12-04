[English](README.md) · **Español**

# Tutor socrático

Empieza por la página donde te atoraste. Puedes fotografiar un dibujo, pegar un párrafo o escribir una pregunta con tus propias palabras. El formulario se convierte en el primer mensaje del chat. Cuando el tutor menciona la **Foto 2**, puedes abrirla para consultar el mismo dibujo.

[Abrir el tutor](https://tutor-socratico-blue.vercel.app) · [Leer el skill](skills/socratic-tutor/SKILL.md) · [Leer el caso de estudio](https://rashidazarang.com/case-studies/tutor-socratico)

![Chat en español con una pregunta sobre flotación y dos páginas ilustradas de referencia.](docs/images/material-es.jpg)

## Pruébalo con dos páginas

1. Abre la aplicación, elige **ES** y pulsa **Probar con un ejemplo**. Se cargan dos páginas ilustradas originales. Un bloque de madera de 70 g flota y una moneda de 5 g se hunde. Puedes abrir los dibujos antes de conectar tu cuenta.
2. Pulsa **Empezar**, elige OpenAI, Claude o DeepSeek e introduce tu clave. Cargar el ejemplo es gratuito. Enviar la consulta puede generar cargos en la cuenta del proveedor elegido.
3. Pide una pista, explica tu razonamiento o invita al tutor a plantearte otro caso. Puedes volver a una foto desde la respuesta y agregar material hasta reunir diez imágenes en la conversación.

## Cómo se convierte un skill en una aplicación

El [SKILL.md](skills/socratic-tutor/SKILL.md) describe el criterio de enseñanza. Pide al tutor que haga una pregunta a la vez, muestre un ejemplo cuando alguien se atora y busque demostraciones independientes antes de comunicar un avance. Para probar una estrategia distinta, edita el archivo y reinicia el servidor local.

El [cargador](server/prompt.mjs) lee el cuerpo del Markdown y añade el idioma elegido y el modo de chat guiado. Los [adaptadores](server/providers.mjs) llevan esas instrucciones, la conversación reciente y las imágenes numeradas al formato de cada API. El navegador convierte las sugerencias en botones y abre la imagen correspondiente al tocar una referencia. Ante una consulta fallida se puede editar el envío o reintentar con el material intacto.

| Proveedor | Modelo configurado | API |
| --- | --- | --- |
| OpenAI | `gpt-5.4-mini` | Chat Completions |
| Anthropic | `claude-haiku-5-5` | Messages |
| DeepSeek | `deepseek-flash` | Chat Completions |

## Ejecutar en local

Necesitas Node.js 22 y npm. La aplicación usa las funciones nativas del navegador y de Node.js.

```sh
git clone https://github.com/rashidazarang/tutor-socratico.git
cd tutor-socratico
npm ci
npm test
npm run dev
```

Abre la dirección localhost que imprime el servidor. Necesitas tu propia clave para recibir una respuesta real. Las pruebas usan respuestas simuladas y evitan cargos.

## Publicar tu copia

Importa un fork en Vercel con el preset **Other** o ejecuta `vercel` desde la raíz. Para producción, ejecuta `vercel --prod`. La [configuración](vercel.json) construye el frontend en `dist/`, incluye el skill en la función Node de `/api/tutor` y establece las cabeceras. Cada visitante utiliza su propia clave.

## Datos, dispositivos y límites

- La clave vive en la memoria de la pestaña y se transmite al servidor de este sitio, que reenvía la solicitud al proveedor. Se borra al recargar. Quien despliega una copia controla ese servidor. La aplicación carece de una base de datos de servidor y su código no registra claves, fotos ni conversaciones.
- En **Mi API** puedes activar el guardado en este dispositivo. Al desactivarlo se borra la copia guardada en este navegador. Las consultas posteriores pueden volver a enviar fotos y fragmentos anteriores y generar consumo adicional.
- El dispositivo prepara las fotos en JPEG de hasta 1440 píxeles en el lado largo y 205 KiB por foto. Cada consulta admite 4,2 MB. El tutor conserva el objetivo inicial, las intervenciones que contienen material y los últimos 80 mensajes dentro de los límites de la solicitud.
- En móvil se usa la captura del dispositivo y en computadora se puede abrir la webcam. El dictado utiliza el servicio de voz del navegador cuando está disponible. Puedes editar la transcripción antes de enviarla o usar el micrófono del teclado.
- La revisión de avance es una evaluación que genera el modelo a partir del hilo. La eficacia educativa queda pendiente de un estudio con estudiantes.

[Contribuciones](CONTRIBUTING.md) · [Seguridad](SECURITY.md) · [Licencia MIT](LICENSE)
