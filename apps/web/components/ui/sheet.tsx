"use client";

import { cn } from "@/lib/utils";
import { AnimatePresence, type TargetAndTransition, type Transition, motion } from "framer-motion";
import { X } from "lucide-react";
import * as React from "react";

// framer-motion 11 combined with @types/react 19.2 makes the inline `<motion.div>`
// JSX blow past TS's union-size limit ("union type too complex to represent") —
// and so does framer's own `HTMLMotionProps<"div">`. Aliasing to a component typed
// with plain div attributes plus only the motion props we use collapses the union.
type MotionDivProps = React.HTMLAttributes<HTMLDivElement> &
  React.RefAttributes<HTMLDivElement> & {
    initial?: TargetAndTransition;
    animate?: TargetAndTransition;
    exit?: TargetAndTransition;
    transition?: Transition;
  };
const MotionDiv = motion.div as React.FC<MotionDivProps>;

type Side = "left" | "right" | "top" | "bottom";

interface SheetContextValue {
  open: boolean;
  setOpen: (v: boolean) => void;
  labelId: string;
  descId: string;
}

const SheetContext = React.createContext<SheetContextValue | null>(null);

function useSheetContext(component: string) {
  const ctx = React.useContext(SheetContext);
  if (!ctx) throw new Error(`<${component}> must be used within <Sheet>`);
  return ctx;
}

export interface SheetProps {
  children: React.ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function Sheet({ children, open: openProp, defaultOpen = false, onOpenChange }: SheetProps) {
  const [uncontrolled, setUncontrolled] = React.useState(defaultOpen);
  const isControlled = openProp !== undefined;
  const open = isControlled ? openProp : uncontrolled;
  const reactId = React.useId();

  const setOpen = React.useCallback(
    (v: boolean) => {
      if (!isControlled) setUncontrolled(v);
      onOpenChange?.(v);
    },
    [isControlled, onOpenChange],
  );

  const value = React.useMemo<SheetContextValue>(
    () => ({ open, setOpen, labelId: `${reactId}-title`, descId: `${reactId}-desc` }),
    [open, setOpen, reactId],
  );

  return <SheetContext.Provider value={value}>{children}</SheetContext.Provider>;
}

export function SheetTrigger({
  children,
}: {
  children: React.ReactElement<{ onClick?: (e: React.MouseEvent) => void }>;
}) {
  const { setOpen } = useSheetContext("SheetTrigger");
  return React.cloneElement(children, {
    onClick: (e: React.MouseEvent) => {
      children.props.onClick?.(e);
      setOpen(true);
    },
  });
}

export function SheetClose({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { setOpen } = useSheetContext("SheetClose");
  return (
    <button
      type="button"
      onClick={(e) => {
        props.onClick?.(e);
        setOpen(false);
      }}
      {...props}
    >
      {children}
    </button>
  );
}

const sideClasses: Record<Side, string> = {
  right: "inset-y-0 right-0 h-full w-3/4 max-w-sm border-l",
  left: "inset-y-0 left-0 h-full w-3/4 max-w-sm border-r",
  top: "inset-x-0 top-0 w-full border-b",
  bottom: "inset-x-0 bottom-0 w-full border-t",
};

const sideMotion: Record<
  Side,
  { initial: TargetAndTransition; animate: TargetAndTransition; exit: TargetAndTransition }
> = {
  right: { initial: { x: "100%" }, animate: { x: 0 }, exit: { x: "100%" } },
  left: { initial: { x: "-100%" }, animate: { x: 0 }, exit: { x: "-100%" } },
  top: { initial: { y: "-100%" }, animate: { y: 0 }, exit: { y: "-100%" } },
  bottom: { initial: { y: "100%" }, animate: { y: 0 }, exit: { y: "100%" } },
};

export interface SheetContentProps extends React.HTMLAttributes<HTMLDivElement> {
  side?: Side;
  showClose?: boolean;
}

export function SheetContent({
  children,
  className,
  side = "right",
  showClose = true,
  ...props
}: SheetContentProps) {
  const { open, setOpen, labelId, descId } = useSheetContext("SheetContent");
  const contentRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, setOpen]);

  React.useEffect(() => {
    if (open) contentRef.current?.focus();
  }, [open]);

  return (
    <AnimatePresence>
      {open ? (
        // data-lenis-prevent: stops the ReactLenis smooth-scroll root from
        // hijacking wheel/touch events while the sheet is open, so the sheet
        // scrolls natively and the page behind stays put.
        <div className="fixed inset-0 z-50" data-lenis-prevent>
          <motion.div
            aria-hidden
            className="absolute inset-0 bg-background/85 backdrop-blur-md"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setOpen(false)}
          />
          <MotionDiv
            ref={contentRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={labelId}
            aria-describedby={descId}
            tabIndex={-1}
            className={cn(
              "glass-strong absolute z-10 flex flex-col gap-4 p-6 shadow-glow focus:outline-none",
              sideClasses[side],
              className,
            )}
            initial={sideMotion[side].initial}
            animate={sideMotion[side].animate}
            exit={sideMotion[side].exit}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            {...props}
          >
            {children}
            {showClose ? (
              <button
                type="button"
                aria-label="Close"
                onClick={() => setOpen(false)}
                className="absolute right-4 top-4 rounded-md p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-4" />
              </button>
            ) : null}
          </MotionDiv>
        </div>
      ) : null}
    </AnimatePresence>
  );
}

export function SheetHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex flex-col gap-1.5", className)} {...props} />;
}

export function SheetFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mt-auto flex flex-col gap-2", className)} {...props} />;
}

export function SheetTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  const { labelId } = useSheetContext("SheetTitle");
  return (
    <h2
      id={labelId}
      className={cn("font-display text-lg font-semibold tracking-tight", className)}
      {...props}
    />
  );
}

export function SheetDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  const { descId } = useSheetContext("SheetDescription");
  return <p id={descId} className={cn("text-sm text-muted-foreground", className)} {...props} />;
}
