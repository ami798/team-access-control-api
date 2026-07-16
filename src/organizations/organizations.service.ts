import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Organization } from './organization.entity'
import { Membership } from './membership.entity'
import { Invitation, InvitationStatus } from './invitation.entity'
import { CreateOrgDto } from './dto/create-org.dto'
import { InviteMemberDto } from './dto/invite-member.dto'
import { UpdateRoleDto } from './dto/update-role.dto'
import { Role } from '../common/enums/role.enum'
import { randomBytes } from 'crypto'

@Injectable()
export class OrganizationsService {
  constructor(
    @InjectRepository(Organization)
    private orgRepository: Repository<Organization>,
    @InjectRepository(Membership)
    private membershipRepository: Repository<Membership>,
    @InjectRepository(Invitation)
    private invitationRepository: Repository<Invitation>,
  ) {}

  async create(dto: CreateOrgDto, userId: string) {
    const slug = dto.name.toLowerCase().replace(/\s+/g, '-')

    const existing = await this.orgRepository.findOne({ where: { slug } })
    if (existing) throw new ConflictException('Organization name already taken')

    const org = await this.orgRepository.save({
      name: dto.name,
      description: dto.description,
      slug,
      ownerId: userId,
    })

    await this.membershipRepository.save({
      userId,
      organizationId: org.id,
      role: Role.OWNER,
    })

    return org
  }

  async findOne(id: string) {
    const org = await this.orgRepository.findOne({ where: { id } })
    if (!org) throw new NotFoundException('Organization not found')
    return org
  }

  async getMyOrganizations(userId: string) {
    const memberships = await this.membershipRepository.find({
      where: { userId },
      relations: { organization: true },
    })
    return memberships.map((m) => ({
      ...m.organization,
      role: m.role,
    }))
  }

  async getMembers(orgId: string) {
    return this.membershipRepository.find({
      where: { organizationId: orgId },
      relations: { user: true },
      select: {
        id: true,
        role: true,
        joinedAt: true,
        user: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
        },
      },
    })
  }

  async invite(orgId: string, dto: InviteMemberDto, invitedById: string) {
    await this.checkPermission(orgId, invitedById, [Role.OWNER, Role.ADMIN])

    const token = randomBytes(32).toString('hex')
    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + 7)

    const existing = await this.invitationRepository.findOne({
      where: {
        email: dto.email,
        organizationId: orgId,
        status: InvitationStatus.PENDING,
      },
    })
    if (existing) throw new ConflictException('Invitation already sent')

    return this.invitationRepository.save({
      email: dto.email,
      organizationId: orgId,
      invitedById,
      role: dto.role,
      token,
      expiresAt,
    })
  }

  async acceptInvitation(token: string, userId: string) {
    const invitation = await this.invitationRepository.findOne({
      where: { token, status: InvitationStatus.PENDING },
    })

    if (!invitation) throw new NotFoundException('Invitation not found')
    if (new Date() > invitation.expiresAt) {
      invitation.status = InvitationStatus.EXPIRED
      await this.invitationRepository.save(invitation)
      throw new ForbiddenException('Invitation expired')
    }

    const existingMembership = await this.membershipRepository.findOne({
      where: { userId, organizationId: invitation.organizationId },
    })
    if (existingMembership)
      throw new ConflictException('Already a member of this organization')

    await this.membershipRepository.save({
      userId,
      organizationId: invitation.organizationId,
      role: invitation.role,
    })

    invitation.status = InvitationStatus.ACCEPTED
    await this.invitationRepository.save(invitation)

    return { message: 'Invitation accepted successfully' }
  }

  async updateMemberRole(
    orgId: string,
    memberId: string,
    dto: UpdateRoleDto,
    requesterId: string,
  ) {
    await this.checkPermission(orgId, requesterId, [Role.OWNER, Role.ADMIN])

    const membership = await this.membershipRepository.findOne({
      where: { userId: memberId, organizationId: orgId },
    })
    if (!membership) throw new NotFoundException('Member not found')
    if (membership.role === Role.OWNER)
      throw new ForbiddenException('Cannot change owner role')

    membership.role = dto.role
    return this.membershipRepository.save(membership)
  }

  async removeMember(orgId: string, memberId: string, requesterId: string) {
    await this.checkPermission(orgId, requesterId, [Role.OWNER, Role.ADMIN])

    const membership = await this.membershipRepository.findOne({
      where: { userId: memberId, organizationId: orgId },
    })
    if (!membership) throw new NotFoundException('Member not found')
    if (membership.role === Role.OWNER)
      throw new ForbiddenException('Cannot remove owner')

    await this.membershipRepository.remove(membership)
    return { message: 'Member removed successfully' }
  }

  async checkPermission(orgId: string, userId: string, allowedRoles: Role[]) {
    const membership = await this.membershipRepository.findOne({
      where: { organizationId: orgId, userId },
    })
    if (!membership) throw new ForbiddenException('Not a member')
    if (!allowedRoles.includes(membership.role))
      throw new ForbiddenException('Insufficient permissions')
    return membership
  }
}