import {
  Injectable,
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { UsersService } from '../users/users.service'
import { Session } from './session.entity'
import { RegisterDto } from './dto/register.dto'
import { LoginDto } from './dto/login.dto'
import * as bcrypt from 'bcrypt'

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    @InjectRepository(Session)
    private sessionRepository: Repository<Session>,
  ) {}

  async register(dto: RegisterDto) {
    const hashedPassword = await bcrypt.hash(dto.password, 12)
    const user = await this.usersService.create({
      ...dto,
      password: hashedPassword,
    })
    const { password, ...result } = user
    return result
  }

  async login(dto: LoginDto, device?: string, ipAddress?: string) {
    const user = await this.usersService.findByEmail(dto.email)
    if (!user) throw new UnauthorizedException('Invalid credentials')

    const passwordMatch = await bcrypt.compare(dto.password, user.password)
    if (!passwordMatch) throw new UnauthorizedException('Invalid credentials')

    const tokens = await this.generateTokens(user.id, user.email)

    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + 7)

    await this.sessionRepository.save({
      userId: user.id,
      refreshToken: await bcrypt.hash(tokens.refreshToken, 10),
      device: device || 'unknown',
      ipAddress: ipAddress || 'unknown',
      expiresAt,
    })

    return {
      ...tokens,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
      },
    }
  }

  async refresh(refreshToken: string) {
    try {
      const payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: process.env.JWT_REFRESH_SECRET || 'refreshsecret',
      })

      const sessions = await this.sessionRepository.find({
        where: { userId: payload.sub, isRevoked: false },
      })

      let validSession: Session | null = null
      for (const session of sessions) {
        const match = await bcrypt.compare(refreshToken, session.refreshToken)
        if (match) {
          validSession = session
          break
        }
      }

      if (!validSession)
        throw new UnauthorizedException('Invalid refresh token')
      if (new Date() > validSession.expiresAt)
        throw new UnauthorizedException('Refresh token expired')

      const user = await this.usersService.findOne(payload.sub)
      if (!user) throw new UnauthorizedException('User not found')

      const tokens = await this.generateTokens(user.id, user.email)

      validSession.refreshToken = await bcrypt.hash(tokens.refreshToken, 10)
      await this.sessionRepository.save(validSession)

      return tokens
    } catch {
      throw new UnauthorizedException('Invalid refresh token')
    }
  }

  async logout(refreshToken: string) {
    const sessions = await this.sessionRepository.find({
      where: { isRevoked: false },
    })

    for (const session of sessions) {
      const match = await bcrypt.compare(refreshToken, session.refreshToken)
      if (match) {
        session.isRevoked = true
        await this.sessionRepository.save(session)
        return { message: 'Logged out successfully' }
      }
    }

    throw new NotFoundException('Session not found')
  }

  async getSessions(userId: string) {
    return this.sessionRepository.find({
      where: { userId, isRevoked: false },
      select: {
        id: true,
        device: true,
        ipAddress: true,
        createdAt: true,
        expiresAt: true,
      },
    })
  }

  async revokeSession(sessionId: string, userId: string) {
    const session = await this.sessionRepository.findOne({
      where: { id: sessionId, userId },
    })
    if (!session) throw new NotFoundException('Session not found')
    session.isRevoked = true
    await this.sessionRepository.save(session)
    return { message: 'Session revoked' }
  }

  private async generateTokens(userId: string, email: string) {
    const payload = { sub: userId, email }

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: process.env.JWT_SECRET || 'supersecret',
        expiresIn: '15m',
      }),
      this.jwtService.signAsync(payload, {
        secret: process.env.JWT_REFRESH_SECRET || 'refreshsecret',
        expiresIn: '7d',
      }),
    ])

    return { accessToken, refreshToken }
  }
}