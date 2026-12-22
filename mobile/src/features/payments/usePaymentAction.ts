import { useRef, useState } from 'react';
import { auth } from '../auth/session';
import { classifyError } from '../../shared/api/errors';
import { useIsOnline } from '../../shared/api/network';

export function usePaymentAction(refresh: () => Promise<boolean>) {
  const online = useIsOnline();
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [message, setMessage] = useState<string>();

  async function reload() {
    if (inFlight.current || !online) return;
    inFlight.current = true;
    setBusy(true);
    try {
      if (await refresh()) {
        setNeedsRefresh(false);
        setMessage(undefined);
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function send(write: (isCurrent: () => boolean) => Promise<void>) {
    if (!online || needsRefresh || inFlight.current) return;
    const epoch = auth.epoch();
    const isCurrent = () => auth.epoch() === epoch;
    inFlight.current = true;
    setBusy(true);
    setMessage(undefined);
    try {
      await write(isCurrent);
    } catch (error) {
      if (!isCurrent()) return;
      const { status } = classifyError(error);
      setMessage(
        status === 409 || status === 412
          ? 'Đơn đã thay đổi. Hãy đối chiếu lại thông tin mới nhất.'
          : 'Chưa xác nhận được kết quả. Hãy tải lại đơn trước khi thử lại.',
      );
      setNeedsRefresh(!(await refresh()));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return { online, busy, message, needsRefresh, send, reload };
}
