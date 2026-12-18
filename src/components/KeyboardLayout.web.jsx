import { Fragment, useEffect, useRef } from "react";
import { ScrollView } from "react-native";

export const KeyboardProvider = Fragment;

export function KeyboardAwareScrollView({ bottomOffset, ...props }) {
  const scroll = useRef(null);

  useEffect(
    function () {
      const container = scroll.current.getScrollableNode();
      const viewport = window.visualViewport || window;
      let frame;

      function revealField() {
        const field = document.activeElement;
        const top = viewport.offsetTop || 0;
        const bottom = top + (viewport.height || window.innerHeight);
        const covered = Math.max(0, window.innerHeight - bottom);
        container.style.marginBottom = covered + "px";
        if (!container.contains(field) || !field.matches("input, textarea"))
          return;

        const bounds = field.getBoundingClientRect();
        const limit =
          Math.min(bottom, container.getBoundingClientRect().bottom) -
          bottomOffset;
        if (bounds.bottom > limit) {
          container.scrollTop += bounds.bottom - limit;
        } else if (bounds.top < top) {
          container.scrollTop += bounds.top - top;
        }
      }

      function scheduleScroll() {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(revealField);
      }

      container.addEventListener("focusin", scheduleScroll);
      viewport.addEventListener("resize", scheduleScroll);
      scheduleScroll();
      return function () {
        cancelAnimationFrame(frame);
        container.removeEventListener("focusin", scheduleScroll);
        viewport.removeEventListener("resize", scheduleScroll);
      };
    },
    [bottomOffset]
  );

  return <ScrollView ref={scroll} {...props} />;
}
