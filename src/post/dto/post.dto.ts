import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ChannelDto } from '../../channel/dto/channel.dto';

export class FetchPostsRequestDto {
  @ApiProperty({ description: 'YouTube channel ID to fetch posts for' })
  channel_id: string;

  @ApiPropertyOptional({ description: 'Owner account ID (defaults to selected account)' })
  owner_id?: string;
}

export class FetchPostsResponseDto {
  @ApiProperty({ description: 'Total posts found in feed' })
  total: number;

  @ApiProperty({ description: 'Number of new posts inserted' })
  inserted: number;

  @ApiProperty({ description: 'Number of existing posts updated' })
  updated: number;
}

export class PostHistoryDto {
  @ApiProperty({ description: 'Changed part of the post (content|attachment)', example: 'content' })
  key: string;

  @ApiPropertyOptional({ description: 'When the app saw this version (epoch ms)' })
  created_at?: number;

  @ApiPropertyOptional({ description: 'Value of this version (JSON), empty when the post did not have it' })
  value?: Record<string, any>;
}

export class PostDto {
  @ApiProperty({ description: 'Community post ID', example: 'Ugk...' })
  id: string;

  @ApiPropertyOptional({ description: 'Row creation timestamp (epoch ms)' })
  created_at?: number;

  @ApiPropertyOptional({ description: 'Row update timestamp (epoch ms)' })
  updated_at?: number;

  @ApiProperty({ description: 'YouTube channel ID this post belongs to' })
  channel_id: string;

  @ApiPropertyOptional({ description: 'Last fetch timestamp (epoch ms)' })
  fetched_at?: number;

  @ApiPropertyOptional({ description: 'Published timestamp (epoch ms)' })
  published_at?: number;

  @ApiPropertyOptional({ description: 'How the post was first discovered (notification|tab)' })
  initiator?: string;

  @ApiPropertyOptional({ description: 'Post type (BackstagePost|SharedPost)' })
  type?: string;

  @ApiPropertyOptional({ description: 'Post content (JSON)' })
  content?: Record<string, any>;

  @ApiPropertyOptional({ description: 'Post attachment (JSON)' })
  attachment?: Record<string, any> | null;

  @ApiPropertyOptional({ description: 'Channel this post belongs to, if known', type: ChannelDto })
  channel?: ChannelDto;

  @ApiProperty({ description: 'Saved versions of the content and attachment, oldest first', type: [PostHistoryDto] })
  history: PostHistoryDto[];
}
