import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm'
import { User } from '../users/user.entity'

@Entity('sessions')
export class Session {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User

  @Column()
  userId: string

  @Column()
  refreshToken: string

  @Column({ nullable: true })
  device: string

  @Column({ nullable: true })
  ipAddress: string

  @Column({ default: false })
  isRevoked: boolean

  @Column()
  expiresAt: Date

  @CreateDateColumn()
  createdAt: Date
}