import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { GST_STATE_NAMES } from "../settings/company.config";
import { AddressesService } from "./addresses.service";
import { CreateAddressDto, UpdateAddressDto } from "./dto";

@ApiTags("addresses")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller("addresses")
export class AddressesController {
  constructor(private readonly addresses: AddressesService) {}

  @Get()
  list(@CurrentUser("sub") userId: string) {
    return this.addresses.list(userId);
  }

  /**
   * The states an address may name. Served from the same list the validator
   * uses, so the picker can never offer a value the API would reject — and the
   * tax split has one source of truth rather than a copy in each frontend.
   */
  @Get("states")
  states() {
    return { states: GST_STATE_NAMES };
  }

  @Post()
  create(@CurrentUser("sub") userId: string, @Body() dto: CreateAddressDto) {
    return this.addresses.create(userId, dto);
  }

  @Patch(":id")
  update(
    @CurrentUser("sub") userId: string,
    @Param("id") id: string,
    @Body() dto: UpdateAddressDto,
  ) {
    return this.addresses.update(userId, id, dto);
  }

  @Delete(":id")
  remove(@CurrentUser("sub") userId: string, @Param("id") id: string) {
    return this.addresses.remove(userId, id);
  }
}
