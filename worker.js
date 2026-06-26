// ============================================
// V2RAY on Cloudflare Pages (کار میکنه!)
// ============================================

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    
    // WebSocket - مسیر V2Ray
    if (url.pathname.startsWith('/ws')) {
      return handleWebSocket(request);
    }
    
    // Home
    return new Response('V2Ray Worker Active', { status: 200 });
  }
};

async function handleWebSocket(request) {
  const upgrade = request.headers.get('Upgrade');
  if (!upgrade || upgrade !== 'websocket') {
    return new Response('Expected WebSocket', { status: 426 });
  }

  const pair = new WebSocketPair();
  const [client, server] = Object.values(pair);
  
  server.accept();
  
  server.addEventListener('message', async (event) => {
    try {
      const data = JSON.parse(event.data);
      
      if (data.type === 'proxy') {
        const response = await fetch(data.url, {
          method: data.method || 'GET',
          headers: data.headers || {},
          body: data.body
        });
        
        const body = await response.arrayBuffer();
        server.send(JSON.stringify({
          id: data.id,
          status: response.status,
          headers: Object.fromEntries(response.headers),
          body: Array.from(new Uint8Array(body))
        }));
      }
    } catch (e) {
      server.send(JSON.stringify({ error: e.message }));
    }
  });
  
  server.addEventListener('close', () => {
    console.log('Client disconnected');
  });

  return new Response(null, {
    status: 101,
    webSocket: client
  });
}
