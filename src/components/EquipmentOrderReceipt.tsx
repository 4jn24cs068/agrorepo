import { useState } from 'react';
import { Download, Printer, Sprout, X } from 'lucide-react';
import type { EquipmentOrder } from '../types';
import { downloadEquipmentOrderReceiptPdf } from '../utils/equipmentOrderReceiptPdf';
import { formatEquipmentCurrency, getEquipmentOrderTotals, getEquipmentReceiptNumber } from '../utils/equipmentOrderReceipt';

export function EquipmentOrderReceipt({
  order,
  onClose,
}: {
  order: EquipmentOrder;
  onClose: () => void;
}) {
  const [downloading, setDownloading] = useState(false);
  const [downloadMessage, setDownloadMessage] = useState<string | null>(null);
  const totals = getEquipmentOrderTotals(order);
  const receiptNumber = getEquipmentReceiptNumber(order);
  const orderDate = new Date(
    order.created_at.replace(' ', 'T') + (order.created_at.includes('Z') ? '' : 'Z')
  ).toLocaleString('en-IN');

  const handleDownload = async () => {
    setDownloading(true);
    setDownloadMessage(null);
    try {
      const imagesUnavailable = await downloadEquipmentOrderReceiptPdf(order);
      if (imagesUnavailable) {
        setDownloadMessage('The PDF was downloaded; one or more equipment images were unavailable to embed.');
      }
    } catch (error) {
      setDownloadMessage(error instanceof Error ? `PDF download failed: ${error.message}` : 'PDF download failed.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="equipment-receipt-overlay fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-sm sm:p-8">
      <section
        className="equipment-receipt-sheet my-auto w-full max-w-3xl overflow-hidden rounded-2xl bg-white text-slate-900 shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="equipment-receipt-title"
      >
        <div className="receipt-actions sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3">
          <p className="text-sm font-semibold text-slate-900">Order receipt · {receiptNumber}</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white"
            >
              <Printer className="h-4 w-4" />
              Print Receipt
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              {downloading ? 'Preparing PDF…' : 'Download PDF'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt"
              className="rounded-lg border border-slate-300 p-2 text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {downloadMessage && <p className="w-full text-xs text-slate-600" role="status">{downloadMessage}</p>}
        </div>

        <div className="equipment-receipt-content px-6 py-7 sm:px-10 sm:py-9">
          <header className="flex flex-wrap items-start justify-between gap-5 border-b border-slate-200 pb-6">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-700 text-white">
                <Sprout className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <p className="font-display text-xl font-bold text-slate-900">AgriConnect AI</p>
                <p className="text-xs text-slate-500">Equipment order receipt</p>
              </div>
            </div>
            <div className="text-left sm:text-right">
              <h2 id="equipment-receipt-title" className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-800">
                Receipt
              </h2>
              <p className="mt-1 font-mono text-sm font-semibold text-slate-900">{receiptNumber}</p>
            </div>
          </header>

          <div className="grid gap-5 border-b border-slate-200 py-5 text-sm sm:grid-cols-2">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Order details</p>
              <p><span className="font-semibold">Order ID:</span> {order.id} · {order.order_number}</p>
              <p><span className="font-semibold">Date &amp; time:</span> {orderDate}</p>
              <p><span className="font-semibold">Order status:</span> <span className="capitalize">{order.order_status}</span></p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Customer &amp; delivery</p>
              <p className="font-semibold">{order.customer_name || 'Customer'}</p>
              {order.customer_email && <p className="break-all">{order.customer_email}</p>}
              {order.customer_mobile && <p>{order.customer_mobile}</p>}
              <p className="pt-1">{order.delivery_address || 'Delivery address not available'}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-x-8 gap-y-2 border-b border-slate-200 py-4 text-sm">
            <p><span className="font-semibold">Payment status:</span> {order.payment_status}</p>
            <p><span className="font-semibold">Payment method:</span> {order.payment_method}</p>
          </div>

          <div className="mt-5">
            <div className="hidden grid-cols-[minmax(0,1fr)_70px_115px_125px] gap-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-600 sm:grid">
              <span>Equipment</span><span className="text-center">Qty</span><span className="text-right">Unit price</span><span className="text-right">Amount</span>
            </div>
            <div className="divide-y divide-slate-100">
              {order.items.map((item) => (
                <article key={item.id} className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_70px_115px_125px] sm:items-center">
                  <div className="flex min-w-0 items-center gap-3">
                    {item.image_url && (
                      <img
                        src={item.image_url}
                        alt={item.name}
                        className="h-14 w-14 shrink-0 rounded-lg border border-slate-200 object-cover"
                        onError={(event) => { event.currentTarget.style.display = 'none'; }}
                      />
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">{item.name}</p>
                      {(item.brand || item.category) && (
                        <p className="text-xs text-slate-500">{[item.brand, item.category].filter(Boolean).join(' · ')}</p>
                      )}
                      {item.description && <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.description}</p>}
                    </div>
                  </div>
                  <p className="text-sm text-slate-600 sm:text-center"><span className="sm:hidden">Quantity: </span>{item.qty}</p>
                  <p className="text-sm text-slate-600 sm:text-right"><span className="sm:hidden">Unit price: </span>{formatEquipmentCurrency(item.discountedUnit)}</p>
                  <p className="text-sm font-semibold text-slate-900 sm:text-right"><span className="sm:hidden">Amount: </span>{formatEquipmentCurrency(item.discountedUnit * item.qty)}</p>
                </article>
              ))}
            </div>
          </div>

          <div className="ml-auto mt-3 max-w-sm space-y-2 border-t border-slate-200 pt-4 text-sm">
            <div className="flex justify-between gap-4 text-slate-600">
              <span>Subtotal before discounts</span><span>{formatEquipmentCurrency(order.total_mrp)}</span>
            </div>
            <div className="flex justify-between gap-4 text-slate-600">
              <span>Discounts &amp; rewards</span><span>−{formatEquipmentCurrency(order.discount_amount)}</span>
            </div>
            <p className="text-right text-xs text-slate-500">
              Includes {formatEquipmentCurrency(totals.productDiscount)} in product offers and {order.points_used} loyalty points ({formatEquipmentCurrency(totals.rewardDiscount)}).
            </p>
            <div className="flex items-end justify-between gap-4 border-t border-slate-200 pt-3">
              <span className="font-semibold text-slate-900">Total paid / payable</span>
              <span className="font-mono text-2xl font-bold text-emerald-700">{formatEquipmentCurrency(order.final_paid)}</span>
            </div>
          </div>

          <footer className="mt-8 border-t border-slate-200 pt-5 text-center">
            <p className="font-display text-base font-semibold text-emerald-800">Thank you for your order!</p>
            <p className="mt-1 text-xs text-slate-500">Generated from your AgriConnect AI equipment order details.</p>
          </footer>
        </div>
      </section>
    </div>
  );
}
