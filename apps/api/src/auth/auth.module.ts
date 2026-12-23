import { Module } from "@nestjs/common";
import { NotificationsModule } from "../notifications/notifications.module";
import { SecurityController } from "../security/security.controller";
import { SecurityModule } from "../security/security.module";
import { AccountPurgeService } from "./account-purge.service";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { EmailOtpService } from "./email-otp.service";
import { PasswordResetService } from "./password-reset.service";

@Module({
  imports: [SecurityModule, NotificationsModule],
  controllers: [AuthController, SecurityController],
  providers: [AuthService, EmailOtpService, PasswordResetService, AccountPurgeService],
  exports: [AuthService],
})
export class AuthModule {}
