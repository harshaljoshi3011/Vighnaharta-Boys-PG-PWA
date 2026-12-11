import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { constantTimeEqual, sha256Hex } from '../_shared/phonepe.ts'
import { jsonResponse, requiredSecret } from '../_shared/http.ts'

interface PhonePeWebhook {
  event?: unknown
  payload?: {
    merchantId?: unknown
    merchantOrderId?: unknown
    orderId?: unknown
    amount?: unknown
    state?: unknown
    paymentDetails?: Array<{
      transactionId?: unknown
      state?: unknown
    }>
  }
}

const supabaseUrl = requiredSecret('SUPABASE_URL')
const serviceRoleKey = requiredSecret('SUPABASE_SERVICE_ROLE_KEY')
const adminClient = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } })

Deno.serve(async request => {
  if (request.method !== 'POST') return jsonResponse(request, { error: 'Method not allowed' }, 405)

  const username = requiredSecret('PHONEPE_WEBHOOK_USERNAME')
  const password = requiredSecret('PHONEPE_WEBHOOK_PASSWORD')
  const expectedAuthorization = await sha256Hex(`${username}:${password}`)
  const authorization = request.headers.get('authorization') ?? ''
  if (!constantTimeEqual(authorization.toLowerCase(), expectedAuthorization)) {
    return jsonResponse(request, { error: 'Unauthorized' }, 401)
  }

  let body: PhonePeWebhook
  try {
    const rawBody = await request.text()
    if (new TextEncoder().encode(rawBody).byteLength > 64 * 1024) {
      return jsonResponse(request, { error: 'Request is too large' }, 413)
    }
    body = JSON.parse(rawBody) as PhonePeWebhook
  } catch {
    return jsonResponse(request, { error: 'Request body must be valid JSON' }, 400)
  }

  const event = body.event
  const payload = body.payload
  const expectedMerchantId = requiredSecret('PHONEPE_MERCHANT_ID')
  if (
    (event !== 'checkout.order.completed' && event !== 'checkout.order.failed')
    || !payload
    || payload.merchantId !== expectedMerchantId
    || typeof payload.merchantOrderId !== 'string'
    || typeof payload.orderId !== 'string'
    || typeof payload.amount !== 'number'
    || !Number.isSafeInteger(payload.amount)
  ) {
    return jsonResponse(request, { error: 'Unsupported or malformed PhonePe event' }, 400)
  }

  const isCompleted = event === 'checkout.order.completed' && payload.state === 'COMPLETED'
  const isFailed = event === 'checkout.order.failed' && payload.state === 'FAILED'
  if (!isCompleted && !isFailed) {
    return jsonResponse(request, { error: 'PhonePe event state does not match its event type' }, 400)
  }

  const { data: payment, error: lookupError } = await adminClient
    .from('phonepe_rent_payments')
    .select('amount_paise, phonepe_order_id')
    .eq('merchant_order_id', payload.merchantOrderId)
    .maybeSingle()
  if (lookupError) {
    console.error('Could not find PhonePe payment order', lookupError.message)
    return jsonResponse(request, { error: 'Could not verify the payment order' }, 500)
  }
  if (!payment) return jsonResponse(request, { error: 'Payment order was not found' }, 404)
  if (Number(payment.amount_paise) !== payload.amount) {
    return jsonResponse(request, { error: 'Payment amount does not match the order' }, 409)
  }
  if (payment.phonepe_order_id !== payload.orderId) {
    return jsonResponse(request, { error: 'PhonePe order ID does not match the saved checkout' }, 409)
  }

  const successfulTransaction = payload.paymentDetails?.find(detail => detail.state === 'COMPLETED')
  const updates = isCompleted
    ? {
      status: 'paid',
      phonepe_order_id: typeof payload.orderId === 'string' ? payload.orderId : null,
      phonepe_transaction_id: typeof successfulTransaction?.transactionId === 'string' ? successfulTransaction.transactionId : null,
      paid_at: new Date().toISOString(),
      last_webhook_event: event,
    }
    : { status: 'failed', last_webhook_event: event }

  let update = adminClient
    .from('phonepe_rent_payments')
    .update(updates)
    .eq('merchant_order_id', payload.merchantOrderId)
    .eq('amount_paise', payload.amount)
  update = isCompleted ? update.neq('status', 'paid') : update.eq('status', 'pending')

  const { error: updateError } = await update
  if (updateError) {
    console.error('Could not apply PhonePe payment event', updateError.message)
    return jsonResponse(request, { error: 'Could not save the payment event' }, 500)
  }

  return jsonResponse(request, { received: true })
})
