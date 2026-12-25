/** Native call bridge recovered from build 36. Serializes start/stop across navigation.
 * A session cannot stop or change the output of a newer session.
 * "started" means Android accepted the service request, not that audio was tested.
 */
export type CallServiceBridge = {
  start(title: string): Promise<void>;
  stop(): Promise<void>;
  setSpeakerphone(enabled: boolean): Promise<boolean>;
};

export function createCallForegroundCoordinator(bridge: CallServiceBridge | undefined) {
  let active: string | undefined;
  let queue: Promise<unknown> = Promise.resolve();
  function serial<T>(work: () => Promise<T>): Promise<T> {
    const result = queue.then(work);
    queue = result.catch(() => undefined);
    return result;
  }
  return {
    available: !!bridge && typeof bridge.start === 'function' &&
      typeof bridge.stop === 'function' && typeof bridge.setSpeakerphone === 'function',
    start(session: string, title: string) {
      return serial(async () => {
        if (!bridge || !session) return false;
        if (active === session) return true;
        // Android maintains one foreground call service; do not let stale sessions
        // replace an already active one.
        if (active !== undefined) return false;
        await bridge.start(title);
        active = session;
        return true;
      });
    },
    stop(session: string) {
      return serial(async () => {
        if (!bridge || active !== session) return false;
        await bridge.stop();
        active = undefined;
        return true;
      });
    },
    setSpeakerphone(session: string, enabled: boolean) {
      return serial(async () => {
        if (!bridge || active !== session) throw new Error('Serviço de chamada indisponível.');
        const actual = await bridge.setSpeakerphone(enabled);
        if (actual !== enabled) throw new Error('A saída de áudio não foi alterada.');
        return actual;
      });
    },
  };
}
