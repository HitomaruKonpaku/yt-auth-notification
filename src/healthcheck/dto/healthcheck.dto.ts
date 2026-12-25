import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SessionStatusDto {
  @ApiProperty({ description: 'Whether the YouTube session has expired' })
  expired: boolean;

  @ApiPropertyOptional({ description: 'When the app first detected that the session expired (epoch ms)' })
  expired_at?: number;
}
