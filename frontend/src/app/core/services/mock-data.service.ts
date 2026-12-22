import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { of, Observable, delay, map, catchError } from 'rxjs';
import { ApiEndpoints } from '@core/api/api.endpoints';
import { Sku, Review, ResponsePage, CursorPage, CursorResult, BlogPost, PromoBanner, HomeSection, SpecChip } from '@core/models/common.model';
import { MOCK_CATEGORIES, MOCK_BRANDS } from '@core/mocks/category.mock';
import { MOCK_FLASH_SALE_CAMPAIGN } from '@core/mocks/flash-sale.mock';

interface RawCategory {
  id: number;
  name: string;
  slug: string;
  children?: unknown[];
}

interface RawBrand {
  id: number;
  name: string;
  logoUrl?: string;
}

interface RawSku {
  id: number;
  name: string;
  slug?: string;
  price?: number | string;
  originalPrice?: number | string;
  compareAtPrice?: number | string;
  imageUrls?: string[];
  primaryImageUrl?: string;
  brandName?: string;
  status?: string;
  soldCount?: number;
  categoryName?: string;
  specs?: unknown;
  specChips?: SpecChip[];
  description?: string;
  warrantyMonths?: number;
  stockAvailable?: number;
  rating?: number;
  reviewCount?: number;
}

interface ApiEnvelope<T> {
  data?: T;
  content?: T;
  items?: T;
  totalElements?: number;
  size?: number;
  number?: number;
  nextCursor?: string | null;
  hasMore?: boolean;
  hasNext?: boolean;
}

const CATEGORY_IMAGES: Record<string, string[]> = {
  'laptop-gaming': [
    'http://localhost:8333/pc-retail/catalog/products/man-hinh/viewsonic/man-vie-vx2528/image_1.jpg',
    'http://localhost:8333/pc-retail/catalog/products/ban-phim/fuhlen/kb-fuhlen-h95s-pd-3m-fuhlen-silver-pro/image_1.png',
  ],
  'laptop': [
    'http://localhost:8333/pc-retail/catalog/products/man-hinh/viewsonic/man-vie-vx2528/image_1.jpg',
  ],
  'pc': [
    'http://localhost:8333/pc-retail/catalog/products/nguon-may-tinh/asus/pw-asu-tuf-gaming-1000w-80-plus-gold/image_1.jpg',
    'http://localhost:8333/pc-retail/catalog/products/bo-mach-chu/gigabyte/mb-gig-x299x-desi/image_1.png',
  ],
  'man-hinh': [
    'http://localhost:8333/pc-retail/catalog/products/man-hinh/viewsonic/man-vie-vx2528/image_1.jpg',
  ],
  'linh-kien': [
    'http://localhost:8333/pc-retail/catalog/products/bo-mach-chu/gigabyte/mb-gig-x299x-desi/image_1.png',
    'http://localhost:8333/pc-retail/catalog/products/ram-desktop/kingston/ram-king-fury-1x8-3200-beast/image_1.png',
    'http://localhost:8333/pc-retail/catalog/products/nguon-may-tinh/asus/pw-asu-tuf-gaming-1000w-80-plus-gold/image_1.jpg',
  ],
  'case-nguon-tan': [
    'http://localhost:8333/pc-retail/catalog/products/nguon-may-tinh/asus/pw-asu-tuf-gaming-1000w-80-plus-gold/image_1.jpg',
    'http://localhost:8333/pc-retail/catalog/products/tan-nhiet-khi-aio/jonsbo/tn-jonsbo-th360-black/image_1.jpg',
  ],
  'ban-phim': [
    'http://localhost:8333/pc-retail/catalog/products/ban-phim/fuhlen/kb-fuhlen-h95s-pd-3m-fuhlen-silver-pro/image_1.png',
  ],
  'chuot': [
    'http://localhost:8333/pc-retail/catalog/products/chuot/asus/chuot-asus-rog-gladius-iii-wireless-aimpoint-black/image_1.jpg',
  ],
  'tai-nghe': [
    'http://localhost:8333/pc-retail/catalog/products/tai-nghe-gaming/rapoo/tai-rap-i100/image_1.jpg',
  ],
  'o-cung-ram': [
    'http://localhost:8333/pc-retail/catalog/products/ram-desktop/kingston/ram-king-fury-1x8-3200-beast/image_1.png',
  ],
  'ghe-ban': [
    'http://localhost:8333/pc-retail/catalog/products/phu-kien-gear/steelseries/pk-ao-steel-dragon-edition/image_1.jpg',
  ],
  'phu-kien': [
    'http://localhost:8333/pc-retail/catalog/products/phu-kien-gear/steelseries/pk-ao-steel-dragon-edition/image_1.jpg',
  ],
};

@Injectable({ providedIn: 'root' })
export class MockDataService {
  private http = inject(HttpClient);
  categories = MOCK_CATEGORIES;
  brands = MOCK_BRANDS;

  constructor() {
    this.getCategories().subscribe();
    this.getBrands().subscribe();
  }

  generateProducts(): Sku[] {
    return [];
  }

  getFlashSale() {
    return MOCK_FLASH_SALE_CAMPAIGN;
  }

  getHomeSections(): HomeSection[] {
    return [
      {
        title: 'PC bán chạy',
        link: '/products?category=pc',
        subNav: [
          { label: 'PC I3', slug: 'pc-i3' }, { label: 'PC I5', slug: 'pc-i5' },
          { label: 'PC I7', slug: 'pc-i7' }, { label: 'PC I9', slug: 'pc-i9' },
          { label: 'PC R3', slug: 'pc-r3' }, { label: 'PC R5', slug: 'pc-r5' },
          { label: 'PC R7', slug: 'pc-r7' }, { label: 'PC R9', slug: 'pc-r9' },
        ],
      },
      {
        title: 'Laptop gaming bán chạy',
        link: '/products?category=laptop-gaming',
        subNav: [
          { label: 'ASUS', slug: 'asus-rog' }, { label: 'ACER', slug: 'acer-predator' },
          { label: 'MSI', slug: 'msi-gaming' }, { label: 'LENOVO', slug: 'lenovo-legion' },
          { label: 'GIGABYTE', slug: 'gigabyte' }, { label: 'DELL', slug: 'dell-gaming' },
        ],
      },
      {
        title: 'Laptop văn phòng bán chạy',
        link: '/products?category=laptop',
        subNav: [
          { label: 'ASUS', slug: 'laptop-asus' }, { label: 'ACER', slug: 'laptop-acer' },
          { label: 'MSI', slug: 'laptop-msi' }, { label: 'DELL', slug: 'laptop-dell' },
          { label: 'HP', slug: 'laptop-hp' }, { label: 'LENOVO', slug: 'laptop-lenovo' },
        ],
      },
    ];
  }

  getHeroSlides() {
    return [
      {
        tag: 'Laptop Gaming Acer',
        title: 'ACER NITRO PROPANEL SERIES',
        subtitle: 'Laptop gaming ACER Nitro ProPanel — hiệu năng vượt trội, màn hình 180Hz, giá cực tốt',
        ctaLabel: 'Khám phá ngay',
        ctaLink: '/products?category=laptop-gaming&brand=acer',
        image: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=1600&auto=format&fit=crop&q=85',
        discountText: 'Giảm đến 30%',
      },
      {
        tag: 'PC DAWN Hi-End',
        title: 'PC DAWN ATLOS — TẶNG MÀN HÌNH GAMING',
        subtitle: 'Sở hữu PC DAWN cấu hình độc quyền, nhận ngay màn hình cong gaming 165Hz miễn phí',
        ctaLabel: 'Xem ngay',
        ctaLink: '/products?category=pc',
        image: 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?w=1600&auto=format&fit=crop&q=85',
      },
      {
        tag: 'PC BUILD INTEL',
        title: 'BUILD PC INTEL CORE ULTRA 9 + RTX 5090',
        subtitle: 'Thế hệ vi xử lý đột phá, làm mát tản chất lỏng Custom, sẵn sàng mọi game AAA 4K',
        ctaLabel: 'Build ngay',
        ctaLink: '/pc-builder/custom',
        image: 'https://images.unsplash.com/photo-1587202372634-32705e3bf49c?w=1600&auto=format&fit=crop&q=85',
      },
      {
        tag: 'Màn hình OLED',
        title: 'MÀN HÌNH GAMING CONG 240HZ 0.03MS',
        subtitle: 'Tấm nền OLED siêu thực, chuẩn màu DCI-P3 99%, giảm đến 40% trong tháng này',
        ctaLabel: 'Xem màn hình',
        ctaLink: '/products?category=man-hinh',
        image: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=1600&auto=format&fit=crop&q=85',
        discountText: 'Giảm 40%',
      },
      {
        tag: 'Laptop Gaming Predator',
        title: 'ACER PREDATOR HELIOS NEO 16',
        subtitle: 'Acer Predator Helios Neo 16 — RTX 4070, màn hình 2.5K 240Hz sắc nét đỉnh cao',
        ctaLabel: 'Mua ngay',
        ctaLink: '/products?category=laptop-gaming&brand=acer',
        image: 'https://images.unsplash.com/photo-1603302576837-37561b2e2302?w=1600&auto=format&fit=crop&q=85',
      },
      {
        tag: 'MSI Gaming',
        title: 'LAPTOP GAMING MSI TITAN & KATANA',
        subtitle: 'Sức mạnh từ Intel Core i9 kết hợp đồ họa RTX 50 Series thế hệ mới nhất',
        ctaLabel: 'Khám phá',
        ctaLink: '/products?category=laptop-gaming&brand=msi',
        image: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=1600&auto=format&fit=crop&q=85',
      },
    ];
  }

  getPromoBanners(): PromoBanner[] {
    return [
      { id: 1, title: 'FLASH SALE - DEAL GẤP RÚT', imageUrl: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=600&auto=format&fit=crop&q=80', link: '/products?sort=flash-sale' },
      { id: 2, title: 'Màn hình máy tính OLED 2K/4K', subtitle: 'Giảm đến 40%', imageUrl: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=600&auto=format&fit=crop&q=80', link: '/products?category=man-hinh' },
      { id: 3, title: 'Chuột chơi game không dây Esports', subtitle: 'Giảm đến 30%', imageUrl: 'https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?w=600&auto=format&fit=crop&q=80', link: '/products?category=chuot' },
      { id: 4, title: 'Build PC DAWN i9 tặng Màn Gaming', subtitle: 'Giảm đến 10 triệu', imageUrl: 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?w=600&auto=format&fit=crop&q=80', link: '/products?category=pc' },
    ];
  }

  getPromoCampaigns(): PromoBanner[] {
    return [
      { id: 1, title: 'Thu cũ đổi mới trợ giá 2.5 triệu', imageUrl: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=500&auto=format&fit=crop&q=80', link: '/khuyen-mai' },
      { id: 2, title: 'Microsoft Office 365 bản quyền', subtitle: 'Giảm 30% khi mua kèm PC/Laptop', imageUrl: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=500&auto=format&fit=crop&q=80', link: '/products?category=phan-mem-mang' },
      { id: 3, title: 'Màn hình máy tính gaming 240Hz', subtitle: 'Sẵn hàng tại showroom', imageUrl: 'https://images.unsplash.com/photo-1551645120-d70bfe84c826?w=500&auto=format&fit=crop&q=80', link: '/products?category=man-hinh' },
      { id: 4, title: 'Tặng Voucher 2 triệu khi mua PC DAWN', subtitle: 'Áp dụng mọi cấu hình', imageUrl: 'https://images.unsplash.com/photo-1587202372634-32705e3bf49c?w=500&auto=format&fit=crop&q=80', link: '/products?category=pc' },
    ];
  }

  getBlogPosts(): BlogPost[] {
    return [
      {
        id: 1, title: 'RTX 5060 vs RTX 4060: Có nên nâng cấp?',
        excerpt: 'So sánh hiệu năng RTX 5060 và RTX 4060 trong các tựa game phổ biến...',
        content: 'RTX 5060 mang lại mức tăng hiệu năng khoảng 15-20% so với RTX 4060 ở độ phân giải 1440p nhờ kiến trúc nhân mới và băng thông bộ nhớ được cải thiện.\n\nVới các tựa game AAA mới, RTX 5060 cho khung hình ổn định hơn đáng kể khi bật ray tracing, trong khi RTX 4060 vẫn là lựa chọn hợp lý cho người dùng chơi ở độ phân giải 1080p với ngân sách hạn chế.\n\nNếu bạn đang dùng RTX 3060 hoặc thấp hơn, RTX 5060 là lựa chọn đáng cân nhắc. Nếu đã có RTX 4060, mức chênh lệch hiệu năng chưa đủ hấp dẫn để nâng cấp ngay.',
        imageUrl: 'https://images.unsplash.com/photo-1591799264318-7e6ef8ddb7ea?w=800&auto=format&fit=crop&q=80', slug: 'rtx-5060-vs-4060', date: '28/06/2026', category: 'Đánh giá',
      },
      {
        id: 2, title: 'Hướng dẫn build PC Gaming dưới 30 triệu',
        excerpt: 'Cấu hình PC Gaming tối ưu với ngân sách 30 triệu đồng...',
        content: 'Với ngân sách 30 triệu, bạn hoàn toàn có thể sở hữu một dàn PC gaming chiến tốt hầu hết tựa game ở độ phân giải 1440p.\n\nGợi ý cấu hình: CPU Intel Core i5 hoặc AMD Ryzen 5 thế hệ mới, GPU RTX 4060/5060, 16-32GB RAM DDR5, SSD NVMe 512GB-1TB, nguồn 650W 80+ Bronze trở lên.\n\nƯu tiên phân bổ ngân sách nhiều hơn cho GPU nếu mục tiêu chính là chơi game, vì đây là linh kiện ảnh hưởng trực tiếp đến khung hình nhất.',
        imageUrl: 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?w=800&auto=format&fit=crop&q=80', slug: 'build-pc-duoi-30tr', date: '27/06/2026', category: 'Hướng dẫn',
      },
      {
        id: 3, title: 'Top Laptop Gaming đáng mua nhất 2026',
        excerpt: 'Danh sách những mẫu laptop gaming tốt nhất ở từng phân khúc...',
        content: 'Phân khúc phổ thông (dưới 25 triệu): các mẫu trang bị RTX 4050/5050 là lựa chọn cân bằng giữa hiệu năng và giá thành.\n\nPhân khúc tầm trung (25-40 triệu): RTX 4060/4070 cho trải nghiệm chơi game 1440p mượt mà, phù hợp đa số game thủ.\n\nPhân khúc cao cấp (trên 40 triệu): RTX 4080/4090 hoặc dòng RTX 50 series mới nhất, dành cho người dùng cần hiệu năng đỉnh cao và làm nội dung sáng tạo.',
        imageUrl: 'https://images.unsplash.com/photo-1603302576837-37561b2e2302?w=800&auto=format&fit=crop&q=80', slug: 'top-laptop-gaming-2026', date: '25/06/2026', category: 'Danh sách',
      },
      {
        id: 4, title: 'Intel Core Ultra 9 285K: Review hiệu năng',
        excerpt: 'Đánh giá chi tiết về CPU Intel thế hệ mới nhất với kiến trúc Arrow Lake...',
        content: 'Intel Core Ultra 9 285K sử dụng kiến trúc Arrow Lake hoàn toàn mới, cải thiện đáng kể hiệu suất trên mỗi watt so với thế hệ Raptor Lake trước đó.\n\nTrong các bài test đa nhân, hiệu năng render và biên dịch của 285K vượt trội nhờ số nhân/luồng tăng và bộ nhớ đệm lớn hơn.\n\nVề chơi game, mức chênh lệch so với thế hệ trước không quá lớn, nhưng mức tiêu thụ điện năng và nhiệt độ được kiểm soát tốt hơn rõ rệt.',
        imageUrl: 'https://images.unsplash.com/photo-1555680202-c86f0e12f086?w=800&auto=format&fit=crop&q=80', slug: 'intel-ultra-9-285k-review', date: '22/06/2026', category: 'Đánh giá',
      },
      {
        id: 5, title: 'SSD NVMe Gen5 có thực sự đáng nâng cấp?',
        excerpt: 'Tốc độ đọc/ghi vượt trội nhưng liệu có tạo khác biệt trong thực tế?...',
        content: 'SSD NVMe Gen5 đạt tốc độ đọc/ghi lên tới 10-14GB/s, gấp đôi so với Gen4, nhưng phần lớn tác vụ hàng ngày như chơi game hay mở ứng dụng không tận dụng hết băng thông này.\n\nGen5 phát huy tác dụng rõ nhất với các tác vụ dựng phim 8K, xử lý dữ liệu lớn hoặc làm việc với file game thế hệ mới có dung lượng cực lớn.\n\nVới đa số người dùng phổ thông, SSD NVMe Gen4 vẫn là lựa chọn cân bằng chi phí-hiệu năng tốt hơn ở thời điểm hiện tại.',
        imageUrl: 'https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?w=800&auto=format&fit=crop&q=80', slug: 'ssd-nvme-gen5-co-dang-nang-cap', date: '18/06/2026', category: 'Đánh giá',
      },
      {
        id: 6, title: 'Cách chọn màn hình chơi game phù hợp',
        excerpt: 'Tần số quét, độ phân giải hay tấm nền — nên ưu tiên thông số nào?...',
        content: 'Với game thủ eSports (FPS, MOBA), tần số quét cao (165Hz-240Hz) và thời gian phản hồi thấp quan trọng hơn độ phân giải.\n\nVới game thủ ưa trải nghiệm đồ họa (AAA, nhập vai), độ phân giải 1440p/4K và tấm nền OLED/IPS cho màu sắc trung thực sẽ mang lại trải nghiệm tốt hơn.\n\nNgoài ra cần cân nhắc khả năng đáp ứng của GPU hiện có — màn hình tần số quét cao chỉ phát huy hiệu quả khi GPU đủ mạnh để đạt khung hình tương ứng.',
        imageUrl: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=800&auto=format&fit=crop&q=80', slug: 'cach-chon-man-hinh-choi-game', date: '15/06/2026', category: 'Hướng dẫn',
      },
    ];
  }

  getCategories(): Observable<typeof MOCK_CATEGORIES> {
    return this.http.get<ApiEnvelope<RawCategory[]> | RawCategory[]>(ApiEndpoints.catalog.categories).pipe(
      map(res => {
        const list: RawCategory[] = Array.isArray(res) ? res : (res?.data ?? []);
        if (list.length > 0) {
          const mapped = list.map((c) => ({
            id: c.id,
            name: c.name,
            slug: c.slug,
            icon: 'laptop',
            productCount: 10,
            children: c.children || [],
          })) as unknown as typeof MOCK_CATEGORIES;
          this.categories = mapped;
          return mapped;
        }
        return this.categories;
      }),
      catchError(() => of(this.categories))
    );
  }

  getBrands(): Observable<typeof MOCK_BRANDS> {
    return this.http.get<ApiEnvelope<RawBrand[]> | RawBrand[]>(ApiEndpoints.catalog.brands).pipe(
      map(res => {
        const list: RawBrand[] = Array.isArray(res) ? res : (res?.data ?? []);
        if (list.length > 0) {
          const mapped = list.map((b) => ({
            id: b.id,
            name: b.name,
            slug: b.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
            logo: b.logoUrl || '',
            productCount: 5,
          })) as unknown as typeof MOCK_BRANDS;
          this.brands = mapped;
          return mapped;
        }
        return this.brands;
      }),
      catchError(() => of(this.brands))
    );
  }

  getProducts(params?: Record<string, string>, specFilters?: Record<string, string[]>): Observable<ResponsePage<Sku>> {
    void specFilters;
    let httpParams = new HttpParams();
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v) httpParams = httpParams.set(k, v);
      }
    }
    return this.http.get<ApiEnvelope<RawSku[]> | RawSku[]>(ApiEndpoints.catalog.skus, { params: httpParams }).pipe(
      map(res => {
        const rawList: RawSku[] = Array.isArray(res)
          ? res
          : (res?.content ?? (Array.isArray(res?.data) ? res.data : []));
        if (rawList.length > 0) {
          const mapped: Sku[] = rawList.map((raw) => {
            const images = this.sanitizeImages(raw.imageUrls ?? [], raw.primaryImageUrl, raw.categoryName, raw.id || 1);
            const { specs, specChips } = this.extractSpecs(raw.specs);
            return {
              id: raw.id,
              name: raw.name,
              slug: raw.slug || (raw.name ? raw.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') : String(raw.id)),
              price: Number(raw.price || 0),
              originalPrice: raw.originalPrice ? Number(raw.originalPrice) : undefined,
              imageUrls: images,
              brandName: raw.brandName || 'ASUS',
              status: raw.status || 'ACTIVE',
              soldCount: raw.soldCount || 0,
              categoryName: raw.categoryName || 'pc',
              specs,
              specChips,
              description: raw.description,
              stockAvailable: raw.stockAvailable ?? 10,
              rating: raw.rating ?? 5.0,
              reviewCount: raw.reviewCount ?? 1,
            };
          });
          const env = !Array.isArray(res) ? res : undefined;
          const totalElements = env?.totalElements ?? mapped.length;
          const pageSize = env?.size ?? mapped.length;
          const pageNumber = env?.number ?? 1;
          return {
            content: mapped,
            pagination: { pageNumber, pageSize, totalElements }
          };
        }
        return { content: [], pagination: { pageNumber: 0, pageSize: 20, totalElements: 0 } };
      }),
      catchError(() => of({ content: [], pagination: { pageNumber: 0, pageSize: 20, totalElements: 0 } }))
    );
  }

  getProductsFeed(
    params?: Record<string, string>,
    specFilters?: Record<string, string[]>,
    after?: string | null,
    limit = 12
  ): Observable<CursorResult<Sku>> {
    void specFilters;
    let httpParams = new HttpParams();
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v) httpParams = httpParams.set(k, v);
      }
    }
    if (after) {
      httpParams = httpParams.set('after', after);
      httpParams = httpParams.set('cursor', after);
    }
    httpParams = httpParams.set('limit', String(limit));
    httpParams = httpParams.set('size', String(limit));

    type FeedPayload = ApiEnvelope<RawSku[] | ApiEnvelope<RawSku[]>> | RawSku[];
    return this.http.get<FeedPayload>(ApiEndpoints.catalog.skusFeed, { params: httpParams }).pipe(
      catchError(() => this.http.get<FeedPayload>(ApiEndpoints.catalog.skus, { params: httpParams })),
      map(res => {
        const payload = !Array.isArray(res) && res?.data && !Array.isArray(res.data) ? res.data : res;
        const rawList: RawSku[] = Array.isArray(payload)
          ? payload
          : (Array.isArray(payload?.data)
              ? payload.data
              : (Array.isArray(payload?.items)
                  ? payload.items
                  : (Array.isArray(payload?.content) ? payload.content : [])));
        if (rawList.length > 0) {
          const mapped: Sku[] = rawList.map((raw) => {
            const images = this.sanitizeImages(raw.imageUrls ?? [], raw.primaryImageUrl, raw.categoryName, raw.id || 1);
            const { specs, specChips } = this.extractSpecs(raw.specs);
            return {
              id: raw.id,
              name: raw.name,
              slug: raw.slug || (raw.name ? raw.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') : String(raw.id)),
              price: Number(raw.price || 0),
              originalPrice: raw.originalPrice ? Number(raw.originalPrice) : undefined,
              imageUrls: images,
              brandName: raw.brandName || 'ASUS',
              status: raw.status || 'ACTIVE',
              soldCount: raw.soldCount || 0,
              categoryName: raw.categoryName || 'pc',
              specs,
              specChips,
              description: raw.description,
              stockAvailable: raw.stockAvailable ?? 10,
              rating: raw.rating ?? 5.0,
              reviewCount: raw.reviewCount ?? 1,
            };
          });
          const nextCursor = (!Array.isArray(payload) ? payload?.nextCursor : undefined) ?? (mapped.length >= limit ? String(mapped[mapped.length - 1].id) : null);
          const hasMore = (!Array.isArray(payload) ? (payload?.hasMore ?? payload?.hasNext) : undefined) ?? (nextCursor != null);
          return {
            data: mapped,
            nextCursor,
            hasMore
          };
        }
        return { data: [], nextCursor: null, hasMore: false };
      }),
      catchError(() => of({ data: [], nextCursor: null, hasMore: false }))
    );
  }

  getProductsCursor(
    params?: Record<string, string>,
    specFilters?: Record<string, string[]>,
    cursor?: number | string | null,
    size = 20
  ): Observable<CursorPage<Sku>> {
    return this.getProductsFeed(params, specFilters, cursor ? String(cursor) : null, size).pipe(
      map(res => ({
        items: res.data,
        nextCursor: res.nextCursor,
        hasNext: res.hasMore,
        totalElements: res.data.length
      }))
    );
  }

  sanitizeImages(rawImages: unknown[], primaryUrl?: string, category?: string, id = 1): string[] {
    const pool = CATEGORY_IMAGES[category || ''] || CATEGORY_IMAGES['linh-kien'];
    const inputList = Array.isArray(rawImages) && rawImages.length > 0
      ? rawImages
      : primaryUrl ? [primaryUrl] : [];

    const cleaned = inputList
      .filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
      .map((u) => {
        let trimmed = u.trim();
        if (trimmed.startsWith('//')) {
          trimmed = 'https:' + trimmed;
        }
        if (
          trimmed.includes('file.hstatic.net') ||
          (!trimmed.startsWith('http://') && !trimmed.startsWith('https://') && !trimmed.startsWith('data:'))
        ) {
          return '';
        }
        return trimmed;
      })
      .filter((u) => u.length > 0);

    if (cleaned.length > 0) {
      return cleaned;
    }
    const offset = Math.abs(id) % pool.length;
    return [pool[offset], pool[(offset + 1) % pool.length], pool[(offset + 2) % pool.length]];
  }

  private extractSpecs(rawSpecs: unknown): { specs: Record<string, string>; specChips: SpecChip[] } {
    const result: Record<string, string> = {};
    if (rawSpecs && typeof rawSpecs === 'object') {
      const rec = rawSpecs as Record<string, unknown>;
      const source = rec['raw'] && typeof rec['raw'] === 'object' ? (rec['raw'] as Record<string, unknown>) : rec;
      for (const [k, v] of Object.entries(source)) {
        if (v != null && typeof v !== 'object') {
          result[k] = String(v);
        }
      }
      if (rec['facets'] && typeof rec['facets'] === 'object') {
        for (const [k, v] of Object.entries(rec['facets'] as Record<string, unknown>)) {
          if (!result[k] && v != null && typeof v !== 'object') {
            result[k] = String(v);
          }
        }
      }
    }
    const specChips: SpecChip[] = Object.entries(result)
      .slice(0, 6)
      .map(([label, value]) => ({ label, value, icon: 'sparkles' }));

    return { specs: result, specChips };
  }

  private mapRawToSku(raw: RawSku, fallbackSlug: string): Sku {
    const images = this.sanitizeImages(raw.imageUrls ?? [], raw.primaryImageUrl, raw.categoryName, raw.id || 1);
    const { specs, specChips } = this.extractSpecs(raw.specs);

    let desc = raw.description;
    if (!desc || desc.trim().length === 0) {
      desc = `${raw.name} — Sản phẩm chính hãng phân phối tại hệ thống DAWN PC Retail. Được bảo hành chính hãng ${raw.warrantyMonths || 24} tháng, kiểm tra kỹ lưỡng trước khi xuất kho. Hỗ trợ 1 đổi 1 trong 30 ngày nếu phát sinh lỗi nhà sản xuất.`;
    }

    return {
      id: raw.id,
      name: raw.name,
      slug: raw.slug || fallbackSlug,
      price: Number(raw.price || 0),
      originalPrice: raw.originalPrice || raw.compareAtPrice ? Number(raw.originalPrice || raw.compareAtPrice) : undefined,
      imageUrls: images,
      brandName: raw.brandName || 'ASUS',
      status: raw.status || 'ACTIVE',
      soldCount: raw.soldCount || 0,
      categoryName: raw.categoryName || 'pc',
      specs,
      specChips: specChips.length > 0 ? specChips : (raw.specChips || []),
      description: desc,
      stockAvailable: raw.stockAvailable ?? 10,
      rating: raw.rating ?? 5.0,
      reviewCount: raw.reviewCount ?? 1,
    };
  }

  getProduct(slug: string): Observable<Sku | null> {
    const isNum = /^\d+$/.test(slug);
    if (isNum) {
      return this.http.get<ApiEnvelope<RawSku> | RawSku>(ApiEndpoints.catalog.skuDetail(Number(slug))).pipe(
        map((res) => {
          const raw = res && 'data' in res && res.data ? res.data : (res as RawSku);
          if (!raw || !raw.id) return null;
          return this.mapRawToSku(raw, slug);
        }),
        catchError(() => of(null))
      );
    }
    return this.http.get<ApiEnvelope<RawSku> | RawSku>(ApiEndpoints.catalog.skuDetailBySlug(slug)).pipe(
      map((res) => {
        const raw = res && 'data' in res && res.data ? res.data : (res as RawSku);
        if (!raw || !raw.id) return null;
        return this.mapRawToSku(raw, slug);
      }),
      catchError(() => of(null))
    );
  }

  getRelatedProducts(slug: string): Observable<Sku[]> {
    return this.getProductsFeed(undefined, undefined, null, 4).pipe(
      map(res => res.data.filter(p => p.slug !== slug).slice(0, 4)),
      catchError(() => of([]))
    );
  }

  getReviews(): Observable<Review[]> {
    return of([]);
  }

  getSpecFilterOptions(_category?: string): { label: string; values: string[] }[] {
    void _category;
    return [
      { label: 'Thương hiệu', values: ['ASUS', 'ACER', 'GIGABYTE', 'MSI', 'DELL', 'HP', 'LENOVO'] },
      { label: 'Bảo hành', values: ['12 tháng', '24 tháng', '36 tháng'] },
    ];
  }

  getProductsByCategory(_category: string, _limit = 8): Sku[] {
    void _category;
    void _limit;
    return [];
  }

  getSectionProducts(_subNavSlug?: string, _limit = 10): Sku[] {
    void _subNavSlug;
    void _limit;
    return [];
  }

  getOrders(): Observable<{ content: Order[] }> {
    return of({ content: [] }).pipe(delay(100));
  }
}

interface Order {
  id: number; createdAt: string; totalAmount: number; paymentStatus: string;
  subOrders: { id: number; status: string; fulfillmentType: string; subtotal: number; shippingFee: number; discountAmount: number; finalAmount: number; items: { skuId: number; name: string; imageUrl: string; quantity: number; unitPrice: number; id: number }[] }[];
}
