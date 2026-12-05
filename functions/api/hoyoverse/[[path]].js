export async function onRequest(context) {
    const { request, params } = context;
    const url = new URL(request.url);

    const pathSegments = Array.isArray(params.path)
        ? params.path.join('/')
        : params.path || '';

    const targetUrl = `https://public-operation-hk4e-sg.hoyoverse.com/${pathSegments}${url.search}`;

    if (request.method === 'OPTIONS') {
        return new Response(null, {
            status: 204,
            headers: {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type',
            },
        });
    }

    try {
        const upstreamRes = await fetch(targetUrl, {
            method: request.method,
            headers: {
                Accept: 'application/json, text/plain, */*',
            },
        });

        const body = await upstreamRes.text();

        return new Response(body, {
            status: upstreamRes.status,
            headers: {
                'Content-Type':
                    upstreamRes.headers.get('Content-Type') ||
                    'application/json; charset=utf-8',
                'Access-Control-Allow-Origin': '*',
            },
        });
    } catch (err) {
        return new Response(
            JSON.stringify({ retcode: -1, message: err?.message || 'Proxy error' }),
            {
                status: 502,
                headers: {
                    'Content-Type': 'application/json; charset=utf-8',
                    'Access-Control-Allow-Origin': '*',
                },
            }
        );
    }
}