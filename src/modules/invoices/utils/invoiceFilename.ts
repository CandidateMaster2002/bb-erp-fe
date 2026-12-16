import type { InvoiceData } from '../types';

/**
 * Builds a filesystem-safe invoice filename:
 * INV-<sno>-<companyname>-<date>-<price_incl_gst>
 */
export function buildInvoiceFilename(invoice: InvoiceData): string {
  const rawNum = (invoice.invoiceNumber || '000001').trim();
  const invPart = /^inv[-_\s]?/i.test(rawNum)
    ? rawNum.replace(/^inv[-_\s]?/i, 'INV-')
    : `INV-${rawNum}`;

  const rawCompany = (invoice.clientCompany || invoice.clientName || 'Client').trim();
  const safeCompany = rawCompany
    .replace(/[<>:"/\\|?*]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'Client';

  const datePart = (invoice.invoiceDate || new Date().toISOString().split('T')[0]).trim();

  const totalNum = Number(invoice.totalAmount ?? 0);
  const pricePart = Number.isFinite(totalNum)
    ? (Number.isInteger(totalNum) ? String(totalNum) : totalNum.toFixed(2))
    : '0';

  return `${invPart}-${safeCompany}-${datePart}-${pricePart}`;
}
