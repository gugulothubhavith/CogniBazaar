import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsOptional, IsString } from "class-validator";

// The 18 AI managers that make up the AI Commerce Operating System.
// `icon` is a lucide icon NAME string (consumed by the admin UI).
export const AI_MODULES = [
  { key: "sales", label: "AI Sales Manager", description: "Tracks revenue momentum and surfaces sales opportunities.", icon: "TrendingUp" },
  { key: "marketing", label: "AI Marketing Manager", description: "Plans and reviews marketing pushes across channels.", icon: "Megaphone" },
  { key: "inventory", label: "AI Inventory Manager", description: "Watches stock levels and flags reorder needs.", icon: "Boxes" },
  { key: "customer_service", label: "AI Customer Service Manager", description: "Triages complaints and drafts resolutions.", icon: "Headset" },
  { key: "fraud", label: "AI Fraud Detection", description: "Scores logins and orders for fraud risk.", icon: "ShieldAlert" },
  { key: "revenue", label: "AI Revenue Optimizer", description: "Finds levers to lift overall revenue.", icon: "LineChart" },
  { key: "pricing", label: "AI Pricing Optimizer", description: "Recommends optimal price points per product.", icon: "Tags" },
  { key: "campaign", label: "AI Campaign Generator", description: "Drafts full campaign concepts on demand.", icon: "Sparkles" },
  { key: "banner", label: "AI Banner Generator", description: "Generates hero banner copy and creative briefs.", icon: "Image" },
  { key: "email", label: "AI Email Generator", description: "Writes marketing and transactional email copy.", icon: "Mail" },
  { key: "notification", label: "AI Notification Generator", description: "Crafts push and in-app notification text.", icon: "Bell" },
  { key: "product_desc", label: "AI Product Description Generator", description: "Produces SEO-ready product descriptions.", icon: "FileText" },
  { key: "review", label: "AI Review Analysis", description: "Summarizes sentiment across product reviews.", icon: "Star" },
  { key: "segmentation", label: "AI Customer Segmentation", description: "Clusters customers into actionable segments.", icon: "Users" },
  { key: "demand", label: "AI Demand Forecasting", description: "Projects future demand from order trends.", icon: "Activity" },
  { key: "trend", label: "AI Trend Prediction", description: "Spots rising categories and products.", icon: "Flame" },
  { key: "recommendation", label: "AI Recommendation Engine", description: "Personalizes product recommendations.", icon: "Wand2" },
  { key: "marketplace", label: "AI Marketplace Intelligence", description: "Benchmarks retailers and marketplace health.", icon: "Store" },
] as const;

export const AI_MODULE_KEYS = AI_MODULES.map((m) => m.key);

export class RunModuleDto {
  @ApiProperty({ enum: AI_MODULE_KEYS })
  @IsIn(AI_MODULE_KEYS)
  module: string;

  @ApiPropertyOptional({ description: "Optional free-text prompt to flavor the result." })
  @IsOptional()
  @IsString()
  prompt?: string;
}

export const INSIGHT_SEVERITIES = ["info", "warn", "critical"] as const;

export class CreateInsightDto {
  @ApiProperty({ enum: AI_MODULE_KEYS })
  @IsIn(AI_MODULE_KEYS)
  module: string;

  @ApiProperty() @IsString() title: string;
  @ApiProperty() @IsString() body: string;

  @ApiPropertyOptional({ enum: INSIGHT_SEVERITIES })
  @IsOptional()
  @IsIn(INSIGHT_SEVERITIES as unknown as string[])
  severity?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() metric?: string;
}
