import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('video')
export class Video {
  @PrimaryColumn('text')
  id: string;

  @Column('integer', { nullable: true })
  created_at?: number;

  @Column('integer', { nullable: true })
  updated_at?: number;

  @Column('text')
  channel_id: string;

  @Column('integer', { nullable: true })
  fetched_at?: number;

  @Column('integer', { nullable: true })
  published_at?: number;

  @Column('text', { nullable: true })
  title?: string;
}
