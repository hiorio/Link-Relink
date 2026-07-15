# Share Extension scaffold

`app/share.tsx` is the single URL-ingress screen and already uses the same network-free
`LocalLinkSaveService` as in-app saving. `app.config.ts` reserves the iOS App Group
`group.com.example.linkreminder`.

The native iOS Share Extension target is intentionally not generated in this first
foundation phase. When it is added, its only synchronous responsibility is to extract
an HTTP(S) URL, write the shared SQLite Outbox in the App Group container, show the
saved state, and complete the extension request. It must not call the API.

Android share intents should forward the received URL to the same `/share` route. A
minimal native Activity can be added during the system quick-save phase.
