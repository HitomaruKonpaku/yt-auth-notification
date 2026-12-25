import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Video } from '../db/video.entity';
import { VideoRepo } from './video.repo';

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([Video]),
  ],
  providers: [
    VideoRepo,
  ],
  exports: [
    VideoRepo,
  ],
})
export class VideoModule { }
