import type { InvoiceData } from '../types';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function formatInvoiceFilenameDate(rawDate?: string): string {
  const source = (rawDate || '').trim();
  const match = source.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    const year = match[1];
    const monthIndex = Number(match[2]) - 1;
    const day = match[3];
    const monthName = MONTH_NAMES[monthIndex];
    if (monthName) {
      return `${day}-${monthName}-${year}`;
    }
  }
  const now = new Date();
  const day = String(now.getDate()).padStart(2, '0');
  const monthName = MONTH_NAMES[now.getMonth()];
  return `${day}-${monthName}-${now.getFullYear()}`;
}

/**
 * Builds a filesystem-safe invoice filename:
 * INV-<sno>-<companyname>-<DD-Month-YYYY>-<price_incl_gst>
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

  const datePart = formatInvoiceFilenameDate(invoice.invoiceDate);

  const totalNum = Number(invoice.totalAmount ?? 0);
  const pricePart = Number.isFinite(totalNum)
    ? (Number.isInteger(totalNum) ? String(totalNum) : totalNum.toFixed(2))
    : '0';

  return `${invPart}-${safeCompany}-${datePart}-${pricePart}`;
}
