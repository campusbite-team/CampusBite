import { create } from 'zustand';
import { queryClient } from '../../shared/api/client';

export type StudentSession = { user: { id: string; role: 'STUDENT' }; accessToken: string };
export const useOrderSession = create<{ session: StudentSession | null }>(() => ({
  session: null,
}));

// #23 calls this on login, session restoration, token rotation and logout.
export function setOrderSession(session: StudentSession | null) {
  const old = useOrderSession.getState().session;
  if (old && old.user.id !== session?.user.id) {
    queryClient.removeQueries({ queryKey: ['orders', old.user.id] });
  }
  useOrderSession.setState({ session });
}
