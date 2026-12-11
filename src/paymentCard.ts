import { buildPaymentReferenceCode, formatCurrency, formatDate, getResidentRoomLabel, isValidUpiId, PAYMENT_UPI_ID, type Payment, type PaymentConfig, type Resident } from './data'

export const MAX_SCANNER_FILE_BYTES = 1.5 * 1024 * 1024
const ALLOWED_SCANNER_MIME = new Set(['image/png', 'image/jpeg', 'image/webp'])

export const readValidatedScannerFile = (file: File): Promise<string> => new Promise((resolve, reject) => {
  if (!ALLOWED_SCANNER_MIME.has(file.type)) {
    reject(new Error('Only PNG, JPG, or WEBP scanner images are allowed for security.'))
    return
  }
  if (file.size > MAX_SCANNER_FILE_BYTES) {
    reject(new Error('Scanner image must be 1.5 MB or smaller.'))
    return
  }
  const reader = new FileReader()
  reader.onerror = () => reject(new Error('Could not read the selected scanner image.'))
  reader.onload = () => {
    const result = typeof reader.result === 'string' ? reader.result : ''
    if (!result.startsWith('data:image/png;base64,') && !result.startsWith('data:image/jpeg;base64,') && !result.startsWith('data:image/webp;base64,')) {
      reject(new Error('Invalid image encoding detected.'))
      return
    }
    resolve(result)
  }
  reader.readAsDataURL(file)
})

const drawRoundedRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

const loadImage = (src: string): Promise<HTMLImageElement> => new Promise((resolve, reject) => {
  const img = new Image()
  img.onload = () => resolve(img)
  img.onerror = () => reject(new Error('Could not load scanner image.'))
  img.src = src
})

export const buildPaymentCardBlob = async (
  resident: Resident,
  config: PaymentConfig,
  month: string,
  referenceCode = buildPaymentReferenceCode(resident, month),
): Promise<Blob | null> => {
  const width = 720
  const height = 920
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  const upiId = isValidUpiId(config.upiId) ? config.upiId.trim() : PAYMENT_UPI_ID
  const payeeName = config.payeeName.trim() || resident.property

  // Outer canvas background
  const bg = ctx.createLinearGradient(0, 0, width, height)
  bg.addColorStop(0, '#132836')
  bg.addColorStop(0.5, '#0c1723')
  bg.addColorStop(1, '#09131d')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, width, height)

  // Card frame
  ctx.save()
  drawRoundedRect(ctx, 28, 28, width - 56, height - 56, 32)
  ctx.fillStyle = '#0e1d2d'
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = 'rgba(46, 232, 152, 0.4)'
  ctx.stroke()
  ctx.restore()

  // Top header & verified badge
  ctx.fillStyle = '#2ee898'
  ctx.font = '700 15px "Plus Jakarta Sans", "Segoe UI", sans-serif'
  ctx.fillText('VIGHNAHARTA BOYS PG · SAFE RENT SLIP', 60, 82)

  ctx.fillStyle = '#ffffff'
  ctx.font = '800 28px "Plus Jakarta Sans", "Segoe UI", sans-serif'
  ctx.fillText(`Rent Due: 1st ${month}`, 60, 122)

  // Summary box
  drawRoundedRect(ctx, 56, 148, width - 112, 146, 20)
  ctx.fillStyle = '#14263a'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)'
  ctx.lineWidth = 1
  ctx.stroke()

  ctx.fillStyle = '#8aa3ba'
  ctx.font = '600 14px "Plus Jakarta Sans", "Segoe UI", sans-serif'
  ctx.fillText('TENANT', 80, 182)
  ctx.fillText('AMOUNT DUE', 460, 182)

  ctx.fillStyle = '#ffffff'
  ctx.font = '700 22px "Plus Jakarta Sans", "Segoe UI", sans-serif'
  ctx.fillText(resident.name.slice(0, 26), 80, 214)

  ctx.fillStyle = '#2ee898'
  ctx.font = '800 30px "Plus Jakarta Sans", "Segoe UI", sans-serif'
  ctx.fillText(formatCurrency(resident.rent), 460, 220)

  ctx.fillStyle = '#8aa3ba'
  ctx.font = '500 15px "Plus Jakarta Sans", "Segoe UI", sans-serif'
  ctx.fillText(getResidentRoomLabel(resident), 80, 246)
  ctx.fillText(`Ref: ${referenceCode}`, 80, 272)

  // QR Scanner white frame
  const qrBoxSize = 370
  const qrBoxX = (width - qrBoxSize) / 2
  const qrBoxY = 324
  drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 24)
  ctx.fillStyle = '#ffffff'
  ctx.fill()

  if (config.scannerDataUrl) {
    try {
      const img = await loadImage(config.scannerDataUrl)
      const pad = 22
      const maxDim = qrBoxSize - pad * 2
      const scale = Math.min(maxDim / img.width, maxDim / img.height)
      const drawW = img.width * scale
      const drawH = img.height * scale
      const drawX = qrBoxX + (qrBoxSize - drawW) / 2
      const drawY = qrBoxY + (qrBoxSize - drawH) / 2
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(img, drawX, drawY, drawW, drawH)
      ctx.imageSmoothingEnabled = true
    } catch {
      ctx.fillStyle = '#0c1723'
      ctx.font = '700 18px "Plus Jakarta Sans", "Segoe UI", sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('Pay via Verified UPI ID below', width / 2, qrBoxY + qrBoxSize / 2)
      ctx.textAlign = 'left'
    }
  } else {
    ctx.fillStyle = '#0c1723'
    ctx.textAlign = 'center'
    ctx.font = '800 20px "Plus Jakarta Sans", "Segoe UI", sans-serif'
    ctx.fillText('VERIFIED UPI PAYMENT', width / 2, qrBoxY + 145)
    ctx.fillStyle = '#117a4e'
    ctx.font = '700 24px "Plus Jakarta Sans", "Segoe UI", sans-serif'
    ctx.fillText(upiId, width / 2, qrBoxY + 190)
    ctx.fillStyle = '#546f87'
    ctx.font = '500 14px "Plus Jakarta Sans", "Segoe UI", sans-serif'
    ctx.fillText('Upload QR scanner in Payments setup', width / 2, qrBoxY + 230)
    ctx.textAlign = 'left'
  }

  // Verified UPI footer box
  drawRoundedRect(ctx, 56, 722, width - 112, 138, 20)
  ctx.fillStyle = '#14263a'
  ctx.fill()
  ctx.strokeStyle = 'rgba(46, 232, 152, 0.28)'
  ctx.stroke()

  ctx.textAlign = 'center'
  ctx.fillStyle = '#8aa3ba'
  ctx.font = '600 13px "Plus Jakarta Sans", "Segoe UI", sans-serif'
  ctx.fillText(`PAYEE NAME: ${payeeName.toUpperCase()}`, width / 2, 756)

  ctx.fillStyle = '#2ee898'
  ctx.font = '800 22px "Plus Jakarta Sans", "Segoe UI", sans-serif'
  ctx.fillText(`UPI ID: ${upiId}`, width / 2, 792)

  ctx.fillStyle = '#dce8f2'
  ctx.font = '500 13px "Plus Jakarta Sans", "Segoe UI", sans-serif'
  ctx.fillText('Verify payee name before paying & reply with payment screenshot / UTR.', width / 2, 832)
  ctx.textAlign = 'left'

  return new Promise(resolve => canvas.toBlob(blob => resolve(blob), 'image/png'))
}

export const buildReceiptCardBlob = async (
  resident: Resident,
  payment: Payment,
  config: PaymentConfig,
): Promise<Blob | null> => {
  const width = 720
  const height = 740
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  const upiId = isValidUpiId(config.upiId) ? config.upiId.trim() : PAYMENT_UPI_ID
  const payeeName = config.payeeName.trim() || resident.property

  const bg = ctx.createLinearGradient(0, 0, width, height)
  bg.addColorStop(0, '#132836')
  bg.addColorStop(0.5, '#0c1723')
  bg.addColorStop(1, '#09131d')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, width, height)

  ctx.save()
  drawRoundedRect(ctx, 28, 28, width - 56, height - 56, 32)
  ctx.fillStyle = '#0e1d2d'
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = 'rgba(46, 232, 152, 0.48)'
  ctx.stroke()
  ctx.restore()

  // Top Header + PAID badge
  ctx.fillStyle = '#2ee898'
  ctx.font = '700 14px "Plus Jakarta Sans", "Segoe UI", sans-serif'
  ctx.fillText('VIGHNAHARTA BOYS PG · OFFICIAL RECEIPT', 60, 82)

  drawRoundedRect(ctx, 505, 58, 156, 36, 18)
  ctx.fillStyle = 'rgba(46, 232, 152, 0.16)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(46, 232, 152, 0.55)'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.fillStyle = '#2ee898'
  ctx.font = '800 13px "Plus Jakarta Sans", "Segoe UI", sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('PAID & VERIFIED', 583, 81)
  ctx.textAlign = 'left'

  ctx.fillStyle = '#ffffff'
  ctx.font = '800 32px "Plus Jakarta Sans", "Segoe UI", sans-serif'
  ctx.fillText(formatCurrency(payment.amount), 60, 140)

  ctx.fillStyle = '#8aa3ba'
  ctx.font = '500 15px "Plus Jakarta Sans", "Segoe UI", sans-serif'
  ctx.fillText(`Rent settled for ${payment.month}`, 60, 170)

  // Receipt details table box
  drawRoundedRect(ctx, 56, 200, width - 112, 376, 22)
  ctx.fillStyle = '#14263a'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)'
  ctx.lineWidth = 1
  ctx.stroke()

  const rows: [string, string][] = [
    ['Receipt No', payment.id],
    ['Tenant Name', resident.name],
    ['Room & Bed', getResidentRoomLabel(resident)],
    ['Rent Month', payment.month],
    ['Payment Mode', payment.method],
    ['Payment Date', formatDate(payment.paidOn)],
    ['Transaction / Ref ID', payment.referenceId || 'Verified'],
  ]

  rows.forEach(([label, value], index) => {
    const y = 248 + index * 48
    if (index > 0) {
      ctx.beginPath()
      ctx.moveTo(82, y - 30)
      ctx.lineTo(width - 82, y - 30)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)'
      ctx.stroke()
    }
    ctx.fillStyle = '#8aa3ba'
    ctx.font = '600 14px "Plus Jakarta Sans", "Segoe UI", sans-serif'
    ctx.fillText(label, 84, y)

    ctx.fillStyle = '#ffffff'
    ctx.font = '700 15px "Plus Jakarta Sans", "Segoe UI", sans-serif'
    ctx.textAlign = 'right'
    ctx.fillText(String(value).slice(0, 34), width - 84, y)
    ctx.textAlign = 'left'
  })

  // Footer
  drawRoundedRect(ctx, 56, 600, width - 112, 84, 18)
  ctx.fillStyle = '#112233'
  ctx.fill()
  ctx.strokeStyle = 'rgba(46, 232, 152, 0.25)'
  ctx.stroke()

  ctx.textAlign = 'center'
  ctx.fillStyle = '#2ee898'
  ctx.font = '700 15px "Plus Jakarta Sans", "Segoe UI", sans-serif'
  ctx.fillText(`Received by ${payeeName} (${upiId})`, width / 2, 636)

  ctx.fillStyle = '#8aa3ba'
  ctx.font = '500 13px "Plus Jakarta Sans", "Segoe UI", sans-serif'
  ctx.fillText('Thank you for your payment! Keep this receipt for your records.', width / 2, 662)
  ctx.textAlign = 'left'

  return new Promise(resolve => canvas.toBlob(blob => resolve(blob), 'image/png'))
}

export const downloadImageBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export const copyImageBlobToClipboard = async (blob: Blob): Promise<boolean> => {
  try {
    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) return false
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
    return true
  } catch {
    return false
  }
}
