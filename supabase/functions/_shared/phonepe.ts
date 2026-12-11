import { requiredSecret } from './http.ts'

interface PhonePeTokenResponse {
  access_token?: string
}

interface PhonePeCheckoutResponse {
  orderId?: string
  redirectUrl?: string
}

export const createPhonePeCheckout = async (input: {
  merchantOrderId: string
  amountPaise: number
  redirectUrl: string
}) => {
  const environment = requiredSecret('PHONEPE_ENV')
  if (environment !== 'sandbox' && environment !== 'production') {
    throw new Error('PHONEPE_ENV must be either sandbox or production')
  }
  const isProduction = environment === 'production'
  const tokenUrl = isProduction
    ? 'https://api.phonepe.com/apis/identity-manager/v1/oauth/token'
    : 'https://api-preprod.phonepe.com/apis/pg-sandbox/v1/oauth/token'
  const apiBaseUrl = isProduction
    ? 'https://api.phonepe.com/apis/pg'
    : 'https://api-preprod.phonepe.com/apis/pg-sandbox'
  const credentials = new URLSearchParams({
    client_id: requiredSecret('PHONEPE_CLIENT_ID'),
    client_version: requiredSecret('PHONEPE_CLIENT_VERSION'),
    client_secret: requiredSecret('PHONEPE_CLIENT_SECRET'),
    grant_type: 'client_credentials',
  })
  const tokenResponse = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: credentials,
  })
  if (!tokenResponse.ok) throw new Error(`PhonePe authorization failed (${tokenResponse.status})`)

  const token = await tokenResponse.json() as PhonePeTokenResponse
  if (!token.access_token) throw new Error('PhonePe authorization response did not include an access token')

  const checkoutResponse = await fetch(`${apiBaseUrl}/checkout/v2/pay`, {
    method: 'POST',
    headers: {
      Authorization: `O-Bearer ${token.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      merchantOrderId: input.merchantOrderId,
      amount: input.amountPaise,
      expireAfter: 1800,
      paymentFlow: {
        type: 'PG_CHECKOUT',
        message: 'PG rent payment',
        merchantUrls: { redirectUrl: input.redirectUrl },
      },
    }),
  })
  if (!checkoutResponse.ok) throw new Error(`PhonePe checkout creation failed (${checkoutResponse.status})`)

  const checkout = await checkoutResponse.json() as PhonePeCheckoutResponse
  if (!checkout.redirectUrl || !checkout.orderId) {
    throw new Error('PhonePe checkout response was missing the order ID or redirect URL')
  }

  return checkout
}

export const sha256Hex = async (value: string) => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

export const constantTimeEqual = (left: string, right: string) => {
  if (left.length !== right.length) return false
  let difference = 0
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index)
  }
  return difference === 0
}
