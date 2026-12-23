import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { AI_MODULES } from "./dto";
import type { CreateInsightDto, RunModuleDto } from "./dto";

// AI Commerce Operating System — 18 template-based AI managers over real data.
// No external API calls; results are deterministic and DB-flavored.
@Injectable()
export class AiosService {
  constructor(private readonly prisma: PrismaService) {}

  // ── GET /ai-os/modules ──
  // Each module enriched with live status, run count, and a real-data metric.
  async modules() {
    return Promise.all(
      AI_MODULES.map(async (m) => {
        const [runs, metric] = await Promise.all([
          this.safe(() => this.prisma.aiJob.count({ where: { module: m.key } }), 0),
          this.moduleMetric(m.key),
        ]);
        return { ...m, status: "online", runs, metric };
      }),
    );
  }

  // Headline metric per module, derived from real data where sensible.
  private async moduleMetric(key: string): Promise<string> {
    switch (key) {
      case "inventory": {
        const n = await this.safe(() => this.prisma.product.count({ where: { stock: { lt: 10 } } }), 0);
        return `${n} products low on stock`;
      }
      case "fraud": {
        const n = await this.safe(() => this.prisma.loginEvent.count({ where: { riskScore: { gt: 50 } } }), 0);
        return `${n} high-risk sign-ins`;
      }
      case "revenue": {
        const sum = await this.safe(() => this.prisma.order.aggregate({ _sum: { total: true } }), { _sum: { total: 0 } });
        return `₹${(sum._sum.total ?? 0).toLocaleString("en-IN")} total revenue`;
      }
      case "sales": {
        const n = await this.safe(() => this.prisma.order.count(), 0);
        return `${n} orders placed`;
      }
      case "pricing": {
        const n = await this.safe(() => this.prisma.product.count(), 0);
        return `${n} products priced`;
      }
      case "review": {
        const n = await this.safe(() => this.prisma.review.count({ where: { status: "pending" } }), 0);
        return `${n} reviews pending`;
      }
      case "segmentation": {
        const n = await this.safe(() => this.prisma.user.count(), 0);
        return `${n} customers segmented`;
      }
      case "customer_service": {
        const n = await this.safe(() => this.prisma.complaint.count({ where: { status: { in: ["open", "in_progress"] } } }), 0);
        return `${n} open complaints`;
      }
      case "marketing":
      case "campaign":
      case "banner": {
        const n = await this.safe(() => this.prisma.campaign.count(), 0);
        return `${n} campaigns live`;
      }
      case "email":
      case "notification": {
        const n = await this.safe(() => this.prisma.notification.count(), 0);
        return `${n} messages sent`;
      }
      case "product_desc": {
        const n = await this.safe(() => this.prisma.product.count(), 0);
        return `${n} products in catalog`;
      }
      case "demand":
      case "trend": {
        const n = await this.safe(() => this.prisma.category.count(), 0);
        return `${n} categories tracked`;
      }
      case "recommendation": {
        const n = await this.safe(() => this.prisma.product.count({ where: { inStock: true } }), 0);
        return `${n} products recommendable`;
      }
      case "marketplace": {
        const n = await this.safe(() => this.prisma.seller.count(), 0);
        return `${n} retailers onboarded`;
      }
      default:
        return "Operational";
    }
  }

  // ── GET /ai-os/insights ──
  // Stored insights, or synthesized-on-the-fly (not persisted) when empty.
  async insights(module?: string) {
    const where = module ? { module } : undefined;
    const stored = await this.safe(
      () => this.prisma.aiInsight.findMany({ where, orderBy: { createdAt: "desc" }, take: 50 }),
      [],
    );
    if (stored.length) return stored;
    return this.synthesizeInsights(module);
  }

  // Build a few live insights from real data — transient, never written to the DB.
  private async synthesizeInsights(module?: string) {
    const now = new Date();
    const [lowStock, revenue, highRisk, openComplaints] = await Promise.all([
      this.safe(() => this.prisma.product.count({ where: { stock: { lt: 10 } } }), 0),
      this.safe(() => this.prisma.order.aggregate({ _sum: { total: true } }), { _sum: { total: 0 } }),
      this.safe(() => this.prisma.loginEvent.count({ where: { riskScore: { gt: 50 } } }), 0),
      this.safe(() => this.prisma.complaint.count({ where: { status: { in: ["open", "in_progress"] } } }), 0),
    ]);
    const all = [
      { id: "syn-inventory", module: "inventory", title: `${lowStock} products low on stock`, body: lowStock ? "Several SKUs are below the 10-unit reorder threshold. Consider restocking soon." : "Inventory levels are healthy across the catalog.", severity: lowStock > 5 ? "warn" : "info", metric: `${lowStock} low-stock`, createdAt: now },
      { id: "syn-revenue", module: "revenue", title: "Revenue tracking up this week", body: `Total revenue stands at ₹${(revenue._sum.total ?? 0).toLocaleString("en-IN")}. Momentum is positive.`, severity: "info", metric: `₹${(revenue._sum.total ?? 0).toLocaleString("en-IN")}`, createdAt: now },
      { id: "syn-fraud", module: "fraud", title: `${highRisk} high-risk sign-ins detected`, body: highRisk ? "Elevated login risk scores observed. Review the security dashboard." : "No elevated login risk detected.", severity: highRisk > 0 ? "critical" : "info", metric: `${highRisk} flagged`, createdAt: now },
      { id: "syn-cs", module: "customer_service", title: `${openComplaints} complaints awaiting response`, body: openComplaints ? "Open complaints are queued. Faster resolution improves retention." : "No open complaints — support queue is clear.", severity: openComplaints > 10 ? "warn" : "info", metric: `${openComplaints} open`, createdAt: now },
    ];
    return module ? all.filter((i) => i.module === module) : all;
  }

  // ── POST /ai-os/run ──
  // Generate a deterministic result for the module and persist as an AiJob.
  async run(dto: RunModuleDto) {
    const result = await this.generate(dto.module, dto.prompt);
    return this.prisma.aiJob.create({
      data: { module: dto.module, prompt: dto.prompt ?? null, status: "done", result },
    });
  }

  // ── GET /ai-os/jobs ──
  jobs(module?: string) {
    return this.prisma.aiJob.findMany({
      where: module ? { module } : undefined,
      orderBy: { createdAt: "desc" },
      take: 50,
    });
  }

  // ── POST /ai-os/insights ── (admin pins an insight)
  createInsight(dto: CreateInsightDto) {
    return this.prisma.aiInsight.create({
      data: {
        module: dto.module,
        title: dto.title,
        body: dto.body,
        severity: dto.severity ?? "info",
        metric: dto.metric ?? null,
      },
    });
  }

  // ── result generator ──
  // Deterministic, template-based output per module, flavored with cheap real data.
  private async generate(module: string, prompt?: string): Promise<string> {
    const topic = prompt?.trim() || "your store";
    switch (module) {
      case "campaign":
        return [
          `Campaign concept: "${this.titleCase(topic)} — Limited Time"`,
          "Hook: Bold hero banner with a countdown to drive urgency.",
          "Channels: hero banner + email blast + push notification.",
          "CTA: Shop the Sale. Suggested gradient: from-violet-600 to-fuchsia-600.",
        ].join("\n");
      case "banner":
        return [
          `Headline: ${this.titleCase(topic)} Mega Sale`,
          "Subheadline: Unbeatable prices, while stocks last.",
          "CTA: Grab Deals · Placement: hero · Theme: from-amber-500 to-rose-600",
        ].join("\n");
      case "email": {
        return [
          `Subject: ${this.titleCase(topic)} — deals picked just for you`,
          "",
          `Hi there,`,
          `We rounded up the best of ${topic} this week. Tap below before they're gone.`,
          "",
          "— The CogniBazaar Team",
        ].join("\n");
      }
      case "notification":
        return `🔔 ${this.titleCase(topic)} deals are live! Tap to explore before they sell out.`;
      case "product_desc": {
        const avg = await this.avgPrice();
        return [
          `Premium ${topic} engineered for everyday excellence.`,
          `Crafted with quality materials and a thoughtful design.`,
          `Competitively priced around ₹${avg.toLocaleString("en-IN")}. Backed by easy returns.`,
        ].join(" ");
      }
      case "pricing": {
        const avg = await this.avgPrice();
        return `Pricing recommendation: catalog average is ₹${avg.toLocaleString("en-IN")}. Position ${topic} within ±8% of category median; trial a 5% promo to test elasticity.`;
      }
      case "revenue": {
        const sum = await this.safe(() => this.prisma.order.aggregate({ _sum: { total: true } }), { _sum: { total: 0 } });
        return `Revenue optimizer: current total ₹${(sum._sum.total ?? 0).toLocaleString("en-IN")}. Lever ideas — bundle top sellers, recover abandoned carts, and upsell at checkout.`;
      }
      case "inventory": {
        const low = await this.safe(() => this.prisma.product.count({ where: { stock: { lt: 10 } } }), 0);
        return `Inventory plan: ${low} SKUs below threshold. Prioritize reorders on fast movers and pause promos on out-of-stock items.`;
      }
      case "fraud": {
        const risky = await this.safe(() => this.prisma.loginEvent.count({ where: { riskScore: { gt: 50 } } }), 0);
        return `Fraud scan: ${risky} sign-ins exceeded the risk threshold. Recommend step-up auth (2FA) for flagged accounts and velocity checks on new devices.`;
      }
      case "review": {
        const pending = await this.safe(() => this.prisma.review.count({ where: { status: "pending" } }), 0);
        return `Review analysis: ${pending} reviews pending moderation. Overall sentiment is positive; cluster recurring complaints into a quality backlog.`;
      }
      case "segmentation": {
        const users = await this.safe(() => this.prisma.user.count(), 0);
        return `Segmentation: ${users} customers grouped into New, Returning, and Premium. Target Premium with early access; re-engage New with a welcome offer.`;
      }
      case "demand":
        return `Demand forecast for ${topic}: expect steady week-over-week growth. Pre-stock top categories ahead of the next sale window.`;
      case "trend":
        return `Trend prediction: ${this.titleCase(topic)} is gaining traction. Feature it on the hero strip and seed it into recommendations.`;
      case "recommendation":
        return `Recommendation strategy for ${topic}: blend "frequently bought together" with category bestsellers; refresh the slate every 24h.`;
      case "sales":
        return `Sales manager brief: focus the week on ${topic}. Push high-margin bundles, and nudge near-converting carts with a time-boxed coupon.`;
      case "marketing":
        return `Marketing plan for ${topic}: 3-touch sequence — teaser banner, launch email, retargeting push. Measure CTR and conversion per channel.`;
      case "customer_service":
        return `Customer service playbook: acknowledge within 1h, resolve common refund/delivery issues with templates, and escalate urgent tickets first.`;
      case "marketplace": {
        const retailers = await this.safe(() => this.prisma.seller.count(), 0);
        return `Marketplace intelligence: ${retailers} retailers active. Benchmark commission tiers and spotlight top-rated sellers to lift GMV.`;
      }
      default:
        return `AI result for ${module}: ${topic}.`;
    }
  }

  // ── helpers ──

  // Average product price (₹), 0 when the catalog is empty.
  private async avgPrice(): Promise<number> {
    const agg = await this.safe(() => this.prisma.product.aggregate({ _avg: { price: true } }), { _avg: { price: 0 } });
    return Math.round(agg._avg.price ?? 0);
  }

  private titleCase(s: string) {
    return s.replace(/\b\w/g, (c) => c.toUpperCase());
  }

  // Run a DB lookup, returning a fallback instead of throwing (keeps Promise.all resilient).
  private async safe<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
    try {
      return await fn();
    } catch {
      return fallback;
    }
  }
}
