import { useLayoutEffect, useState, type ReactElement } from "react";
import { StyleSheet, View, type LayoutChangeEvent } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  measure,
  scrollTo,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import type { DragProps, DragScroll } from "@/components/draggable-list";
import { edgeSpeed, moveItem } from "@/components/draggable-list/drop-index";
import {
  cellOffset,
  clamp,
  gridDropIndex,
  gridHeight,
  type CellSize,
} from "./grid-cells";

const LONG_PRESS_MS = 300;
const SETTLE_MS = 150;

type Point = { x: number; y: number };

type DraggableGridProps<T extends { id: string }> = {
  items: T[];
  columns: number;
  gap: number;
  /** `dragProps` is missing when the grid can't be reordered. */
  renderItem: (item: T, dragProps?: DragProps) => ReactElement;
  /**
   * Called with the new order. The caller must re-render with it straight
   * away. Without it, tiles can't be dragged.
   */
  onReorder?: (items: T[]) => void;
  /** Without it, a tile can only be dragged as far as the screen shows. */
  scroll?: DragScroll;
};

type DragState = {
  /** The order tiles are shown in; see DraggableList for why it's shared. */
  order: SharedValue<string[]>;
  /** The dragged tile's id, or null between drags. */
  activeId: SharedValue<string | null>;
  /** How far the dragged tile has moved, including any scrolling. */
  translation: SharedValue<Point>;
  /** Where the dragged tile would land. */
  target: SharedValue<number>;
};

type Pointer = {
  index: number;
  /** The finger's travel since the drag began. */
  travel: Point;
  /** The finger's distance from the top of the window. */
  fingerY: number;
};

/**
 * Equal-width tiles in rows, picked up with a long press and dragged into
 * order. Every tile takes the height of the tallest. Doesn't scroll itself.
 * Screen readers get "Move earlier" and "Move later" actions instead.
 */
export function DraggableGrid<T extends { id: string }>({
  items,
  columns,
  gap,
  renderItem,
  onReorder,
  scroll,
}: DraggableGridProps<T>) {
  const ids = items.map((item) => item.id);
  const orderKey = ids.join();

  const order = useSharedValue<string[]>(ids);
  const activeId = useSharedValue<string | null>(null);
  const translation = useSharedValue<Point>({ x: 0, y: 0 });
  const target = useSharedValue(0);
  const pointer = useSharedValue<Pointer>({
    index: 0,
    travel: { x: 0, y: 0 },
    fingerY: 0,
  });
  /**
   * Whether a finger is holding a tile. Auto-scroll stops as soon as it lifts:
   * moving the tile while it settles would cancel the drop and leave the grid
   * stuck mid-drag.
   */
  const holding = useSharedValue(false);
  /** How far the drag has scrolled the ScrollView, and where it started. */
  const scrolled = useSharedValue({ start: 0, by: 0 });

  const [width, setWidth] = useState(0);
  const [heights, setHeights] = useState<Readonly<Record<string, number>>>({});

  const cellWidth = Math.max(0, (width - gap * (columns - 1)) / columns);
  const measured = ids.every((id) => heights[id] !== undefined);
  const cell: CellSize = {
    width: cellWidth,
    height: Math.max(0, ...ids.map((id) => heights[id] ?? 0)),
  };
  /** Tiles flow normally until the grid and every tile has been measured. */
  const placed = width > 0 && measured;

  // A no-op after a drop, which already set this order on the UI thread
  useLayoutEffect(() => {
    order.set(orderKey === "" ? [] : orderKey.split(","));
  }, [orderKey, order]);

  /** Moves the dragged tile under the finger, kept inside the grid. */
  const follow = () => {
    "worklet";
    const { index, travel } = pointer.get();
    const count = order.get().length;
    const home = cellOffset(index, columns, cell, gap);
    const last = cellOffset(count - 1, columns, cell, gap);
    const right = cellOffset(columns - 1, columns, cell, gap).x;
    const moved = {
      x: clamp(travel.x, -home.x, right - home.x),
      y: clamp(travel.y + scrolled.get().by, -home.y, last.y - home.y),
    };
    translation.set(moved);
    target.set(gridDropIndex(index, moved, count, columns, cell, gap));
  };

  const autoScroll = useFrameCallback((frame) => {
    "worklet";
    if (!scroll || !holding.get()) {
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
    if (speed === 0) {
      return;
    }

    const { start, by } = scrolled.get();
    const frames = (frame.timeSincePreviousFrame ?? 16) / 16;
    const maxOffset = Math.max(0, scroll.contentHeight.get() - view.height);
    const next = Math.min(Math.max(start + by + speed * frames, 0), maxOffset);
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
    onReorder?.(nextIds.flatMap((id) => byId.get(id) ?? []));
  };

  const moveFor = (from: number, to: number) => {
    const nextIds = moveItem(ids, from, to);
    order.set(nextIds);
    reorderTo(nextIds);
  };

  const recordHeight = (id: string, height: number) => {
    setHeights((current) =>
      current[id] === height ? current : { ...current, [id]: height },
    );
  };

  const drag: DragState = { order, activeId, translation, target };

  return (
    <View
      style={
        placed
          ? { height: gridHeight(ids.length, columns, cell.height, gap) }
          : [styles.flow, { gap }]
      }
      onLayout={(event: LayoutChangeEvent) => {
        setWidth(event.nativeEvent.layout.width);
      }}
    >
      {width > 0
        ? items.map((item, index) => {
            const dragProps: DragProps | undefined = onReorder && {
              // Having onLongPress stops a drag from also counting as a press
              onLongPress: () => {},
              delayLongPress: LONG_PRESS_MS,
              accessibilityActions: [
                ...(index > 0
                  ? [{ name: "moveEarlier", label: "Move earlier" }]
                  : []),
                ...(index < items.length - 1
                  ? [{ name: "moveLater", label: "Move later" }]
                  : []),
              ],
              onAccessibilityAction: ({ nativeEvent }) => {
                if (nativeEvent.actionName === "moveEarlier" && index > 0) {
                  moveFor(index, index - 1);
                }
                if (
                  nativeEvent.actionName === "moveLater" &&
                  index < items.length - 1
                ) {
                  moveFor(index, index + 1);
                }
              },
            };

            return (
              <DraggableTile
                key={item.id}
                id={item.id}
                columns={columns}
                gap={gap}
                cell={cell}
                placed={placed}
                draggable={Boolean(onReorder) && placed && items.length > 1}
                drag={drag}
                onLayout={recordHeight}
                onStart={(from, fingerY) => {
                  "worklet";
                  pointer.set({ index: from, travel: { x: 0, y: 0 }, fingerY });
                  scrolled.set({ start: scroll?.offset.get() ?? 0, by: 0 });
                  translation.set({ x: 0, y: 0 });
                  target.set(from);
                  activeId.set(item.id);
                  holding.set(true);
                  scheduleOnRN(setAutoScroll, true);
                }}
                onMove={(travel, fingerY) => {
                  "worklet";
                  pointer.set({ ...pointer.get(), travel, fingerY });
                  follow();
                }}
                onEnd={() => {
                  "worklet";
                  holding.set(false);
                  scheduleOnRN(setAutoScroll, false);
                }}
                onDrop={reorderTo}
              >
                {renderItem(item, dragProps)}
              </DraggableTile>
            );
          })
        : null}
    </View>
  );
}

type DraggableTileProps = {
  id: string;
  columns: number;
  gap: number;
  cell: CellSize;
  /** Positioned from the shared order, once every tile has been measured. */
  placed: boolean;
  draggable: boolean;
  drag: DragState;
  onLayout: (id: string, height: number) => void;
  onStart: (from: number, fingerY: number) => void;
  onMove: (travel: Point, fingerY: number) => void;
  onEnd: () => void;
  onDrop: (ids: string[]) => void;
  children: ReactElement;
};

function DraggableTile({
  id,
  columns,
  gap,
  cell,
  placed,
  draggable,
  drag,
  onLayout,
  onStart,
  onMove,
  onEnd,
  onDrop,
  children,
}: DraggableTileProps) {
  const { order, activeId, translation, target } = drag;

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
      onMove({ x: event.translationX, y: event.translationY }, event.absoluteY);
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
      const start = cellOffset(from, columns, cell, gap);
      const end = cellOffset(to, columns, cell, gap);
      translation.set(
        withTiming(
          { x: end.x - start.x, y: end.y - start.y },
          { duration: SETTLE_MS },
          (finished) => {
            if (!finished) {
              return;
            }
            // Every tile moves to its new place in this one frame
            if (to !== from) {
              order.set(moveItem(ids, from, to));
            }
            activeId.set(null);
            translation.set({ x: 0, y: 0 });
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
    const index = ids.indexOf(id);
    const home = cellOffset(index, columns, cell, gap);
    const active = activeId.get();

    if (active === id) {
      const moved = translation.get();
      return {
        zIndex: 1,
        transform: [
          { translateX: home.x },
          { translateY: home.y },
          { translateX: moved.x },
          { translateY: moved.y },
          { scale: 1.03 },
        ],
      };
    }

    const from = active === null ? -1 : ids.indexOf(active);
    if (from === -1) {
      // Not animated: after a drop, the new place is where the tile already is
      return {
        zIndex: 0,
        transform: [
          { translateX: home.x },
          { translateY: home.y },
          { translateX: 0 },
          { translateY: 0 },
          { scale: 1 },
        ],
      };
    }

    // Where this tile sits if the dragged one lands on the target
    const shown = cellOffset(
      moveItem(ids, from, target.get()).indexOf(id),
      columns,
      cell,
      gap,
    );
    return {
      zIndex: 0,
      transform: [
        { translateX: home.x },
        { translateY: home.y },
        { translateX: withTiming(shown.x - home.x, { duration: SETTLE_MS }) },
        { translateY: withTiming(shown.y - home.y, { duration: SETTLE_MS }) },
        { scale: 1 },
      ],
    };
  });

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        style={[
          { width: cell.width },
          placed && [styles.placed, { height: cell.height }],
          style,
        ]}
      >
        {/* Measures the tile's own height, not the cell it's stretched to */}
        <View
          onLayout={(event: LayoutChangeEvent) => {
            onLayout(id, event.nativeEvent.layout.height);
          }}
        >
          {children}
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  flow: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  placed: {
    position: "absolute",
    top: 0,
    left: 0,
  },
});
