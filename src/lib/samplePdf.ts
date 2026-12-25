import { PDFDocument, rgb, StandardFonts } from 'pdf-lib'

/**
 * Generates a realistic 2-page fake PDF entirely in the browser so users can
 * test true redaction, PII auto-detection, and exact-KB compression safely.
 */
export async function createSamplePdf(): Promise<{ bytes: Uint8Array; fileName: string }> {
  const doc = await PDFDocument.create()
  doc.setTitle('Confidential Tenant Verification - Alex Morgan')
  doc.setAuthor('Alex Morgan')
  doc.setSubject('SSN, Bank & Contact Details')
  doc.setCreator('Sample HR & Leasing Portal')

  const font = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)

  const ink = rgb(0.08, 0.1, 0.14)
  const muted = rgb(0.38, 0.43, 0.5)
  const accent = rgb(0.06, 0.52, 0.36)
  const panel = rgb(0.95, 0.96, 0.98)
  const rule = rgb(0.84, 0.87, 0.91)

  // --- Page 1 ---
  const p1 = doc.addPage([595, 842])
  p1.drawRectangle({ x: 0, y: 742, width: 595, height: 100, color: rgb(0.06, 0.09, 0.16) })
  p1.drawText('APPLICANT VERIFICATION PACKET', { x: 44, y: 794, size: 18, font: bold, color: rgb(1, 1, 1) })
  p1.drawText('Demo file generated locally by HushDoc  |  All details below are 100% fake', {
    x: 44,
    y: 768,
    size: 10,
    font,
    color: rgb(0.76, 0.81, 0.88),
  })

  p1.drawText('Section 1: Personal Contact & Identity', { x: 44, y: 700, size: 13, font: bold, color: ink })
  p1.drawLine({ start: { x: 44, y: 690 }, end: { x: 551, y: 690 }, thickness: 1, color: rule })

  p1.drawRectangle({ x: 44, y: 500, width: 507, height: 174, color: panel, borderColor: rule, borderWidth: 1 })

  const rows: Array<[string, string]> = [
    ['Full Legal Name', 'Alex Morgan'],
    ['Email Address', 'alex.morgan.demo@example.com'],
    ['Mobile Phone', '+1 (415) 555-0194'],
    ['Social Security (SSN)', '123-45-6789'],
    ['Backup Card Ref.', '4532 8910 2234 5567'],
    ['Reference Keyword', 'PROJECT-PINEAPPLE'],
  ]

  let y = 644
  for (const [label, value] of rows) {
    p1.drawText(label, { x: 62, y, size: 10.5, font: bold, color: muted })
    p1.drawText(value, { x: 224, y, size: 11.5, font: bold, color: ink })
    y -= 26
  }

  p1.drawText('Section 2: Why normal black boxes fail', { x: 44, y: 458, size: 13, font: bold, color: ink })
  p1.drawLine({ start: { x: 44, y: 448 }, end: { x: 551, y: 448 }, thickness: 1, color: rule })

  const paragraphs = [
    'Many free editors simply draw a dark rectangle ON TOP of your PDF text.',
    'Anyone who receives that file can still highlight, copy, or search the hidden',
    'text underneath the rectangle using any PDF reader.',
    '',
    'HushDoc permanently flattens each page into fresh pixels, paints redactions',
    'directly into the image, removes the hidden text layer, and strips document',
    'metadata (like Author and Title) right inside your browser.',
  ]
  let py = 422
  for (const line of paragraphs) {
    p1.drawText(line, { x: 44, y: py, size: 11, font, color: ink })
    py -= 18
  }

  p1.drawRectangle({ x: 44, y: 205, width: 507, height: 68, color: rgb(0.92, 0.98, 0.95), borderColor: accent, borderWidth: 1 })
  p1.drawText('TIP: Try "Auto-detect PII" on the right panel, then draw a box over', {
    x: 62,
    y: 244,
    size: 11,
    font: bold,
    color: accent,
  })
  p1.drawText('any extra line with your mouse or finger, and export under 250 KB.', {
    x: 62,
    y: 224,
    size: 11,
    font,
    color: ink,
  })

  p1.drawText('HushDoc Local Demo  •  Page 1 of 2', { x: 44, y: 44, size: 9.5, font, color: muted })

  // --- Page 2 ---
  const p2 = doc.addPage([595, 842])
  p2.drawText('Section 3: Recent Monthly Summary (Demo)', { x: 44, y: 786, size: 14, font: bold, color: ink })
  p2.drawLine({ start: { x: 44, y: 774 }, end: { x: 551, y: 774 }, thickness: 1, color: rule })

  p2.drawRectangle({ x: 44, y: 724, width: 507, height: 32, color: rgb(0.06, 0.09, 0.16) })
  p2.drawText('Date', { x: 60, y: 736, size: 10, font: bold, color: rgb(1, 1, 1) })
  p2.drawText('Description', { x: 160, y: 736, size: 10, font: bold, color: rgb(1, 1, 1) })
  p2.drawText('Amount (USD)', { x: 446, y: 736, size: 10, font: bold, color: rgb(1, 1, 1) })

  const txns: Array<[string, string, string]> = [
    ['2026-12-01', 'Monthly Studio Lease', '-$1,450.00'],
    ['2026-12-04', 'Client Design Retainer', '+$3,200.00'],
    ['2026-12-09', 'Internet & Utilities', '-$94.50'],
    ['2026-12-12', 'Cloud Backup Plan', '-$12.00'],
    ['2026-12-18', 'Freelance Consulting', '+$850.00'],
    ['2026-12-22', 'Transit & Coffee', '-$68.25'],
  ]

  let ty = 696
  txns.forEach(([date, desc, amt], idx) => {
    if (idx % 2 === 1) {
      p2.drawRectangle({ x: 44, y: ty - 8, width: 507, height: 28, color: panel })
    }
    p2.drawText(date, { x: 60, y: ty, size: 10.5, font, color: muted })
    p2.drawText(desc, { x: 160, y: ty, size: 10.5, font, color: ink })
    p2.drawText(amt, { x: 446, y: ty, size: 10.5, font: bold, color: amt.startsWith('+') ? accent : ink })
    ty -= 28
  })

  p2.drawRectangle({ x: 44, y: 458, width: 507, height: 60, color: panel, borderColor: rule, borderWidth: 1 })
  p2.drawText('Billing Contact: billing.desk@example.org', { x: 60, y: 492, size: 10.5, font: bold, color: ink })
  p2.drawText('Support Phone: +84 912 345 678  |  Internal Tag: PROJECT-PINEAPPLE', {
    x: 60,
    y: 472,
    size: 10.5,
    font,
    color: muted,
  })

  // Large subtle block to give realistic visual density for compression testing
  for (let i = 0; i < 6; i += 1) {
    p2.drawRectangle({
      x: 44 + i * 84,
      y: 250,
      width: 72,
      height: 140,
      color: rgb(0.12 + i * 0.11, 0.25 + i * 0.08, 0.42 + i * 0.06),
    })
  }
  p2.drawText('Visual color bars above help verify JPEG compression quality at smaller KB limits.', {
    x: 44,
    y: 224,
    size: 10,
    font,
    color: muted,
  })

  p2.drawText('HushDoc Local Demo  •  Page 2 of 2', { x: 44, y: 44, size: 9.5, font, color: muted })

  const bytes = await doc.save()
  return {
    bytes,
    fileName: 'demo-verification-packet.pdf',
  }
}
