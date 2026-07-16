import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common'
import { OrganizationsService } from './organizations.service'
import { CreateOrgDto } from './dto/create-org.dto'
import { InviteMemberDto } from './dto/invite-member.dto'
import { UpdateRoleDto } from './dto/update-role.dto'
import { JwtAuthGuard } from '../auth/guards/jwt.guard'
import { CurrentUser } from '../auth/decorators/current-user.decorator'

@Controller('organizations')
@UseGuards(JwtAuthGuard)
export class OrganizationsController {
  constructor(private orgsService: OrganizationsService) {}

  @Post()
  create(@Body() dto: CreateOrgDto, @CurrentUser() user: any) {
    return this.orgsService.create(dto, user.sub)
  }

  @Get()
  getMyOrganizations(@CurrentUser() user: any) {
    return this.orgsService.getMyOrganizations(user.sub)
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.orgsService.findOne(id)
  }

  @Get(':id/members')
  getMembers(@Param('id') id: string) {
    return this.orgsService.getMembers(id)
  }

  @Post(':id/invite')
  invite(
    @Param('id') id: string,
    @Body() dto: InviteMemberDto,
    @CurrentUser() user: any,
  ) {
    return this.orgsService.invite(id, dto, user.sub)
  }

  @Post('invitations/:token/accept')
  acceptInvitation(
    @Param('token') token: string,
    @CurrentUser() user: any,
  ) {
    return this.orgsService.acceptInvitation(token, user.sub)
  }

  @Patch(':id/members/:memberId/role')
  updateRole(
    @Param('id') id: string,
    @Param('memberId') memberId: string,
    @Body() dto: UpdateRoleDto,
    @CurrentUser() user: any,
  ) {
    return this.orgsService.updateMemberRole(id, memberId, dto, user.sub)
  }

  @Delete(':id/members/:memberId')
  removeMember(
    @Param('id') id: string,
    @Param('memberId') memberId: string,
    @CurrentUser() user: any,
  ) {
    return this.orgsService.removeMember(id, memberId, user.sub)
  }
}