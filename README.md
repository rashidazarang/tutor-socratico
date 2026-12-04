# Tutor socrático

Aplicación de estudio en español. El estudiante puede empezar con una duda, un fragmento de texto, una foto o cualquier combinación de los tres. El formulario se convierte en el primer mensaje del chat. Cada foto conserva su número y se puede abrir desde la conversación. Incluye dos páginas ilustradas originales para probar el flujo.

## Probar en local

Requiere Node.js 22. La aplicación y sus pruebas usan las API nativas del navegador y de Node.js.

```sh
npm ci
npm test
npm run dev
```

Abre la dirección local que imprime el servidor. En **Mi API**, elige un proveedor e introduce una clave de tu propia cuenta. También puedes preparar tu material y conectar la clave al pulsar **Empezar**. El botón **Probar con un ejemplo** carga dos páginas y una pregunta antes de hacer una consulta.

## Proveedores

| Opción | Modelo configurado | Protocolo |
| --- | --- | --- |
| OpenAI | `gpt-5.4-mini` | Chat Completions |
| Claude (Anthropic) | `claude-haiku-5-5` | Messages |
| DeepSeek | `deepseek-flash` | Chat Completions |

Los tres adaptadores envían las fotos como imágenes junto con la conversación. Los modelos y los destinos se definen en `server/providers.mjs`. Cada estudiante necesita acceso al modelo que elija. El proveedor puede cobrar por el material de los turnos anteriores al volver a enviarlo.

Documentación de los proveedores. [OpenAI](https://developers.openai.com/api/docs/models/gpt-5.4-mini) · [Anthropic](https://platform.claude.com/docs/en/models/overview) · [DeepSeek](https://api-docs.deepseek.com/guides/vision/)

## Conversación y material

- La sesión admite diez fotos. El navegador prepara versiones JPEG de hasta 1440 píxeles en el lado largo y 205 KiB por imagen. Una foto borrosa o un documento muy denso se puede sustituir por una toma más cercana antes del envío.
- El estudiante puede pedir una pista, una explicación, un caso distinto o una revisión de su avance. El tutor recibe criterios para distinguir lo que el estudiante resolvió con apoyo y lo que pudo demostrar de forma independiente. Las sugerencias cambian con la respuesta.
- La cámara utiliza la captura del dispositivo en móvil y una vista previa de la webcam en escritorio. Se requiere permiso y un contexto seguro, como HTTPS o localhost.
- El dictado usa el servicio de reconocimiento de voz del navegador cuando está disponible. La transcripción queda en el campo para editarla antes del envío. En otros navegadores se puede usar el dictado del teclado o del sistema.
- La solicitud incluye el material de referencia y los últimos 80 mensajes. En hilos largos conserva también el primer mensaje y los turnos con fuentes. La consulta tiene un límite de 4,2 MB y 200 mensajes. El historial completo sigue disponible en la pestaña.
- Si falla una consulta, el último envío se conserva para reintentar o editar. La aplicación espera una acción del estudiante antes de volver a consultar al proveedor.

## Datos y claves

La clave vive en la memoria de la pestaña. El navegador la transmite en la cabecera Authorization a la función del mismo sitio. La función reenvía la solicitud únicamente al destino fijo del proveedor seleccionado y devuelve el texto del tutor. El código del servidor no escribe claves, fotos ni conversaciones en registros o bases de datos. El alojamiento y el proveedor procesan la petición bajo sus propias condiciones.

El guardado local de la conversación está desactivado inicialmente. Al seleccionarlo en **Mi API**, el navegador conserva conversación, fotos y borrador en IndexedDB. Al desactivarlo, elimina la copia guardada. La clave siempre se vuelve a introducir al recargar. El servicio de voz que utilice el navegador puede procesar el audio por separado.

## Desplegar en Vercel

El proyecto funciona con un frontend estático y una función Node.js. No hace falta configurar claves de proveedor en Vercel.

1. Desde la raíz, ejecuta `npm test` y `npm run build`.
2. En una cuenta de Vercel, importa el repositorio o ejecuta `vercel` desde la raíz para crear un despliegue de vista previa.
3. Para producción, ejecuta `vercel --prod`. La configuración está en `vercel.json`, el frontend en `dist/` y la función en `api/tutor.js`.

Para probar un despliegue con una cuenta propia, envía una foto, abre su referencia en la respuesta y haz una pregunta de seguimiento. Las pruebas automáticas usan proveedores simulados y evitan cargos de inferencia.

## Estructura

- `public/` contiene la interfaz, la gestión de cámara y dictado, el almacenamiento local y los materiales de ejemplo.
- `api/tutor.js` recibe las consultas. `server/providers.mjs` valida y transforma los turnos, y `server/prompt.mjs` contiene las instrucciones de tutoría.
- `tests/` comprueba el contrato HTTP, los adaptadores y la continuidad del contexto.

La capacidad de aprendizaje y transferencia a situaciones nuevas requiere evaluación con estudiantes. Las pruebas de software verifican el funcionamiento del producto.
