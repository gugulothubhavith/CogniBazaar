import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsEmail, IsIn, IsOptional, IsString, Length, MinLength } from "class-validator";

export class RegisterDto {
  @ApiProperty({ example: "you@example.com" })
  @IsEmail()
  email: string;

  @ApiProperty({ example: "Secret@123", minLength: 8 })
  @MinLength(8)
  password: string;

  @ApiProperty({ example: "Aarav Sharma" })
  @MinLength(2)
  name: string;

  @ApiProperty({ required: false, enum: ["customer", "seller"], default: "customer" })
  @IsOptional()
  @IsIn(["customer", "seller"])
  role?: string;

  // ── Seller business details (only used when role === "seller") ──
  @ApiPropertyOptional() @IsOptional() @IsString() businessName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() gstin?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() categorySlug?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() region?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() addressLine?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() city?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() state?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() pincode?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() pan?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() website?: string;
}

export class LoginDto {
  @ApiProperty({ example: "customer@cognibazaar.dev" })
  @IsEmail()
  email: string;

  @ApiProperty({ example: "Demo@1234" })
  @IsString()
  @MinLength(1)
  password: string;

  @ApiPropertyOptional({
    example: "123456",
    description: "TOTP code, required when 2FA is enabled.",
  })
  @IsOptional()
  @IsString()
  token?: string;
}

export class RefreshDto {
  /**
   * Optional: browsers send the refresh token as an httpOnly cookie instead
   * (see auth/refresh-cookie.ts), so the body is empty for them. The controller
   * prefers the cookie and rejects the request when neither source supplies one.
   */
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(10)
  refreshToken?: string;
}

export class VerifyEmailDto {
  @ApiProperty({ example: "you@example.com" })
  @IsEmail()
  email: string;

  @ApiProperty({ example: "123456", description: "6-digit code from the verification email." })
  @IsString()
  @Length(6, 6)
  code: string;
}

export class ResendOtpDto {
  @ApiProperty({ example: "you@example.com" })
  @IsEmail()
  email: string;
}

/** Self-service profile update. Email changes are excluded — they'd need re-verification. */
export class UpdateMeDto {
  @ApiPropertyOptional({ example: "Aarav Sharma" })
  @IsOptional()
  @MinLength(2)
  name?: string;

  @ApiPropertyOptional({ example: "+91 98765 43210" })
  @IsOptional()
  @IsString()
  phone?: string;
}

export class UpdateUserRoleDto {
  @ApiProperty({ enum: ["customer", "seller", "admin"] })
  @IsIn(["customer", "seller", "admin"])
  role: string;
}

export class UpdateUserStatusDto {
  @ApiProperty({ enum: ["active", "suspended"] })
  @IsIn(["active", "suspended"])
  status: string;
}

/**
 * Self-service password change. The current password is required so a stolen
 * access token alone cannot lock the real owner out of their account.
 */
export class ChangePasswordDto {
  @ApiProperty({ description: "The password currently on the account" })
  @IsString()
  @MinLength(1)
  currentPassword: string;

  @ApiProperty({ minLength: 12, description: "Must satisfy the password policy" })
  @IsString()
  @MinLength(12)
  newPassword: string;
}

/** Request a reset link. Always answers the same way, whether or not the account exists. */
export class ForgotPasswordDto {
  @ApiProperty({ example: "you@example.com" })
  @IsEmail()
  email: string;
}

/** Complete a reset using the single-use token from the email. */
export class ResetPasswordDto {
  @ApiProperty({ example: "you@example.com" })
  @IsEmail()
  email: string;

  @ApiProperty({ description: "Single-use token from the reset email" })
  @IsString()
  @MinLength(20)
  token: string;

  @ApiProperty({ minLength: 12 })
  @IsString()
  @MinLength(12)
  newPassword: string;
}

/** Advisory strength check backing the client-side meter. */
export class PasswordStrengthDto {
  @ApiProperty()
  @IsString()
  password: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;
}

/**
 * Account deletion request. The password reauthenticates the owner so an
 * unattended session cannot erase the account; OAuth-only accounts have no
 * usable password and may omit it.
 */
export class DeleteAccountDto {
  @ApiPropertyOptional({ description: "Required unless the account signs in via OAuth" })
  @IsOptional()
  @IsString()
  currentPassword?: string;
}
