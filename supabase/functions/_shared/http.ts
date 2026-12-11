export const corsHeaders = (request: Request) => {
  const allowedOrigin = Deno.env.get('PAYMENT_APP_ORIGIN')
  const requestOrigin = request.headers.get('origin')
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  }

  if (allowedOrigin && requestOrigin === allowedOrigin) {
    headers['Access-Control-Allow-Origin'] = allowedOrigin
  }

  return headers
}

export const jsonResponse = (request: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(request),
      'Content-Type': 'application/json',
    },
  })

export const requiredSecret = (key: string) => {
  const value = Deno.env.get(key)
  if (!value) throw new Error(`Missing server secret: ${key}`)
  return value
}
