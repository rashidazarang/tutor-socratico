**English** · [Español](README.es.md)

# Socratic Tutor

Start with the page where you got stuck. Photograph a diagram, paste a paragraph, or ask a question in your own words. The form becomes the first message in a guided conversation. When a reply mentions **Photo 2**, you can open that page again.

[Open the tutor](https://tutor-socratico-blue.vercel.app) · [Read the teaching skill](skills/socratic-tutor/SKILL.md) · [Read the case study](https://rashidazarang.com/case-studies/socratic-tutor)

![English study chat with a question about buoyancy and two illustrated source pages.](docs/images/material-en.jpg)

## Try it with two pages

1. Open the app and choose **EN**. Select **Try an example** to load two original illustrated pages. A 70 g wooden block floats. A 5 g coin sinks. Open either page to inspect the drawings.
2. Press **Start**, select OpenAI, Claude or DeepSeek, and enter a key for your account. Loading the example is free. Sending it calls the selected provider and can incur charges.
3. Ask for a hint, explain your reasoning, or ask the tutor to give you a new case. Click a numbered photo reference to check what you were looking at. You can add up to ten photos over the course of the conversation.

## How one skill becomes a product

The teaching policy lives in [SKILL.md](skills/socratic-tutor/SKILL.md). It tells the tutor to ask one question at a time, offer a worked example when someone gets stuck, and look for independent demonstrations before reporting progress. To try a different teaching strategy, edit that file and restart the local server.

The [loader](server/prompt.mjs) reads the Markdown body and adds the selected language and guided-chat setting. The [adapters](server/providers.mjs) place those instructions, the recent conversation and the numbered images into each provider’s request format. The browser turns suggested next actions into buttons and makes a photo reference open the original image. A failed request can be edited or retried with its material intact.

| Provider | Configured model | API |
| --- | --- | --- |
| OpenAI | `gpt-5.4-mini` | Chat Completions |
| Anthropic | `claude-haiku-5-5` | Messages |
| DeepSeek | `deepseek-flash` | Chat Completions |

## Run locally

Use Node.js 22 and npm. The app has zero runtime package dependencies.

```sh
git clone https://github.com/rashidazarang/tutor-socratico.git
cd tutor-socratico
npm ci
npm test
npm run dev
```

Open the localhost URL printed by the server. Your own provider key is only required for a live answer. Modeled replies and upload fixtures in the tests exercise the contracts without spending credits.

## Deploy your own copy

Import a fork in Vercel with the **Other** framework preset, or run `vercel` from the repository root. For production, run `vercel --prod`. The [configuration](vercel.json) builds the static interface into `dist/`, packages the skill with the Node function at `/api/tutor`, and sets the response headers. Visitors bring their own keys; there are no provider environment variables to set.

## Data, devices and limits

- The chosen key lives in tab memory and is sent to this site’s server function for forwarding to the selected provider. Reloading clears it. Operators of a fork control that server. The app has no server-side database or application logging of keys, photos or conversations.
- Local saving is opt-in under **My API**. Turning it off removes the saved conversation from this browser. Future requests can resend earlier images and passages, which can affect provider charges.
- Photos are resized on the device, up to 1440 pixels on the long edge and 205 KiB per JPEG. The API receives up to 4.2 MB per request. It retains the opening goal, source-bearing turns and the last 80 messages within its request limits.
- Mobile capture uses the device camera picker. Desktop uses a webcam if permission is granted. Dictation uses the browser’s speech service where available. Review the transcript before sending. The operating system’s keyboard dictation is another option.
- Tutor progress is a model-generated assessment based on the conversation. Learning outcomes have not been measured in a student study.

[Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [MIT license](LICENSE)
