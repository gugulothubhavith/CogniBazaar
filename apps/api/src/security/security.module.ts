import { Module } from "@nestjs/common";
import { ConsentController } from "./consent.controller";
import { ConsentService } from "./consent.service";
import { FraudService } from "./fraud.service";
import { OAuthService } from "./oauth.service";
import { PasswordPolicyService } from "./password-policy.service";
import { PasswordService } from "./password.service";
import { SocialOAuthService } from "./social-oauth.service";
import { TwoFactorService } from "./two-factor.service";

/**
 * Stateless security primitives shared by auth (hashing, TOTP, fraud scoring,
 * OAuth). Deliberately free of app-specific imports so AuthModule can depend on
 * it without a circular reference.
 */
@Module({
  controllers: [ConsentController],
  providers: [
    ConsentService,
    FraudService,
    TwoFactorService,
    OAuthService,
    PasswordService,
    PasswordPolicyService,
    SocialOAuthService,
  ],
  exports: [
    ConsentService,
    FraudService,
    TwoFactorService,
    OAuthService,
    PasswordService,
    PasswordPolicyService,
    SocialOAuthService,
  ],
})
export class SecurityModule {}
