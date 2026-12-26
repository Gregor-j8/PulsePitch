import { useEffect } from "react";

const isPlainLeftClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

// The app uses <BrowserRouter>, which has no useBlocker, so in-app links are caught here instead.
// The listener runs in the capture phase on document, before React Router's own click handler,
// so cancelling here stops both the client-side route change and the browser's default navigation.
// Browser back/forward buttons are not covered.
export const useWarnBeforeLeaving = (shouldWarn: boolean, message: string) => {
  useEffect(() => {
    if (!shouldWarn) return;

    const warnOnUnload = (event: BeforeUnloadEvent) => event.preventDefault();

    const confirmLinkClick = (event: MouseEvent) => {
      if (event.defaultPrevented || !isPlainLeftClick(event) || !(event.target instanceof Element)) return;
      const anchor = event.target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (anchor.target === "_blank" || anchor.hasAttribute("download") || anchor.origin !== window.location.origin) return;
      if (anchor.pathname === window.location.pathname && anchor.search === window.location.search) return;
      if (window.confirm(message)) return;
      event.preventDefault();
      event.stopPropagation();
    };

    window.addEventListener("beforeunload", warnOnUnload);
    document.addEventListener("click", confirmLinkClick, true);
    return () => {
      window.removeEventListener("beforeunload", warnOnUnload);
      document.removeEventListener("click", confirmLinkClick, true);
    };
  }, [shouldWarn, message]);
};
