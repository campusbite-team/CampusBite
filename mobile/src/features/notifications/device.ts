import { bindDevice, type Actor } from './api';

export type Permission = 'ask' | 'granted' | 'blocked' | 'denied';
export type DeviceState = Permission | 'busy' | 'ready' | 'error' | 'unsupported' | 'unconfigured';
export type Device = {
  permission: (ask: boolean) => Promise<Permission>;
  id: () => Promise<string>;
  token: () => Promise<string | null>;
  clear: () => Promise<void>;
  listen: (
    receive: (data: unknown) => void,
    open: (data: unknown) => void,
    rotate: () => void,
  ) => () => void;
};

// Serialize device writes. A late PUT for the old account must never replace a new one.
export function deviceSync(device: Device, bind = bindDevice) {
  let queue = Promise.resolve();
  let current: Actor | null = null;
  let revision = 0;
  function update(actor: Actor | null, report: (s: DeviceState) => void, ask = false) {
    const old = current;
    const version = ++revision;
    current = actor;
    const changed = old && (old.id !== actor?.id || old.role !== actor.role);
    if (actor) report('busy');
    queue = queue
      .then(async () => {
        // Signing out ends the session on the server, which removes its devices (#30).
        if (changed) await device.clear().catch(() => {});
        if (!actor || version !== revision) return;
        const permission = await device.permission(ask);
        if (version !== revision) return;
        const id = await device.id();
        if (permission !== 'granted') {
          if (permission !== 'ask') await bind(id).catch(() => {});
          if (version === revision) report(permission);
          return;
        }
        const token = await device.token();
        if (version !== revision) return;
        if (!token) {
          report('unconfigured');
          return;
        }
        await bind(id, token);
        if (version === revision) report('ready');
      })
      .catch(() => {
        if (version === revision) report('error');
      });
    return queue;
  }
  return update;
}
