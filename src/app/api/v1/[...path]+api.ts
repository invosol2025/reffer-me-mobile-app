// Same-origin browser bridge. Native clients talk directly to the API.
async function proxy(request: Request) {
  const incoming = new URL(request.url);
  const origin = request.headers.get('origin');
  if ((origin && origin !== incoming.origin) || request.headers.get('sec-fetch-site') === 'cross-site') return new Response(null, { status: 403 });
  const prefix = '/api/v1/';
  const path = incoming.pathname.slice(prefix.length);
  if (!incoming.pathname.startsWith(prefix) || !/^(auth|uploads|files|customer|freelancer|leads|rewards|me|notifications|reference-data|workspace)(\/|$)/.test(path) || path.includes('..')) return new Response(null, { status: 404 });
  const upstream = (process.env.MOBILE_API_UPSTREAM_URL || 'http://127.0.0.1:4000/api/v1').replace(/\/+$/, '');
  const headers = new Headers();
  for (const key of ['authorization', 'content-type', 'cookie', 'idempotency-key']) {
    const value = request.headers.get(key);
    if (value) headers.set(key, value);
  }
  try {
    const response = await fetch(`${upstream}/${path}${incoming.search}`, {
      method: request.method, headers, redirect: 'manual', signal: AbortSignal.timeout(30000),
      ...(['GET', 'HEAD'].includes(request.method) ? {} : { body: await request.arrayBuffer() }),
    });
    const output = new Headers({ 'Cache-Control': 'no-store' });
    for (const key of ['content-type', 'set-cookie', 'content-disposition']) {
      const value = response.headers.get(key);
      if (value) output.set(key, value);
    }
    return new Response(response.body, { status: response.status, headers: output });
  } catch {
    return Response.json({ error: { code: 'API_UNAVAILABLE', message: 'Cannot reach the API server. Please try again.' } }, { status: 502 });
  }
}
export { proxy as GET, proxy as POST, proxy as PATCH, proxy as PUT, proxy as DELETE };
