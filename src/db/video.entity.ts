import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('video')
export class Video {
  @PrimaryColumn('text')
  id: string;

  @Column('integer', { nullable: true })
  created_at?: number;

  @Column('integer', { nullable: true })
  updated_at?: number;

  /** Empty when the video is deleted or private. Such a video is not looked up again. */
  @Column('text', { nullable: true })
  channel_id?: string;

  @Column('integer', { nullable: true })
  fetched_at?: number;

  @Column('integer', { nullable: true })
  published_at?: number;

  @Column('text', { nullable: true })
  title?: string;
}
