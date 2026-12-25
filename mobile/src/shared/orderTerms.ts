// Nhãn dùng chung cho sinh viên và quán, theo bảng thuật ngữ trong design/design-system.md.

export const statusLabels = {
  PENDING: 'Chờ quán nhận',
  PREPARING: 'Đang chuẩn bị',
  DELIVERING: 'Đang giao',
  ARRIVED: 'Đã tới điểm nhận',
  COMPLETED: 'Hoàn tất',
  REJECTED: 'Quán từ chối',
  CANCELLED: 'Đã hủy',
};

export const paymentStatusLabels = {
  UNPAID: 'Chưa thanh toán',
  REPORTED: 'Đang kiểm tra thanh toán',
  PAID: 'Đã thanh toán',
};

export const paymentMethodLabels = { COD: 'Tiền mặt', QR: 'Chuyển khoản QR' };
