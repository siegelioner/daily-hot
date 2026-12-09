import { Injectable, Logger } from '@nestjs/common';
import { HotSource } from '../decorators/hot-source.decorator';
import { HotListSource } from '../interfaces/hot-list-source.interface';
import {
  HotListGetListResponse,
  HotListItem,
} from '../interfaces/hot-list.interface';
import { HttpClientService } from '../../http/http.service';
import { GetListOptions } from './source.types';
import { toHotListItem } from './source-adapter';

// 移植自 newsnow: server/sources/qqvideo.ts （电视剧热搜榜，POST 接口）

@Injectable()
@HotSource({
  name: 'qqvideo',
  title: '腾讯视频',
  type: '热搜榜',
  link: 'https://v.qq.com/',
})
export class QqvideoSource implements HotListSource {
  private readonly logger = new Logger(QqvideoSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      const result = await this.httpService.post<any>({
        url: 'https://pbaccess.video.qq.com/trpc.vector_layout.page_view.PageService/getCard?video_appid=3000010&vversion_platform=2',
        noCache: noCache ?? options.noCache,
        ttl: 3600,
        headers: { Referer: 'https://v.qq.com/' },
        data: {
          page_params: {
            rank_channel_id: '100113',
            rank_name: 'HotSearch',
            rank_page_size: '30',
            tab_mvl_sub_mod_id: '792ac_19e77Sub_1b2',
            tab_name: '热搜榜',
            tab_type: 'hot_rank',
            tab_vl_data_src: 'f5200deb4596bbf3',
            page_id: 'scms_shake',
            page_type: 'scms_shake',
            source_key: '',
            tag_id: '',
            tag_type: '',
            new_mark_label_enabled: '1',
          },
          page_context: { page_index: '1' },
          flip_info: {
            page_strategy_id: '',
            page_module_id: '792ac_19e77',
            module_strategy_id: {},
            sub_module_id: '20251106065177',
            flip_params: {
              folding_screen_show_num: '',
              is_mvl: '1',
              mvl_strategy_info:
                '{"default_strategy_id":"06755800b45b49238582a6fa1ad0f5c5","default_version":"3836","hit_page_uuid":"b5080d97dc694a5fb50eb9e7c99326ac","hit_tab_info":null,"gray_status_info":null,"bypass_to_un_exp_id":""}',
              mvl_sub_mod_id: '20251106065177',
              pad_post_show_num: '',
              pad_pro_post_show_num: '',
              pad_pro_small_hor_pic_display_num: '',
              pad_small_hor_pic_display_num: '',
              page_id: 'scms_shake',
              page_num: '0',
              page_type: 'scms_shake',
              post_show_num: '',
              shake_size: '',
              small_hor_pic_display_num: '',
              source_key: '100113',
              un_policy_id: '06755800b45b49238582a6fa1ad0f5c5',
              un_strategy_id: '06755800b45b49238582a6fa1ad0f5c5',
            },
            relace_children_key: [],
          },
        },
      });
      const cards = result.data?.data?.card?.children_list?.list?.cards ?? [];
      const data: HotListItem[] = cards.map((item: any) =>
        toHotListItem({
          id: item?.id,
          title: item?.params?.title,
          url: `https://v.qq.com/x/cover/${item?.id}.html`,
          desc: item?.params?.sub_title,
          pubDate:
            item?.params?.publish_date ?? new Date().toISOString().slice(0, 10),
        }),
      );
      return {
        data,
        fromCache: result.fromCache,
        updateTime: result.updateTime,
      };
    } catch (error) {
      this.logger.error(
        `腾讯视频抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
