import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { createPhonePeCheckout } from '../_shared/phonepe.ts'
import { corsHeaders, jsonResponse, requiredSecret } from '../_shared/http.ts'

interface CreateOrderRequest {
  residentId?: unknown
  rentMonth?: unknown
  amountPaise?: unknown
}

const supabaseUrl = requiredSecret('SUPABASE_URL')
const supabaseAnonKey = requiredSecret('SUPABASE_ANON_KEY')
const serviceRoleKey = requiredSecret('SUPABASE_SERVICE_ROLE_KEY')
const authClient = createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: false } })
const adminClient = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } })

Deno.serve(async request => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders(request) })
  }
  if (request.method !== 'POST') return jsonResponse(request, { error: 'Method not allowed' }, 405)

  const allowedOrigin = requiredSecret('PAYMENT_APP_ORIGIN')
  let appUrl: URL
  try {
    appUrl = new URL(allowedOrigin)
  } catch {
    return jsonResponse(request, { error: 'Payment app origin is not configured correctly' }, 500)
  }
  const isLocalDevelopment = appUrl.hostname === 'localhost' || appUrl.hostname === '127.0.0.1'
  if (
    appUrl.origin !== allowedOrigin
    || (appUrl.protocol !== 'https:' && !isLocalDevelopment)
  ) {
    return jsonResponse(request, { error: 'Payment app origin must be an HTTPS origin' }, 500)
  }
  const requestOrigin = request.headers.get('origin')
  if (requestOrigin && requestOrigin !== allowedOrigin) {
    return jsonResponse(request, { error: 'Origin is not allowed' }, 403)
  }

  const authorization = request.headers.get('authorization')
  if (!authorization?.startsWith('Bearer ')) {
    return jsonResponse(request, { error: 'A signed-in manager session is required' }, 401)
  }
  const { data: { user }, error: authError } = await authClient.auth.getUser(authorization.slice(7))
  if (authError || !user) return jsonResponse(request, { error: 'Manager session is invalid or expired' }, 401)

  let body: CreateOrderRequest
  try {
    body = await request.json() as CreateOrderRequest
  } catch {
    return jsonResponse(request, { error: 'Request body must be valid JSON' }, 400)
  }

  const residentId = typeof body.residentId === 'string' ? body.residentId.trim() : ''
  const rentMonth = typeof body.rentMonth === 'string' ? body.rentMonth.trim() : ''
  const amountPaise = body.amountPaise
  if (!residentId || residentId.length > 128 || !/^[A-Za-z]+ [0-9]{4}$/.test(rentMonth)) {
    return jsonResponse(request, { error: 'Resident and rent month are invalid' }, 400)
  }
  if (typeof amountPaise !== 'number' || !Number.isSafeInteger(amountPaise) || amountPaise < 100) {
    return jsonResponse(request, { error: 'Amount must be at least ₹1 and provided in paise' }, 400)
  }

  const merchantOrderId = `rent-${crypto.randomUUID()}`
  const { error: insertError } = await adminClient.from('phonepe_rent_payments').insert({
    owner_id: user.id,
    resident_id: residentId,
    rent_month: rentMonth,
    amount_paise: amountPaise,
    merchant_order_id: merchantOrderId,
  })
  if (insertError) {
    console.error('Could not create PhonePe payment record', insertError.message)
    return jsonResponse(request, { error: 'Could not create a rent payment record' }, 500)
  }

  try {
    const checkout = await createPhonePeCheckout({
      merchantOrderId,
      amountPaise,
      redirectUrl: `${appUrl.origin}/?payment=${encodeURIComponent(merchantOrderId)}`,
    })
    const { error: updateError } = await adminClient
      .from('phonepe_rent_payments')
      .update({ phonepe_order_id: checkout.orderId, checkout_url: checkout.redirectUrl })
      .eq('merchant_order_id', merchantOrderId)
      .eq('owner_id', user.id)
    if (updateError) {
      console.error('Could not save PhonePe checkout details', updateError.message)
      return jsonResponse(request, { error: 'Payment checkout was created but could not be saved; contact support before retrying' }, 502)
    }

    return jsonResponse(request, { merchantOrderId, redirectUrl: checkout.redirectUrl })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown PhonePe error'
    console.error('PhonePe checkout setup failed', message)
    const { error: statusError } = await adminClient
      .from('phonepe_rent_payments')
      .update({ status: 'failed' })
      .eq('merchant_order_id', merchantOrderId)
      .eq('owner_id', user.id)
      .eq('status', 'pending')
    if (statusError) console.error('Could not mark failed PhonePe checkout', statusError.message)
    return jsonResponse(request, { error: 'PhonePe could not start this payment. Please try again later.' }, 502)
  }
})
