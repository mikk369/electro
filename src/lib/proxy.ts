const UPSTREAM = 'https://dashboard.elering.ee/api';

/**
 * Forward a GET request to Elering. Browsers can't call Elering directly
 * (it sends no CORS headers), so the app calls these same-origin API routes.
 */
export async function proxyElering(request: Request, path: string): Promise<Response> {
  const { search } = new URL(request.url);
  try {
    const res = await fetch(`${UPSTREAM}/${path}${search}`, { headers: { accept: 'application/json' } });
    return new Response(res.body, {
      status: res.status,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'public, max-age=300',
      },
    });
  } catch {
    return Response.json({ success: false, error: 'upstream unavailable' }, { status: 502 });
  }
}
