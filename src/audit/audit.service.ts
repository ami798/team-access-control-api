import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { AuditLog } from './audit-log.entity'

@Injectable()
export class AuditService {
  constructor(
    @InjectRepository(AuditLog)
    private auditRepository: Repository<AuditLog>,
  ) {}

  async log(data: {
    userId?: string
    organizationId?: string
    action: string
    targetId?: string
    metadata?: Record<string, any>
    ipAddress?: string
    userAgent?: string
  }) {
    const log = this.auditRepository.create(data)
    return this.auditRepository.save(log)
  }

  async findByOrg(organizationId: string, limit = 50) {
    return this.auditRepository.find({
      where: { organizationId },
      order: { createdAt: 'DESC' },
      take: limit,
    })
  }

  async findByUser(userId: string, limit = 50) {
    return this.auditRepository.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: limit,
    })
  }
}