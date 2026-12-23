import { colors } from '../theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { useDialog } from './dialog';
import { DialogSheet } from './DialogSheet';

/** Hiện hộp thoại do confirmAction và notify mở. Đặt một lần ở app/_layout.tsx. */
export function DialogHost() {
  const request = useDialog((state) => state.request);
  if (!request) return null;
  return (
    <DialogSheet
      title={request.title}
      closeLabel={request.close}
      onClose={() => request.done(false)}
    >
      <AppText color={colors.muted}>{request.message}</AppText>
      {request.confirm && (
        <Button label={request.confirm} variant="danger" onPress={() => request.done(true)} />
      )}
    </DialogSheet>
  );
}
