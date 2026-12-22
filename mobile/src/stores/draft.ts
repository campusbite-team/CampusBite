import { z } from 'zod';
import { orderAttempt, useOrderAttempt } from './attempt';
import { emptyCart, MAX_LINES, MAX_NOTE, MAX_QUANTITY, useCart } from './cart';
import { usePickupSelection } from './pickup';

export type DraftFiles = {
  read: (name: string) => string | null;
  write: (name: string, value: string) => void;
  remove: (name: string) => void;
};

const line = z.object({
  dishId: z.uuid(),
  name: z.string().min(1),
  unitPrice: z.number().int().min(0),
  imageUrl: z.string(),
  quantity: z.number().int().min(1).max(MAX_QUANTITY),
  note: z.string().min(1).max(MAX_NOTE).optional(),
  soldOut: z.boolean().optional(),
});
const draft = z.object({
  shop: z.object({ id: z.uuid(), name: z.string().min(1) }).nullable(),
  lines: z.array(line).max(MAX_LINES),
  pickupId: z.uuid().nullable(),
  attempt: orderAttempt.nullable().default(null),
});
type Draft = z.infer<typeof draft>;

const none: Draft = { ...emptyCart, pickupId: null, attempt: null };

function parse(raw: string | null): Draft {
  if (!raw) return none;
  try {
    const { data } = draft.safeParse(JSON.parse(raw));
    if (!data) return none;
    // Quán và món luôn đi cùng nhau; thiếu một bên thì bỏ giỏ nhưng vẫn giữ điểm nhận.
    return data.shop && data.lines.length ? data : { ...data, ...emptyCart };
  } catch {
    return none;
  }
}

/**
 * Lưu giỏ, điểm nhận và yêu cầu đặt đơn chưa rõ kết quả theo từng tài khoản sau mỗi lần sửa, để Android tắt app chạy nền thì mở lại
 * vẫn còn. Giá và tình trạng món trong bản lưu có thể đã cũ: màn giỏ tải lại thực đơn khi mở.
 */
export function createDrafts(files: DraftFiles) {
  let owner: string | null = null;
  const nameOf = (userId: string) => `cart-${userId}.json`;

  function save(userId: string, { shop, lines, pickupId, attempt }: Draft) {
    try {
      if (lines.length === 0 && !pickupId && !attempt) files.remove(nameOf(userId));
      else files.write(nameOf(userId), JSON.stringify({ shop, lines, pickupId, attempt }));
    } catch {
      // Hết bộ nhớ máy: giỏ đang mở vẫn dùng được, chỉ không còn sau khi tắt app.
    }
  }

  function saveCurrent() {
    if (!owner) return;
    const { shop, lines } = useCart.getState();
    const { attempt } = useOrderAttempt.getState();
    save(owner, { shop, lines, pickupId: usePickupSelection.getState().selectedId, attempt });
  }
  useCart.subscribe(saveCurrent);
  usePickupSelection.subscribe(saveCurrent);
  useOrderAttempt.subscribe(saveCurrent);

  return {
    /** Đăng nhập hoặc mở lại app: nạp giỏ của đúng tài khoản. Làm mới token gọi lại thì bỏ qua. */
    open(userId: string) {
      if (owner === userId) return;
      owner = null;
      let raw: string | null = null;
      try {
        raw = files.read(nameOf(userId));
      } catch {
        raw = null;
      }
      const { shop, lines, pickupId, attempt } = parse(raw);
      useCart.setState({ shop, lines });
      usePickupSelection.setState({ selectedId: pickupId });
      useOrderAttempt.setState({ attempt });
      owner = userId;
    },
    /**
     * Gọi trước khi xoá dữ liệu trong RAM. Người dùng tự đăng xuất thì bỏ giỏ, giữ điểm nhận mặc định
     * cho lần sau. Phiên hết hạn thì giữ tất cả để đăng nhập lại là đặt tiếp được.
     */
    close({ keepCart }: { keepCart: boolean }) {
      if (owner && !keepCart)
        save(owner, { ...none, pickupId: usePickupSelection.getState().selectedId });
      owner = null;
    },
  };
}
