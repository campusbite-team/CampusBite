import { create } from 'zustand';
import { queryClient } from '../../shared/api/client';

export type StudentSession = { user: { id: string; role: 'STUDENT' }; accessToken: string };
export type ShopSession = { user: { id: string; role: 'SHOP' }; accessToken: string };
export type Session = StudentSession | ShopSession;

// Keep the student selector for #22 and #28. The display role alone never grants access.
export const useOrderSession = create<{ actor: Session | null; session: StudentSession | null }>(
  () => ({ actor: null, session: null }),
);

function isStudent(actor: Session | null): actor is StudentSession {
  return actor?.user.role === 'STUDENT';
}
// #23 calls this on login, session restoration, token rotation and logout.
export function setOrderSession(actor: Session | null) {
  const old = useOrderSession.getState().actor;
  if (old && (old.user.id !== actor?.user.id || old.user.role !== actor.user.role)) {
    queryClient.removeQueries({ queryKey: ['orders', old.user.id] });
    queryClient.removeQueries({ queryKey: ['notifications'] });
    queryClient.removeQueries({ queryKey: ['shop-order'] });
  }
  useOrderSession.setState({ actor, session: isStudent(actor) ? actor : null });
}
