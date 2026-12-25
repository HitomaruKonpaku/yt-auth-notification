import { Controller, Get, NotFoundException, Param, ParseEnumPipe, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { ApiPaginatedResponse } from '../common/dto/api-paginated-response.decorator';
import type { PaginatedResult } from '../common/pagination';
import { ParseNumberPipe } from '../common/parse-number.pipe';
import {
  LatestNotificationDto,
  NotificationChannelDto,
  NotificationDto,
} from './dto/notification.dto';
import { NotificationService } from './notification.service';
import { enrichNotification } from './notification.util';

@ApiTags('notifications')
@Controller('api/notifications')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) { }

  @Get()
  @ApiOperation({ summary: 'List notifications' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Max items to return', example: 50 })
  @ApiQuery({ name: 'offset', required: false, type: Number, description: 'Items to skip', example: 0 })
  @ApiQuery({ name: 'owner_id', required: false, type: String, description: 'Filter by the account that received the notification' })
  @ApiQuery({ name: 'channel_id', required: false, type: String, description: 'Filter by the channel that the notification is about' })
  @ApiQuery({ name: 'post_id', required: false, type: String, description: 'Filter by community post ID' })
  @ApiQuery({ name: 'is_post', required: false, enum: ['1', '0'], description: '1: only community posts, 0: no community posts' })
  @ApiPaginatedResponse(NotificationDto)
  async getNotifications(
    @Query('limit', new ParseNumberPipe(50)) limit: number,
    @Query('offset', new ParseNumberPipe(0)) offset: number,
    @Query('owner_id') ownerId?: string,
    @Query('channel_id') channelId?: string,
    @Query('post_id') postId?: string,
    @Query('is_post', new ParseEnumPipe(['1', '0'], { optional: true })) isPostParam?: '1' | '0',
  ): Promise<PaginatedResult<NotificationDto>> {
    const isPost = isPostParam === undefined ? undefined : isPostParam === '1';
    const result = await this.notificationService.getNotifications({ limit, offset, ownerId, channelId, postId, isPost });
    return {
      total: result.total,
      items: result.items.map(item => enrichNotification(item)),
    };
  }

  @Get('latest')
  @ApiOperation({ summary: 'Get latest notification' })
  @ApiOkResponse({ description: 'Most recent notification or null', type: LatestNotificationDto })
  async getLatest(): Promise<LatestNotificationDto> {
    const result = await this.notificationService.getNotifications({ limit: 1, offset: 0 });
    const item = result.items[0] || null;
    return { item: item ? enrichNotification(item) : null };
  }

  @Get('channels')
  @ApiOperation({ summary: 'List the channels that have notifications' })
  @ApiPaginatedResponse(NotificationChannelDto)
  async getChannels(): Promise<PaginatedResult<NotificationChannelDto>> {
    const items = await this.notificationService.getChannels();
    return { total: items.length, items };
  }

  // Keep this route last: it also matches the path of the routes above
  @Get(':id')
  @ApiOperation({ summary: 'Get a notification by ID' })
  @ApiParam({ name: 'id', description: 'Notification ID' })
  @ApiOkResponse({ description: 'Notification details', type: NotificationDto })
  async getNotification(@Param('id') id: string): Promise<NotificationDto> {
    const item = await this.notificationService.getNotification(id);
    if (!item) {
      throw new NotFoundException();
    }
    return enrichNotification(item);
  }
}
