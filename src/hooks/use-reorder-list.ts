import { useCallback, useRef } from "react";

import { reorderList } from "../../lib/projects";

/**
 * Saves a list's new order. Saves run one at a time, so quick successive drags
 * can't interleave their ranks.
 */
export function useReorderList(onError: (message: string) => void) {
  const queue = useRef<Promise<void>>(Promise.resolve());

  return useCallback(
    (items: readonly { id: string }[]) => {
      const ids = items.map((item) => item.id);
      queue.current = queue.current.then(async () => {
        const result = await reorderList(ids);
        if (result.error) {
          onError(result.error);
        }
      });
    },
    [onError],
  );
}
