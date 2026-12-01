import { useRef, type ReactNode } from 'react';
import { ScrollView, type ScrollViewInstance } from 'react-native';

/**
 * Vertical list of fixed-height rows that opens scrolled to `index`
 * (FlatList's initialScrollIndex leaves blank space on the web).
 */
export function ScrollToRow({ index, rowHeight, children }: { index: number; rowHeight: number; children: ReactNode }) {
  const ref = useRef<ScrollViewInstance>(null);
  const done = useRef(false);
  return (
    <ScrollView
      ref={ref}
      onContentSizeChange={(_, height) => {
        const y = Math.max(0, (index - 2) * rowHeight);
        // Wait until the rows are laid out, otherwise the scroll is lost.
        if (done.current || index < 0 || height < y + rowHeight) return;
        done.current = true;
        ref.current?.scrollTo({ y, animated: false });
      }}>
      {children}
    </ScrollView>
  );
}
