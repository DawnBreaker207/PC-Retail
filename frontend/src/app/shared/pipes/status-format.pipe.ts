import { Pipe, PipeTransform } from '@angular/core';

const STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: 'Chờ thanh toán',
  PAID: 'Đã thanh toán',
  PROCESSING: 'Đang xử lý',
  SHIPPED: 'Đang giao',
  DELIVERED: 'Đã giao',
  CANCELLED: 'Đã hủy',
  EXPIRED: 'Hết hạn',
  RETURN_REQUESTED: 'Yêu cầu trả hàng',
  RETURNED: 'Đã trả hàng',
  REFUND_PENDING: 'Chờ hoàn tiền',
  REFUNDING: 'Đang hoàn tiền',
  REFUNDED: 'Đã hoàn tiền',
  REQUESTED: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Đã từ chối',
  RESOLVED: 'Đã giải quyết',
  PENDING: 'Chờ xử lý',
  OUT_FOR_DELIVERY: 'Đang giao tận nơi',
  DELIVERY_FAILED: 'Giao thất bại',
  READY_TO_SHIP: 'Sẵn sàng giao',
  ACTIVE: 'Hoạt động',
  INACTIVE: 'Ngừng hoạt động',
  OPEN: 'Mở',
  COMPLETED: 'Hoàn thành',
  DRAFT: 'Nháp',
  PENDING_REVIEW: 'Đang xem xét',
  IN_REPAIR: 'Đang sửa chữa',
  DONE: 'Hoàn tất',
};

const STATUS_COLOR: Record<string, string> = {
  PENDING_PAYMENT: 'gold',
  PAID: 'blue',
  PROCESSING: 'processing',
  SHIPPED: 'purple',
  DELIVERED: 'success',
  CANCELLED: 'error',
  EXPIRED: 'warning',
  RETURN_REQUESTED: 'warning',
  RETURNED: 'magenta',
  REFUND_PENDING: 'warning',
  REFUNDING: 'processing',
  REFUNDED: 'success',
  REQUESTED: 'gold',
  APPROVED: 'success',
  REJECTED: 'error',
  RESOLVED: 'success',
  PENDING: 'gold',
  OUT_FOR_DELIVERY: 'purple',
  DELIVERY_FAILED: 'error',
  READY_TO_SHIP: 'blue',
  ACTIVE: 'success',
  INACTIVE: '',
  OPEN: 'blue',
  COMPLETED: 'success',
  DRAFT: '',
  PENDING_REVIEW: 'gold',
  IN_REPAIR: 'processing',
  DONE: 'success',
};

const FALLBACK_COLOR = '';
const FALLBACK_LABEL = '—';

@Pipe({
  name: 'statusFormat',
  standalone: true,
})
export class StatusFormatPipe implements PipeTransform {
  transform(value: string | null | undefined, type: 'color' | 'label' = 'color'): string {
    const key = value ?? '';
    if (type === 'label') {
      return STATUS_LABEL[key] || key || FALLBACK_LABEL;
    }
    return STATUS_COLOR[key] || FALLBACK_COLOR;
  }
}
