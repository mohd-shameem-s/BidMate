
self.addEventListener('install', () => self.skipWaiting());


self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));


self.addEventListener('fetch', e => {
    if (e.request.mode === 'navigate')
        e.respondWith(
            fetch(e.request, {cache: "no-cache"}).catch(
                () => new Response(
                    'Last Raise requires an internet or local server connection. Reconnect and reload.',
                    {
                        headers: {
                            'Content-Type': 'text/plain'
                        }
                    }
                )
            )
        );
});
