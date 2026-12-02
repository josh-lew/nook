import { useLayoutEffect, useState, type ReactElement } from "react";
import {
  StyleSheet,
  type LayoutChangeEvent,
  type PressableProps,
} from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  measure,
  scrollTo,
  useAnimatedRef,
  useAnimatedStyle,
  useFrameCallback,
  useScrollOffset,
  useSharedValue,
  withTiming,
  type AnimatedRef,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import {
  dropIndex,
  edgeSpeed,
  itemTop,
  listHeight,
  moveItem,
  settleOffset,
} from "./drop-index";

const LONG_PRESS_MS = 300;
const SETTLE_MS = 150;

/** Spread onto each card's Pressable. */
export type DragProps = Pick<
  PressableProps,
  | "onLongPress"
  | "delayLongPress"
  | "accessibilityActions"
  | "onAccessibilityAction"
>;

/** The ScrollView a DraggableList or DraggableGrid sits in, so a drag can scroll it. */
export type DragScroll = {
  ref: AnimatedRef<Animated.ScrollView>;
  offset: SharedValue<number>;
  contentHeight: SharedValue<number>;
  /** Space at the bottom of the ScrollView covered by something, such as the tab bar. */
  bottomInset: number;
};

/**
 * Lets a drag scroll the screen when a card nears its top or bottom edge.
 * Spread `scrollViewProps` onto an Animated.ScrollView and pass `scroll` to
 * each DraggableList or DraggableGrid inside it.
 */
export function useDragScroll(bottomInset = 0) {
  const ref = useAnimatedRef<Animated.ScrollView>();
  const offset = useScrollOffset(ref);
  const contentHeight = useSharedValue(0);

  return {
    scroll: { ref, offset, contentHeight, bottomInset } satisfies DragScroll,
    scrollViewProps: {
      ref,
      scrollEventThrottle: 16,
      onContentSizeChange: (_width: number, height: number) => {
        contentHeight.set(height);
      },
    },
  };
}

type DraggableListProps<T extends { id: string }> = {
  items: T[];
  gap: number;
  renderItem: (item: T, dragProps: DragProps) => ReactElement;
  /** Called with the new order. The caller must re-render with it straight away. */
  onReorder: (items: T[]) => void;
  /** Without it, an item can only be dragged as far as the screen shows. */
  scroll?: DragScroll;
};

type DragState = {
  /**
   * The order items are shown in. Positions come from this rather than from
   * React's order, so a drop moves every item on the UI thread in one frame
   * and the re-render that follows changes nothing on screen.
   */
  order: SharedValue<string[]>;
  heights: SharedValue<Record<string, number>>;
  /** The dragged item's id, or null between drags. */
  activeId: SharedValue<string | null>;
  /** How far the dragged item has moved, including any scrolling. */
  translation: SharedValue<number>;
  /** Where the dragged item would land. */
  target: SharedValue<number>;
};

type Pointer = {
  index: number;
  /** The finger's travel since the drag began. */
  travel: number;
  /** The finger's distance from the top of the window. */
  fingerY: number;
};

/**
 * A column whose items are picked up with a long press and dragged into order.
 * Doesn't scroll itself, so several can share one ScrollView. Screen readers
 * get "Move up" and "Move down" actions instead.
 */
export function DraggableList<T extends { id: string }>({
  items,
  gap,
  renderItem,
  onReorder,
  scroll,
}: DraggableListProps<T>) {
  const ids = items.map((item) => item.id);
  const orderKey = ids.join();

  const order = useSharedValue<string[]>(ids);
  const heights = useSharedValue<Record<string, number>>({});
  const activeId = useSharedValue<string | null>(null);
  const translation = useSharedValue(0);
  const target = useSharedValue(0);
  const pointer = useSharedValue<Pointer>({ index: 0, travel: 0, fingerY: 0 });
  /** How far the drag has scrolled the ScrollView, and where it started. */
  const scrolled = useSharedValue({ start: 0, by: 0 });
  /** Items are laid out normally until every one has been measured. */
  const [measuredIds, setMeasuredIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const placed = ids.every((id) => measuredIds.has(id));

  // A no-op after a drop, which already set this order on the UI thread
  useLayoutEffect(() => {
    order.set(orderKey === "" ? [] : orderKey.split(","));
  }, [orderKey, order]);

  /** Moves the dragged item under the finger, kept inside its own list. */
  const follow = () => {
    "worklet";
    const { index, travel } = pointer.get();
    const sizes = order.get().map((itemId) => heights.get()[itemId] ?? 0);
    const highest = settleOffset(sizes, gap, index, 0);
    const lowest = settleOffset(sizes, gap, index, sizes.length - 1);
    const y = Math.min(
      Math.max(travel + scrolled.get().by, highest),
      lowest,
    );
    translation.set(y);
    target.set(dropIndex(sizes, gap, index, y));
  };

  const autoScroll = useFrameCallback((frame) => {
    "worklet";
    if (!scroll || activeId.get() === null) {
      return;
    }
    const view = measure(scroll.ref);
    if (!view) {
      return;
    }

    const speed = edgeSpeed(
      pointer.get().fingerY,
      view.pageY,
      view.pageY + view.height - scroll.bottomInset,
    );
    // Keeps scrolling once the item reaches the end of its list, so the end
    // comes fully into view; the ScrollView's own limits stop it
    if (speed === 0) {
      return;
    }

    const { start, by } = scrolled.get();
    const frames = (frame.timeSincePreviousFrame ?? 16) / 16;
    const maxOffset = Math.max(0, scroll.contentHeight.get() - view.height);
    const next = Math.min(
      Math.max(start + by + speed * frames, 0),
      maxOffset,
    );
    if (next === start + by) {
      return;
    }

    scrollTo(scroll.ref, 0, next, false);
    scrolled.set({ start, by: next - start });
    follow();
  }, false);

  const setAutoScroll = (running: boolean) => {
    if (scroll) {
      autoScroll.setActive(running);
    }
  };

  const reorderTo = (nextIds: string[]) => {
    const byId = new Map(items.map((item) => [item.id, item]));
    onReorder(nextIds.flatMap((id) => byId.get(id) ?? []));
  };

  const moveFor = (from: number, to: number) => {
    const nextIds = moveItem(ids, from, to);
    order.set(nextIds);
    reorderTo(nextIds);
  };

  const recordHeight = (id: string, height: number) => {
    // Not set(updater): on native that reads on the JS thread before
    // earlier writes land, so items laid out together lose their heights
    heights.modify((current) => {
      "worklet";
      current[id] = height;
      return current;
    });
    if (!measuredIds.has(id)) {
      setMeasuredIds((current) => new Set(current).add(id));
    }
  };

  const listStyle = useAnimatedStyle(() => {
    const sizes = order.get().map((itemId) => heights.get()[itemId] ?? 0);
    return { height: listHeight(sizes, gap) };
  });

  const drag: DragState = { order, heights, activeId, translation, target };

  return (
    <Animated.View style={placed ? listStyle : { gap }}>
      {items.map((item, index) => {
        const dragProps: DragProps = {
          // Having onLongPress stops a drag from also counting as a press
          onLongPress: () => {},
          delayLongPress: LONG_PRESS_MS,
          accessibilityActions: [
            ...(index > 0 ? [{ name: "moveUp", label: "Move up" }] : []),
            ...(index < items.length - 1
              ? [{ name: "moveDown", label: "Move down" }]
              : []),
          ],
          onAccessibilityAction: ({ nativeEvent }) => {
            if (nativeEvent.actionName === "moveUp" && index > 0) {
              moveFor(index, index - 1);
            }
            if (
              nativeEvent.actionName === "moveDown" &&
              index < items.length - 1
            ) {
              moveFor(index, index + 1);
            }
          },
        };

        return (
          <DraggableItem
            key={item.id}
            id={item.id}
            gap={gap}
            placed={placed}
            draggable={placed && items.length > 1}
            drag={drag}
            onLayout={recordHeight}
            onStart={(from, fingerY) => {
              "worklet";
              pointer.set({ index: from, travel: 0, fingerY });
              scrolled.set({ start: scroll?.offset.get() ?? 0, by: 0 });
              translation.set(0);
              target.set(from);
              activeId.set(item.id);
              scheduleOnRN(setAutoScroll, true);
            }}
            onMove={(travel, fingerY) => {
              "worklet";
              pointer.set({ ...pointer.get(), travel, fingerY });
              follow();
            }}
            onEnd={() => {
              "worklet";
              scheduleOnRN(setAutoScroll, false);
            }}
            onDrop={reorderTo}
          >
            {renderItem(item, dragProps)}
          </DraggableItem>
        );
      })}
    </Animated.View>
  );
}

type DraggableItemProps = {
  id: string;
  gap: number;
  /** Positioned from the shared order, once every item has been measured. */
  placed: boolean;
  draggable: boolean;
  drag: DragState;
  onLayout: (id: string, height: number) => void;
  onStart: (from: number, fingerY: number) => void;
  onMove: (travel: number, fingerY: number) => void;
  onEnd: () => void;
  onDrop: (ids: string[]) => void;
  children: ReactElement;
};

function DraggableItem({
  id,
  gap,
  placed,
  draggable,
  drag,
  onLayout,
  onStart,
  onMove,
  onEnd,
  onDrop,
  children,
}: DraggableItemProps) {
  const { order, heights, activeId, translation, target } = drag;

  const pan = usePanGesture({
    activateAfterLongPress: LONG_PRESS_MS,
    enabled: draggable,
    onActivate: (event) => {
      "worklet";
      // One drag at a time, including while a drop settles
      if (activeId.get() !== null) {
        return;
      }
      onStart(order.get().indexOf(id), event.absoluteY);
    },
    onUpdate: (event) => {
      "worklet";
      if (activeId.get() !== id) {
        return;
      }
      onMove(event.translationY, event.absoluteY);
    },
    onDeactivate: (event) => {
      "worklet";
      if (activeId.get() !== id) {
        return;
      }
      onEnd();
      const ids = order.get();
      const from = ids.indexOf(id);
      const to = event.canceled ? from : target.get();
      target.set(to);
      const sizes = ids.map((itemId) => heights.get()[itemId] ?? 0);
      translation.set(
        withTiming(
          settleOffset(sizes, gap, from, to),
          { duration: SETTLE_MS },
          (finished) => {
            if (!finished) {
              return;
            }
            // Every item moves to its new place in this one frame
            if (to !== from) {
              order.set(moveItem(ids, from, to));
            }
            activeId.set(null);
            translation.set(0);
            if (to !== from) {
              scheduleOnRN(onDrop, order.get());
            }
          },
        ),
      );
    },
  });

  const style = useAnimatedStyle(() => {
    if (!placed) {
      return {};
    }

    const ids = order.get();
    const sizes = ids.map((itemId) => heights.get()[itemId] ?? 0);
    const index = ids.indexOf(id);
    const top = itemTop(sizes, gap, index);
    const active = activeId.get();

    if (active === id) {
      return {
        zIndex: 1,
        transform: [
          { translateY: top },
          { translateY: translation.get() },
          { scale: 1.02 },
        ],
      };
    }

    const from = active === null ? -1 : ids.indexOf(active);
    if (from === -1) {
      // Not animated: after a drop, the new place is where the item already is
      return {
        zIndex: 0,
        transform: [{ translateY: top }, { translateY: 0 }, { scale: 1 }],
      };
    }

    const room = sizes[from] + gap;
    const to = target.get();
    let shift = 0;
    if (index > from && index <= to) {
      shift = -room;
    } else if (index < from && index >= to) {
      shift = room;
    }

    return {
      zIndex: 0,
      transform: [
        { translateY: top },
        { translateY: withTiming(shift, { duration: SETTLE_MS }) },
        { scale: 1 },
      ],
    };
  });

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        style={[placed ? styles.placed : styles.flow, style]}
        onLayout={(event: LayoutChangeEvent) => {
          onLayout(id, event.nativeEvent.layout.height);
        }}
      >
        {children}
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  flow: {
    width: "100%",
  },
  placed: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  },
});
