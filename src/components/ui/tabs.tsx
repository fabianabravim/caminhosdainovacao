import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";

import { cn } from "@/lib/utils";

const Tabs = TabsPrimitive.Root;

function rolarAbaAtiva(element: HTMLDivElement) {
  const ativa = element.querySelector<HTMLElement>('[role="tab"][data-state="active"]');
  if (!ativa) return;
  const reduzirMovimento = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  ativa.scrollIntoView?.({ behavior: reduzirMovimento ? "auto" : "smooth", inline: "center", block: "nearest" });
}

const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, forwardedRef) => {
  const [element, setElement] = React.useState<HTMLDivElement | null>(null);
  const [limites, setLimites] = React.useState({ esquerda: false, direita: false });

  React.useEffect(() => {
    if (!element) return;
    const atualizarLimites = () => {
      const max = element.scrollWidth - element.clientWidth;
      setLimites({ esquerda: element.scrollLeft > 1, direita: max - element.scrollLeft > 1 });
    };
    const centralizarAtiva = () => rolarAbaAtiva(element);
    atualizarLimites();
    centralizarAtiva();
    element.addEventListener("scroll", atualizarLimites, { passive: true });
    const resize = typeof ResizeObserver !== "undefined" ? new ResizeObserver(atualizarLimites) : null;
    resize?.observe(element);
    const mudancas = typeof MutationObserver !== "undefined" ? new MutationObserver(() => {
      atualizarLimites();
      centralizarAtiva();
    }) : null;
    mudancas?.observe(element, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-state"] });
    return () => {
      element.removeEventListener("scroll", atualizarLimites);
      resize?.disconnect();
      mudancas?.disconnect();
    };
  }, [element]);

  const vincularRef = React.useCallback((node: HTMLDivElement | null) => {
    setElement(node);
    if (typeof forwardedRef === "function") forwardedRef(node);
    else if (forwardedRef) forwardedRef.current = node;
  }, [forwardedRef]);

  return (
    <div className="relative min-w-0">
      {limites.esquerda ? <div aria-hidden="true" className="pointer-events-none absolute inset-y-1 left-0 z-10 w-4 bg-gradient-to-r from-muted to-transparent" /> : null}
      <TabsPrimitive.List
        ref={vincularRef}
        className={cn(
          "scrollbar-hidden inline-flex h-9 items-center justify-center rounded-lg bg-muted p-1 text-muted-foreground",
          className,
        )}
        {...props}
      />
      {limites.direita ? <div aria-hidden="true" className="pointer-events-none absolute inset-y-1 right-0 z-10 w-5 bg-gradient-to-l from-muted to-transparent" /> : null}
    </div>
  );
});
TabsList.displayName = TabsPrimitive.List.displayName;

const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      "inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium ring-offset-background cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow",
      className,
    )}
    {...props}
  />
));
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName;

const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn(
      "mt-2 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
      className,
    )}
    {...props}
  />
));
TabsContent.displayName = TabsPrimitive.Content.displayName;

export { Tabs, TabsList, TabsTrigger, TabsContent };
