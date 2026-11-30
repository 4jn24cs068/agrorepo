import type { EquipmentOrder } from '../types';

export function getEquipmentReceiptNumber(order: EquipmentOrder): string {
  return `RCPT-${order.order_number}`;
}

export function formatEquipmentCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}

export function getEquipmentOrderTotals(order: EquipmentOrder) {
  const discountedSubtotal = Math.round(
    (order.items.reduce((sum, item) => sum + item.discountedUnit * item.qty, 0) + Number.EPSILON) * 100
  ) / 100;
  return {
    discountedSubtotal,
    productDiscount: Math.max(0, Math.round((order.total_mrp - discountedSubtotal + Number.EPSILON) * 100) / 100),
    rewardDiscount: order.points_used * 2,
  };
}
