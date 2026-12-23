import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  type AuthUser,
  CurrentUser,
} from "../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import {
  CreateCollectionDto,
  FollowCheckDto,
  FollowDto,
  UpdateCollectionDto,
} from "./dto";
import { SocialService } from "./social.service";

@ApiTags("social")
@Controller("social")
export class SocialController {
  constructor(private readonly social: SocialService) {}

  // ── Follow graph ──
  @Post("follow")
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  follow(@CurrentUser() user: AuthUser, @Body() dto: FollowDto) {
    return this.social.toggleFollow(user.sub, dto);
  }

  @Get("follows")
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  follows(@CurrentUser() user: AuthUser) {
    return this.social.myFollows(user.sub);
  }

  @Get("follows/check")
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  checkFollow(@CurrentUser() user: AuthUser, @Query() q: FollowCheckDto) {
    return this.social.checkFollow(user.sub, q.kind, q.targetId);
  }

  // ── Collections ──
  @Get("collections")
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  collections(@CurrentUser() user: AuthUser) {
    return this.social.myCollections(user.sub);
  }

  @Post("collections")
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  createCollection(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateCollectionDto,
  ) {
    return this.social.createCollection(user.sub, dto);
  }

  @Patch("collections/:id")
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  updateCollection(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() dto: UpdateCollectionDto,
  ) {
    return this.social.updateCollection(user.sub, id, dto);
  }

  @Delete("collections/:id")
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  deleteCollection(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.social.deleteCollection(user.sub, id);
  }

  // Public shared view (no guard). Static "view" suffix keeps it distinct.
  @Get("collections/:slug/view")
  viewCollection(@Param("slug") slug: string) {
    return this.social.viewCollection(slug);
  }
}
