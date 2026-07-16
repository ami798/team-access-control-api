import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { OrganizationsController } from './organizations.controller'
import { OrganizationsService } from './organizations.service'
import { Organization } from './organization.entity'
import { Membership } from './membership.entity'
import { Invitation } from './invitation.entity'
import { AuthModule } from '../auth/auth.module'

@Module({
  imports: [
    TypeOrmModule.forFeature([Organization, Membership, Invitation]),
    AuthModule,
  ],
  controllers: [OrganizationsController],
  providers: [OrganizationsService],
  exports: [OrganizationsService],
})
export class OrganizationsModule {}