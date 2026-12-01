interface Env {
  METERED_APP_DOMAIN: string
  METERED_TURN_API_KEY: string
  ALLOWED_ORIGINS: string
}

function json(body: unknown, status: number, origin?: string): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...(origin ? { 'access-control-allow-origin': origin, vary: 'Origin' } : {}),
    },
  })
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin')
    const allowedOrigins = env.ALLOWED_ORIGINS.split(',').map((value) => value.trim())
    const allowedOrigin = origin && allowedOrigins.includes(origin) ? origin : undefined
    const pathname = new URL(request.url).pathname

    if (origin && !allowedOrigin) return json({ error: 'Origin not allowed' }, 403)

    if (pathname === '/health' && request.method === 'GET') {
      return json({ ok: true }, 200, allowedOrigin)
    }
    if (pathname !== '/api/turn-credentials') {
      return json({ error: 'Not found' }, 404, allowedOrigin)
    }

    if (request.method === 'OPTIONS') {
      if (!allowedOrigin) return json({ error: 'Origin not allowed' }, 403)
      return new Response(null, {
        status: 204,
        headers: {
          'access-control-allow-origin': allowedOrigin,
          'access-control-allow-methods': 'GET, OPTIONS',
          'access-control-allow-headers': 'content-type',
          'access-control-max-age': '86400',
          vary: 'Origin',
        },
      })
    }

    if (request.method !== 'GET') {
      return json({ error: 'Method not allowed' }, 405, allowedOrigin)
    }
    if (!env.METERED_APP_DOMAIN || !env.METERED_TURN_API_KEY) {
      return json({ error: 'TURN service is not configured' }, 500, allowedOrigin)
    }

    const meteredUrl = new URL(`https://${env.METERED_APP_DOMAIN}/api/v1/turn/credentials`)
    meteredUrl.searchParams.set('apiKey', env.METERED_TURN_API_KEY)

    try {
      const upstream = await fetch(meteredUrl, {
        headers: { accept: 'application/json' },
      })
      if (!upstream.ok) {
        console.error('Metered credentials request failed with status', upstream.status)
        return json({ error: 'Could not retrieve TURN credentials' }, 502, allowedOrigin)
      }

      const iceServers: unknown = await upstream.json()
      if (!Array.isArray(iceServers) || iceServers.length === 0) {
        return json({ error: 'Metered returned no ICE servers' }, 502, allowedOrigin)
      }

      return json(iceServers, 200, allowedOrigin)
    } catch (error) {
      console.error('Metered credentials request failed', error)
      return json({ error: 'Could not retrieve TURN credentials' }, 502, allowedOrigin)
    }
  },
}
