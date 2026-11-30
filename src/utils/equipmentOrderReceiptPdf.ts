import { jsPDF } from 'jspdf';
import type { EquipmentOrder, EquipmentOrderLineItem } from '../types';
import { getEquipmentOrderTotals, getEquipmentReceiptNumber } from './equipmentOrderReceipt';

async function loadReceiptImage(url: string): Promise<string | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d');
        if (!context) {
          resolve(null);
          return;
        }
        context.drawImage(image, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    };
    image.onerror = () => resolve(null);
    try {
      image.src = new URL(url, window.location.href).href;
    } catch {
      resolve(null);
    }
  });
}

function formatPdfCurrency(amount: number): string {
  return `INR ${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function drawBrandHeader(doc: jsPDF, continuation = false): void {
  doc.setFillColor(22, 163, 74);
  doc.circle(56, 48, 16, 'F');
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(1.5);
  doc.line(56, 56, 56, 44);
  doc.line(56, 50, 50, 46);
  doc.line(56, 48, 62, 43);
  doc.setFillColor(255, 255, 255);
  doc.circle(50, 46, 2, 'F');
  doc.circle(62, 43, 2, 'F');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('AgriConnect AI', 82, 47);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(continuation ? 'Equipment Order Receipt - continued' : 'Equipment Order Receipt', 82, 63);
  doc.setDrawColor(226, 232, 240);
  doc.line(40, 78, 555, 78);
}

function drawItemsHeader(doc: jsPDF, y: number): number {
  doc.setFillColor(240, 253, 244);
  doc.roundedRect(40, y, 515, 25, 4, 4, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('EQUIPMENT', 88, y + 16);
  doc.text('QTY', 350, y + 16, { align: 'center' });
  doc.text('UNIT PRICE', 450, y + 16, { align: 'right' });
  doc.text('AMOUNT', 555, y + 16, { align: 'right' });
  return y + 34;
}

export async function downloadEquipmentOrderReceiptPdf(order: EquipmentOrder): Promise<boolean> {
  const imageResults = await Promise.all(
    order.items.map((item) => (item.image_url ? loadReceiptImage(item.image_url) : Promise.resolve(null)))
  );
  const imagesUnavailable = order.items.some((item, index) => Boolean(item.image_url) && !imageResults[index]);
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const totals = getEquipmentOrderTotals(order);
  const receiptNumber = getEquipmentReceiptNumber(order);
  let y = 100;

  drawBrandHeader(doc);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`Receipt ${receiptNumber}`, 40, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Order ID: ${order.id}  |  Order number: ${order.order_number}`, 40, y + 17);
  doc.text(`Order date: ${new Date(order.created_at.replace(' ', 'T') + (order.created_at.includes('Z') ? '' : 'Z')).toLocaleString('en-IN')}`, 40, y + 33);
  y += 59;

  doc.setDrawColor(226, 232, 240);
  doc.line(40, y, 555, y);
  y += 18;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9);
  doc.text('CUSTOMER', 40, y);
  doc.text('DELIVERY ADDRESS', 310, y);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(9);
  doc.text(order.customer_name || 'Customer', 40, y + 16);
  doc.text(order.customer_email || 'Email not provided', 40, y + 30);
  doc.text(order.customer_mobile || 'Phone not provided', 40, y + 44);
  doc.text(doc.splitTextToSize(order.delivery_address || 'Not provided', 235), 310, y + 16);
  y += 70;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Order status: ${order.order_status}`, 40, y);
  doc.text(`Payment status: ${order.payment_status}`, 310, y);
  doc.text(`Payment method: ${order.payment_method}`, 40, y + 15);
  y += 28;

  y = drawItemsHeader(doc, y);
  for (let index = 0; index < order.items.length; index += 1) {
    const item: EquipmentOrderLineItem = order.items[index];
    const descriptionLines = item.description
      ? doc.splitTextToSize(item.description, 235).slice(0, 2)
      : [];
    const rowHeight = Math.max(54, 35 + descriptionLines.length * 10);
    if (y + rowHeight > 790) {
      doc.addPage();
      drawBrandHeader(doc, true);
      y = drawItemsHeader(doc, 96);
    }

    doc.setDrawColor(226, 232, 240);
    doc.line(40, y + rowHeight, 555, y + rowHeight);
    if (imageResults[index]) {
      doc.addImage(imageResults[index]!, 'PNG', 42, y + 4, 38, 38);
    } else {
      doc.setFillColor(240, 253, 244);
      doc.roundedRect(42, y + 4, 38, 38, 4, 4, 'F');
    }

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(9);
    doc.text(doc.splitTextToSize(item.name, 240).slice(0, 1), 88, y + 15);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(7.5);
    if (descriptionLines.length) doc.text(descriptionLines, 88, y + 28);
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(String(item.qty), 350, y + 18, { align: 'center' });
    doc.text(formatPdfCurrency(item.discountedUnit), 450, y + 18, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.text(formatPdfCurrency(item.discountedUnit * item.qty), 555, y + 18, { align: 'right' });
    y += rowHeight;
  }

  if (y + 130 > 790) {
    doc.addPage();
    drawBrandHeader(doc, true);
    y = 100;
  }
  y += 18;
  doc.setDrawColor(226, 232, 240);
  doc.line(310, y, 555, y);
  y += 19;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('Subtotal before discounts', 310, y);
  doc.text(formatPdfCurrency(order.total_mrp), 555, y, { align: 'right' });
  y += 17;
  doc.text('Discounts and rewards', 310, y);
  doc.text(`-${formatPdfCurrency(order.discount_amount)}`, 555, y, { align: 'right' });
  y += 21;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(21, 128, 61);
  doc.text('Total paid / payable', 310, y);
  doc.text(formatPdfCurrency(order.final_paid), 555, y, { align: 'right' });
  y += 17;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`After product offers: ${formatPdfCurrency(totals.discountedSubtotal)} | Loyalty points redeemed: ${order.points_used}`, 310, y);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(21, 128, 61);
  doc.setFontSize(11);
  doc.text('Thank you for your order!', 297.5, 800, { align: 'center' });

  doc.save(`${receiptNumber}.pdf`);
  return imagesUnavailable;
}
