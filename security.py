"""Single-process request throttling and response security headers."""

import time, os
from collections import OrderedDict, deque
from threading import Lock
from starlette.responses import JSONResponse


class RateLimiter:

    def __init__(self):
        self.buckets = OrderedDict()
        self.lock = Lock()

    def allow(self, key, limit, window=60):
        now = time.monotonic()

        with self.lock:
            q = self.buckets.setdefault(key, deque())

            while q and q[0] <= now - window:
                q.popleft()

            self.buckets.move_to_end(key)

            while len(self.buckets) > 10000:
                self.buckets.popitem(last=False)

            if len(q) >= limit:
                return False

            q.append(now)

            return True


limiter = RateLimiter()


async def security_middleware(request, call_next):
    path = request.url.path

    response = None

    if path.startswith('/api/'):
        ip = request.client.host if request.client else 'unknown'

        auth = request.method == 'POST' and (
            path.startswith('/api/profile/') or
            path == '/api/auth/google'
        )

        chat = path.endswith('/chat') and request.method == 'POST'

        bucket = 'auth' if auth else 'chat' if chat else 'api'

        limit = 30 if auth else 120 if chat else 1200

        if not limiter.allow((ip, bucket), limit):
            response = JSONResponse(
                {'detail': 'Too many requests. Try again shortly.'},
                429,
                headers={'Retry-After': '60'}
            )

    if response is None:
        response = await call_next(request)

    response.headers['X-Content-Type-Options'] = 'nosniff'
    response.headers['X-Frame-Options'] = 'DENY'
    response.headers['Referrer-Policy'] = 'no-referrer'

    if path.startswith('/api/'):
        response.headers['Cache-Control'] = 'no-store'

    if os.getenv('BIDMATE_PUBLIC') == '1':
        response.headers['Strict-Transport-Security'] = 'max-age=31536000'

    return response
