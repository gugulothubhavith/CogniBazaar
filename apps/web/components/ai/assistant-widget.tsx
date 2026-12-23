"use client";

import { ProductImage } from "@/components/product/product-image";
import { gradientFor } from "@/lib/categories";
import { useCart } from "@/lib/store/cart";
import { cn, formatINR } from "@/lib/utils";
import { LogoMark } from "@cognibazaar/brand";
import { AnimatePresence, animate, motion, useMotionValue } from "framer-motion";
import { Bot, Check, Send, ShoppingCart, X } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { API } from "@/lib/api-base";

const EDGE_MARGIN = 20; // matches the `bottom-5 right-5` base anchor (1.25rem)

type Product = {
  id: string;
  title: string;
  brand: string;
  emoji: string;
  /** Lead photo resolved server-side; null when none could be derived. */
  image: string | null;
  categorySlug: string;
  price: number;
  mrp: number;
  discountPct: number;
  rating: number;
};

// AI Shopping Copilot — a ready-to-checkout cart plan rendered inside the chat.
type CopilotItem = Product & { slug: string; qty: number; reason: string; inStock: boolean };
type CopilotPlan = {
  prompt: string;
  budget: number | null;
  summary: string;
  items: CopilotItem[];
  subtotal: number;
  coupon: { code: string; discount: number } | null;
  delivery: number;
  total: number;
  savings: number;
  withinBudget: boolean;
};

type Msg = {
  role: "user" | "assistant";
  content: string;
  products?: Product[];
  cart?: CopilotPlan;
};

const SUGGESTIONS = [
  "Build a gaming setup under ₹50,000",
  "Create a skincare routine",
  "Suggest gifts for a 25-year-old",
];

// Shopping-goal prompts the Copilot should turn into a full cart (vs. Q&A).
function looksLikeCartBuild(text: string): boolean {
  return /\b(build|create|assemble|curate|put together|plan|set ?up|setup|routine|kit|package|bundle|loadout|wardrobe|gifts?)\b/i.test(
    text,
  );
}

export function AssistantWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "assistant",
      content:
        "Hi! I'm your CogniBazaar AI shopping assistant. Ask me to find, compare, or recommend products.",
    },
  ]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const dragBoundsRef = useRef<HTMLDivElement>(null);
  const widgetRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const didDrag = useRef(false);
  const cartAdd = useCart((s) => s.add);

  // Load every item of a Copilot plan into the cart in one tap.
  const addPlanToCart = (plan: CopilotPlan) => {
    for (const it of plan.items) {
      cartAdd(
        {
          id: it.id,
          productId: it.id,
          title: it.title,
          price: it.price,
          mrp: it.mrp,
          image: it.image ?? undefined,
          emoji: it.emoji,
          gradient: gradientFor(it.categorySlug),
        },
        it.qty,
      );
    }
    toast.success(`Added ${plan.items.length} item(s) to your cart`);
  };

  // Copilot path: natural-language goal → a full cart plan (separate endpoint).
  async function runCopilot(goal: string) {
    try {
      const res = await fetch(`${API}/api/ai/copilot`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: goal }),
      });
      if (!res.ok) throw new Error(`API ${res.status}`);
      const plan = (await res.json()) as CopilotPlan;
      setMessages((m) => [...m, { role: "assistant", content: plan.summary, cart: plan }]);
    } catch {
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content: "I couldn't build a cart right now. Make sure the API is running on :4000.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  // Close on Escape, or when clicking/tapping anywhere outside the panel & launcher.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (panelRef.current?.contains(target) || widgetRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    // Defer so the click that opened the panel doesn't immediately close it.
    const id = setTimeout(() => document.addEventListener("pointerdown", onPointer), 0);
    return () => {
      document.removeEventListener("keydown", onKey);
      clearTimeout(id);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  // Drag position (relative to the bottom-right base anchor) + which edge/half
  // the widget currently rests on, so the panel always opens on-screen.
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const [side, setSide] = useState<"left" | "right">("right");
  const [openUp, setOpenUp] = useState(true);

  // After dragging, snap the launcher to the nearest left/right screen edge.
  const snapToEdge = () => {
    const el = widgetRef.current;
    if (!el) return;
    const w = el.offsetWidth;
    const vw = window.innerWidth;
    const baseLeft = vw - EDGE_MARGIN - w; // left coord when x = 0 (right edge)
    const curLeft = baseLeft + x.get();
    const toLeft = curLeft + w / 2 < vw / 2;
    setSide(toLeft ? "left" : "right");
    animate(x, toLeft ? EDGE_MARGIN - baseLeft : 0, {
      type: "spring",
      stiffness: 420,
      damping: 36,
    });
  };

  // Decide whether the panel opens upward or downward based on free space.
  const refreshOpenUp = () => {
    const el = widgetRef.current;
    if (el) setOpenUp(el.getBoundingClientRect().top > window.innerHeight / 2);
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll on new messages/loading
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading, open]);

  // Blocking fallback used if the SSE stream can't be opened.
  async function sendBlocking(payload: { role: string; content: string }[]) {
    const res = await fetch(`${API}/api/ai/assistant`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: payload }),
    });
    if (!res.ok) throw new Error(`API ${res.status}`);
    const data = (await res.json()) as { reply: string; products?: Product[] };
    setMessages((m) => [...m, { role: "assistant", content: data.reply, products: data.products }]);
  }

  async function send(text: string) {
    const content = text.trim();
    if (!content || loading) return;
    const next: Msg[] = [...messages, { role: "user", content }];
    setMessages(next);
    setInput("");
    setLoading(true);

    // Shopping-goal prompts ("build a … setup", "skincare routine", "gifts for…")
    // are handled by the Copilot, which returns a complete, add-to-cart-ready plan.
    if (looksLikeCartBuild(content)) {
      await runCopilot(content);
      return;
    }

    const payload = next.map((m) => ({ role: m.role, content: m.content }));

    try {
      const res = await fetch(`${API}/api/ai/assistant/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({ messages: payload }),
      });
      if (!res.ok || !res.body) throw new Error(`API ${res.status}`);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let started = false; // assistant bubble created on the first token
      // Append to / update the streaming bubble (always the last message once created).
      const updateLast = (fn: (msg: Msg) => Msg) =>
        setMessages((m) => m.map((msg, i) => (i === m.length - 1 ? fn(msg) : msg)));

      // Read SSE frames: each "data: <json>" line is one AssistantStreamEvent.
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          const s = line.trim();
          if (!s.startsWith("data:")) continue;
          const json = s.slice(5).trim();
          if (!json) continue;
          let evt: { type: string; text?: string; products?: Product[]; message?: string };
          try {
            evt = JSON.parse(json);
          } catch {
            continue; // partial/keepalive frame
          }
          if (evt.type === "delta" && evt.text) {
            if (!started) {
              started = true;
              setLoading(false);
              setMessages((m) => [...m, { role: "assistant", content: evt.text ?? "" }]);
            } else {
              updateLast((msg) => ({ ...msg, content: msg.content + evt.text }));
            }
          } else if (evt.type === "products" && evt.products && started) {
            updateLast((msg) => ({ ...msg, products: evt.products }));
          } else if (evt.type === "error") {
            throw new Error(evt.message ?? "stream error");
          }
        }
      }
      if (!started) {
        // Stream opened but produced no text — fall back to the blocking endpoint.
        await sendBlocking(payload);
      }
    } catch {
      try {
        await sendBlocking(payload);
      } catch {
        setMessages((m) => [
          ...m,
          {
            role: "assistant",
            content:
              "I couldn't reach the assistant service. Make sure the API is running on :4000.",
          },
        ]);
      }
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(input);
  }

  return (
    <>
      {/* Invisible full-viewport bounds so the draggable widget can't leave the screen. */}
      <div ref={dragBoundsRef} className="pointer-events-none fixed inset-0 z-[70]" />

      {/* Chat panel — fixed to a viewport corner (NOT inside the drag transform) so
          it stays fully visible no matter where the launcher is dragged. Height is
          clamped to the viewport and the message list scrolls. */}
      <AnimatePresence>
        {open && (
          <motion.div
            ref={panelRef}
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            className={cn(
              "fixed z-[85] flex h-[32rem] max-h-[calc(100dvh-7rem)] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-border bg-background/95 shadow-2xl backdrop-blur-2xl",
              side === "right" ? "right-5" : "left-5",
              openUp ? "bottom-24" : "top-24",
            )}
          >
            {/* Header */}
            <div className="flex items-center gap-2.5 border-b border-border bg-card/60 px-4 py-3">
              <span className="grid size-8 place-items-center rounded-full bg-aurora text-white">
                <Bot className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold leading-tight">
                  AI Shopping Assistant
                </p>
                <p className="text-[11px] text-muted-foreground">Grounded in the live catalog</p>
              </div>
            </div>

            {/* Messages — data-lenis-prevent so the wheel scrolls the chat, not the page */}
            <div
              ref={scrollRef}
              data-lenis-prevent
              className="flex-1 space-y-3 overflow-y-auto overscroll-contain p-4"
            >
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}
                >
                  <div
                    className={cn(
                      "max-w-[85%] rounded-2xl px-3.5 py-2 text-sm",
                      m.role === "user"
                        ? "bg-primary text-primary-foreground"
                        : "border border-border bg-card/60",
                    )}
                  >
                    <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
                    {m.products && m.products.length > 0 && (
                      <div className="mt-2 space-y-1.5">
                        {m.products.slice(0, 4).map((p) => (
                          <Link
                            key={p.id}
                            href={`/product/${p.id}`}
                            onClick={() => setOpen(false)}
                            className="flex items-center gap-2.5 rounded-xl border border-border bg-background/60 p-2 transition-colors hover:bg-secondary"
                          >
                            <span className="relative size-9 shrink-0 overflow-hidden rounded-lg bg-secondary">
                              <ProductImage
                                src={p.image ?? undefined}
                                alt={p.title}
                                emoji={p.emoji}
                                gradient="bg-secondary"
                                emojiClass="text-lg"
                                sizes="36px"
                              />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs font-semibold">
                                {p.title}
                              </span>
                              <span className="block text-[11px] text-muted-foreground">
                                {formatINR(p.price)}
                                {p.discountPct > 0 && (
                                  <span className="ml-1 text-success">{p.discountPct}% off</span>
                                )}
                              </span>
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}
                    {m.cart && m.cart.items.length > 0 && (
                      <div className="mt-2 space-y-1.5">
                        {m.cart.items.slice(0, 6).map((p) => (
                          <Link
                            key={p.id}
                            href={`/product/${p.slug}`}
                            onClick={() => setOpen(false)}
                            className="flex items-center gap-2.5 rounded-xl border border-border bg-background/60 p-2 transition-colors hover:bg-secondary"
                          >
                            <span className="relative size-9 shrink-0 overflow-hidden rounded-lg bg-secondary">
                              <ProductImage
                                src={p.image ?? undefined}
                                alt={p.title}
                                emoji={p.emoji}
                                gradient="bg-secondary"
                                emojiClass="text-lg"
                                sizes="36px"
                              />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs font-semibold">
                                {p.title}
                              </span>
                              <span className="block truncate text-[11px] text-muted-foreground">
                                {p.reason}
                              </span>
                            </span>
                            <span className="shrink-0 text-xs font-semibold">
                              {formatINR(p.price)}
                            </span>
                          </Link>
                        ))}
                        <div className="rounded-xl border border-border bg-background/60 p-2.5 text-[11px]">
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">Total</span>
                            <span className="font-display text-sm font-bold">
                              {formatINR(m.cart.total)}
                            </span>
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="text-success">
                              You save {formatINR(m.cart.savings)}
                            </span>
                            {m.cart.coupon && (
                              <span className="text-muted-foreground">· {m.cart.coupon.code}</span>
                            )}
                            {m.cart.budget != null && (
                              <span
                                className={cn(
                                  "inline-flex items-center gap-0.5 rounded-full px-1.5 font-semibold",
                                  m.cart.withinBudget
                                    ? "bg-success/15 text-success"
                                    : "bg-warning/15 text-warning",
                                )}
                              >
                                {m.cart.withinBudget && <Check className="size-3" />}
                                {m.cart.withinBudget ? "within budget" : "over budget"}
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => m.cart && addPlanToCart(m.cart)}
                          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-aurora py-2 text-xs font-semibold text-white"
                        >
                          <ShoppingCart className="size-3.5" /> Add all to cart
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex justify-start">
                  <div className="flex gap-1 rounded-2xl border border-border bg-card/60 px-3.5 py-3">
                    {[0, 1, 2].map((d) => (
                      <span
                        key={d}
                        className="size-1.5 animate-bounce rounded-full bg-muted-foreground"
                        style={{ animationDelay: `${d * 0.15}s` }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {messages.length <= 1 && (
                <div className="space-y-1.5 pt-1">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void send(s)}
                      className="block w-full rounded-xl border border-dashed border-border bg-card/40 px-3 py-2 text-left text-xs text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Composer */}
            <form
              onSubmit={onSubmit}
              className="flex items-center gap-2 border-t border-border p-3"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about products, prices…"
                className="h-10 flex-1 rounded-xl border border-input bg-background/60 px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send"
                className="grid size-10 shrink-0 place-items-center rounded-xl bg-aurora text-white transition-opacity disabled:opacity-40"
              >
                <Send className="size-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Draggable launcher — drag to reposition (snaps to nearest edge), tap to toggle. */}
      <motion.div
        ref={widgetRef}
        drag
        dragMomentum={false}
        dragElastic={0.04}
        dragConstraints={dragBoundsRef}
        style={{ x, y }}
        onDragStart={() => {
          didDrag.current = true;
        }}
        onDragEnd={() => {
          snapToEdge();
          refreshOpenUp();
        }}
        whileDrag={{ scale: 1.04 }}
        className="fixed bottom-5 right-5 z-[80] touch-none"
      >
        <button
          type="button"
          aria-label="Open AI shopping assistant"
          onPointerDown={() => {
            didDrag.current = false;
          }}
          onClick={() => {
            // Ignore the click that ends a drag so moving the widget doesn't open it.
            if (didDrag.current) {
              didDrag.current = false;
              return;
            }
            if (!open) refreshOpenUp(); // open toward the side/half with room
            setOpen((o) => !o);
          }}
          className="grid size-14 cursor-grab place-items-center rounded-full border border-border bg-background/90 shadow-glow backdrop-blur transition-transform hover:scale-105 active:scale-95 active:cursor-grabbing"
        >
          {open ? <X className="size-6 text-foreground" /> : <LogoMark size={34} />}
        </button>
      </motion.div>
    </>
  );
}
