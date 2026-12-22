import type { Order } from '../orders/model';
import { parsePush, resolveNotice, type Actor, type Push } from './api';

export type Alert = { push: Push; order: Order | null };

// One listener and one startup response may refer to the same tap.
export function delivery(
  current: () => Actor | null,
  show: (a: Alert | null) => void,
  navigate: (actor: Actor, id: string) => void,
  resolve = resolveNotice,
) {
  let pending: unknown;
  let generation = 0;
  let opening = 0;
  const seen = new Set<string>();
  function remember(key: string) {
    seen.add(key);
    if (seen.size > 200) seen.delete(seen.values().next().value!);
  }
  async function handle(data: unknown, mode: 'receive' | 'tap' | 'manual') {
    const actor = current();
    if (!actor) {
      if (mode === 'tap') pending = data;
      return;
    }
    const push = parsePush(data, actor);
    if (!push) return;
    const key = mode + push.eventId;
    if (mode !== 'manual' && seen.has(key)) return;
    const open = mode !== 'receive';
    if (!open && seen.has('tap' + push.eventId)) return;
    if (open && seen.has('busy' + push.eventId)) return;
    remember(key);
    if (open) {
      remember('busy' + push.eventId);
      remember('receive' + push.eventId);
      show(null);
    }
    const ticket = open ? ++opening : opening;
    const epoch = generation;
    const signedIn = () => actor.epoch === current()?.epoch;
    const valid = () => signedIn() && epoch === generation && ticket === opening;
    try {
      const order = await resolve(actor, push, open, signedIn);
      if (!valid() || (!open && seen.has('tap' + push.eventId))) return;
      if (open) navigate(actor, order.id);
      else show({ push, order });
    } catch {
      if (open && valid()) show({ push, order: null });
    } finally {
      if (open && generation === epoch) seen.delete('busy' + push.eventId);
    }
  }
  return {
    handle,
    ready() {
      const data = pending;
      if (!current() || !data) return;
      pending = undefined;
      return handle(data, 'tap');
    },
    reset() {
      generation++;
      pending = undefined;
      seen.clear();
      show(null);
    },
  };
}
