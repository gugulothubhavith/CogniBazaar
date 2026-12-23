import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { type AuthUser, CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { BroadcastDto, CreateTemplateDto, UpdatePreferencesDto, UpdateTemplateDto } from "./dto";
import { DeliveryService } from "./delivery.service";
import { EMAIL_TEMPLATES, TEMPLATE_KEYS, isTemplateKey } from "./email-templates";
import { NotificationsService } from "./notifications.service";
import { PreferencesService } from "./preferences.service";
import { PermissionsGuard } from "../rbac/permissions.guard";
import { RequirePermissions } from "../rbac/require-permissions.decorator";

@ApiTags("notifications")
@ApiBearerAuth()
@Controller("notifications")
export class NotificationsController {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly delivery: DeliveryService,
    private readonly preferences: PreferencesService,
  ) {}

  // ── Signed-in user: in-app notification center ──
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Get()
  list(@CurrentUser() user: AuthUser, @Query("unread") unread?: string) {
    return this.notifications.listForUser(user.sub, unread === "1" || unread === "true");
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Get("unread-count")
  unread(@CurrentUser() user: AuthUser) {
    return this.notifications.unreadCount(user.sub);
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Post("read-all")
  readAll(@CurrentUser() user: AuthUser) {
    return this.notifications.markAllRead(user.sub);
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Patch(":id/read")
  read(@Param("id") id: string) {
    return this.notifications.markRead(id);
  }

  // ── Admin: send / broadcast ──
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("support:write")
  @Post("admin/send")
  send(@Body() dto: BroadcastDto, @CurrentUser() user: AuthUser) {
    return this.notifications.send(dto, user);
  }

  // ── Admin: template manager ──
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("support:read")
  @Get("admin/templates")
  templates(@Query("category") category?: string) {
    return this.notifications.listTemplates(category);
  }

  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("support:write")
  @Post("admin/templates")
  createTemplate(@Body() dto: CreateTemplateDto) {
    return this.notifications.createTemplate(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("support:write")
  @Patch("admin/templates/:id")
  updateTemplate(@Param("id") id: string, @Body() dto: UpdateTemplateDto) {
    return this.notifications.updateTemplate(id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("support:write")
  @Delete("admin/templates/:id")
  deleteTemplate(@Param("id") id: string) {
    return this.notifications.deleteTemplate(id);
  }

  // ── Transactional email templates ──────────────────────────────────────────

  /** Every declared template, for the admin's list. */
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("support:read")
  @Get("admin/email-templates")
  emailTemplates() {
    return TEMPLATE_KEYS.map((key) => ({
      key,
      label: EMAIL_TEMPLATES[key].label,
      category: EMAIL_TEMPLATES[key].category,
      variables: Object.keys(EMAIL_TEMPLATES[key].sample),
    }));
  }

  /** Rendered HTML + plain text, with sample values, without sending anything. */
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("support:read")
  @Get("admin/email-templates/:key")
  emailTemplatePreview(@Param("key") key: string) {
    if (!isTemplateKey(key)) throw new NotFoundException(`Unknown template "${key}"`);
    return this.delivery.renderTemplate(key);
  }

  /**
   * Send one template to a real inbox.
   *
   * Deliberately restricted to the signed-in operator's own address: a
   * "test send" that accepts an arbitrary recipient is a spam cannon with an
   * admin login in front of it.
   */
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("support:write")
  @Post("admin/email-templates/:key/test")
  async emailTemplateTest(@Param("key") key: string, @CurrentUser() user: AuthUser) {
    if (!isTemplateKey(key)) throw new NotFoundException(`Unknown template "${key}"`);
    const result = await this.delivery.sendTemplate(
      key,
      { email: user.email, name: user.email.split("@")[0] },
      EMAIL_TEMPLATES[key].sample,
    );
    return { ...result, sentTo: user.email };
  }

  // ── Preference centre ──────────────────────────────────────────────────────

  /**
   * The signed-in user's own notification preferences.
   *
   * These used to live in localStorage, so the server never saw them and a
   * shopper who switched off deal emails kept receiving them. Stored per user
   * now, and enforced before every send.
   */
  @UseGuards(JwtAuthGuard)
  @Get("preferences")
  myPreferences(@CurrentUser("sub") userId: string) {
    return this.preferences.forUser(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Patch("preferences")
  updatePreferences(@CurrentUser("sub") userId: string, @Body() dto: UpdatePreferencesDto) {
    return this.preferences.update(userId, dto);
  }

  /** What we actually sent this person — answers "I never got the email". */
  @UseGuards(JwtAuthGuard)
  @Get("deliveries")
  myDeliveries(@CurrentUser("sub") userId: string) {
    return this.preferences.history(userId);
  }

  /** Cross-channel delivery health for the admin notifications page. */
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles("admin")
  @RequirePermissions("support:read")
  @Get("admin/delivery-health")
  deliveryHealth(@Query("days") days?: string) {
    return this.preferences.health(Number(days) || 7);
  }
}
