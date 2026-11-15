export interface MegaMenuSubColumn {
  title: string;
  items: { label: string; link: string; queryParams?: Record<string, string>; isHot?: boolean }[];
}

export interface CategoryMegaMenuData {
  categorySlug: string;
  columns: MegaMenuSubColumn[];
  promoBanner?: {
    title: string;
    subtitle: string;
    imageUrl: string;
    link: string;
  };
}

export const CATEGORY_MEGA_MENUS: Record<string, CategoryMegaMenuData> = {
  'laptop': {
    categorySlug: 'laptop',
    columns: [
      {
        title: 'Thương hiệu hàng đầu',
        items: [
          { label: 'Laptop ASUS', link: '/products', queryParams: { category: 'laptop', brand: 'asus' } },
          { label: 'Laptop ACER', link: '/products', queryParams: { category: 'laptop', brand: 'acer' } },
          { label: 'Laptop MSI', link: '/products', queryParams: { category: 'laptop', brand: 'msi' } },
          { label: 'Laptop LENOVO', link: '/products', queryParams: { category: 'laptop', brand: 'lenovo' }, isHot: true },
          { label: 'Laptop DELL', link: '/products', queryParams: { category: 'laptop', brand: 'dell' } },
          { label: 'Laptop HP', link: '/products', queryParams: { category: 'laptop', brand: 'hp' } },
        ],
      },
      {
        title: 'Phân khúc giá',
        items: [
          { label: 'Dưới 15 triệu', link: '/products', queryParams: { category: 'laptop', maxPrice: '15000000' } },
          { label: 'Từ 15 - 20 triệu', link: '/products', queryParams: { category: 'laptop', minPrice: '15000000', maxPrice: '20000000' }, isHot: true },
          { label: 'Từ 20 - 30 triệu', link: '/products', queryParams: { category: 'laptop', minPrice: '20000000', maxPrice: '30000000' } },
          { label: 'Trên 30 triệu cao cấp', link: '/products', queryParams: { category: 'laptop', minPrice: '30000000' } },
        ],
      },
      {
        title: 'Nhu cầu sử dụng',
        items: [
          { label: 'Học tập - Văn phòng', link: '/products', queryParams: { category: 'laptop' } },
          { label: 'Mỏng nhẹ cao cấp', link: '/products', queryParams: { category: 'laptop' }, isHot: true },
          { label: 'Đồ họa - Kỹ thuật', link: '/products', queryParams: { category: 'laptop' } },
          { label: 'Doanh nhân sang trọng', link: '/products', queryParams: { category: 'laptop' } },
        ],
      },
    ],
    promoBanner: {
      title: 'LAPTOP VĂN PHÒNG MỚI',
      subtitle: 'Tặng túi chống sốc cao cấp',
      imageUrl: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=500&auto=format&fit=crop&q=80',
      link: '/products?category=laptop',
    },
  },
  'laptop-gaming': {
    categorySlug: 'laptop-gaming',
    columns: [
      {
        title: 'Dòng Gaming nổi bật',
        items: [
          { label: 'ASUS ROG / TUF Gaming', link: '/products', queryParams: { category: 'laptop-gaming', brand: 'asus' }, isHot: true },
          { label: 'ACER Predator / Nitro', link: '/products', queryParams: { category: 'laptop-gaming', brand: 'acer' }, isHot: true },
          { label: 'MSI Gaming Series', link: '/products', queryParams: { category: 'laptop-gaming', brand: 'msi' } },
          { label: 'LENOVO Legion / LOQ', link: '/products', queryParams: { category: 'laptop-gaming', brand: 'lenovo' } },
          { label: 'GIGABYTE Aorus / G5', link: '/products', queryParams: { category: 'laptop-gaming', brand: 'gigabyte' } },
        ],
      },
      {
        title: 'Card đồ họa (VGA)',
        items: [
          { label: 'GeForce RTX 4050', link: '/products', queryParams: { category: 'laptop-gaming', q: 'RTX 4050' } },
          { label: 'GeForce RTX 4060', link: '/products', queryParams: { category: 'laptop-gaming', q: 'RTX 4060' }, isHot: true },
          { label: 'GeForce RTX 4070', link: '/products', queryParams: { category: 'laptop-gaming', q: 'RTX 4070' } },
          { label: 'GeForce RTX 4080 / 4090', link: '/products', queryParams: { category: 'laptop-gaming', q: 'RTX 4080' } },
        ],
      },
      {
        title: 'Mức ngân sách',
        items: [
          { label: 'Từ 18 - 25 triệu', link: '/products', queryParams: { category: 'laptop-gaming', minPrice: '18000000', maxPrice: '25000000' } },
          { label: 'Từ 25 - 35 triệu', link: '/products', queryParams: { category: 'laptop-gaming', minPrice: '25000000', maxPrice: '35000000' }, isHot: true },
          { label: 'Trên 35 triệu Hardcore', link: '/products', queryParams: { category: 'laptop-gaming', minPrice: '35000000' } },
        ],
      },
    ],
    promoBanner: {
      title: 'ACER PREDATOR 2026',
      subtitle: 'Màn hình 240Hz, RTX 4070',
      imageUrl: 'https://images.unsplash.com/photo-1603302576837-37561b2e2302?w=500&auto=format&fit=crop&q=80',
      link: '/products?category=laptop-gaming&brand=acer',
    },
  },
  'pc': {
    categorySlug: 'pc',
    columns: [
      {
        title: 'PC DAWN Theo CPU',
        items: [
          { label: 'PC DAWN Intel Core i3', link: '/products', queryParams: { category: 'pc', q: 'i3' } },
          { label: 'PC DAWN Intel Core i5', link: '/products', queryParams: { category: 'pc', q: 'i5' }, isHot: true },
          { label: 'PC DAWN Intel Core i7', link: '/products', queryParams: { category: 'pc', q: 'i7' } },
          { label: 'PC DAWN Intel Core i9', link: '/products', queryParams: { category: 'pc', q: 'i9' }, isHot: true },
          { label: 'PC DAWN AMD Ryzen 5', link: '/products', queryParams: { category: 'pc', q: 'Ryzen 5' } },
          { label: 'PC DAWN AMD Ryzen 7', link: '/products', queryParams: { category: 'pc', q: 'Ryzen 7' } },
        ],
      },
      {
        title: 'Nhu cầu chiến Game & Đồ họa',
        items: [
          { label: 'PC Gaming Esport (LOL, FO4, Valorant)', link: '/products', queryParams: { category: 'pc' } },
          { label: 'PC AAA Ray Tracing 2K/4K', link: '/products', queryParams: { category: 'pc' }, isHot: true },
          { label: 'PC Thiết kế 2D / Edit Video', link: '/products', queryParams: { category: 'pc' } },
          { label: 'PC Render 3D / Kiến trúc V-Ray', link: '/products', queryParams: { category: 'pc' } },
        ],
      },
      {
        title: 'Tự cấu hình & Dịch vụ',
        items: [
          { label: 'Xây dựng cấu hình PC tự chọn', link: '/pc-builder/custom', isHot: true },
          { label: 'Cấu hình mẫu tối ưu sẵn', link: '/pc-builder/templates' },
          { label: 'Gói bảo hành vàng tận nơi 24/7', link: '/dich-vu' },
        ],
      },
    ],
    promoBanner: {
      title: 'BUILD PC ULTRA 9',
      subtitle: 'Tặng tản nước AIO 360',
      imageUrl: 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?w=500&auto=format&fit=crop&q=80',
      link: '/pc-builder/custom',
    },
  },
  'linh-kien': {
    categorySlug: 'linh-kien',
    columns: [
      {
        title: 'Bộ vi xử lý (CPU)',
        items: [
          { label: 'CPU Intel Core Ultra / Gen 14', link: '/products', queryParams: { category: 'linh-kien', q: 'Intel' }, isHot: true },
          { label: 'CPU AMD Ryzen 9000 / 7000', link: '/products', queryParams: { category: 'linh-kien', q: 'AMD' } },
        ],
      },
      {
        title: 'Bo mạch chủ (Mainboard)',
        items: [
          { label: 'Bo mạch chủ Intel (Z790 / B760)', link: '/products', queryParams: { category: 'linh-kien', q: 'Mainboard' }, isHot: true },
          { label: 'Bo mạch chủ AMD (X670 / B650)', link: '/products', queryParams: { category: 'linh-kien', q: 'Mainboard AMD' } },
        ],
      },
      {
        title: 'Card màn hình (VGA)',
        items: [
          { label: 'GeForce RTX 4060 / 4060 Ti', link: '/products', queryParams: { category: 'linh-kien', q: 'RTX 4060' }, isHot: true },
          { label: 'GeForce RTX 4070 Super / 4080', link: '/products', queryParams: { category: 'linh-kien', q: 'RTX 4070' } },
          { label: 'Radeon RX 7800 XT / 7900 XTX', link: '/products', queryParams: { category: 'linh-kien', q: 'Radeon' } },
        ],
      },
    ],
    promoBanner: {
      title: 'RTX 40 SERIES GIÁ SỐC',
      subtitle: 'Bảo hành chính hãng 36T',
      imageUrl: 'https://images.unsplash.com/photo-1591799264318-7e6ef8ddb7ea?w=500&auto=format&fit=crop&q=80',
      link: '/products?category=linh-kien',
    },
  },
  'man-hinh': {
    categorySlug: 'man-hinh',
    columns: [
      {
        title: 'Tần số quét (Hz)',
        items: [
          { label: 'Màn hình 100Hz - 144Hz', link: '/products', queryParams: { category: 'man-hinh', q: '144Hz' } },
          { label: 'Màn hình 165Hz - 180Hz', link: '/products', queryParams: { category: 'man-hinh', q: '180Hz' }, isHot: true },
          { label: 'Màn hình 240Hz - 360Hz Esport', link: '/products', queryParams: { category: 'man-hinh', q: '240Hz' }, isHot: true },
        ],
      },
      {
        title: 'Kích thước & Độ phân giải',
        items: [
          { label: 'Màn hình 24 inch FHD', link: '/products', queryParams: { category: 'man-hinh', q: '24' } },
          { label: 'Màn hình 27 inch 2K QHD', link: '/products', queryParams: { category: 'man-hinh', q: '27' }, isHot: true },
          { label: 'Màn hình 32 - 34 inch Cong Ultrawide', link: '/products', queryParams: { category: 'man-hinh', q: '34' } },
        ],
      },
      {
        title: 'Công nghệ tấm nền',
        items: [
          { label: 'Tấm nền Fast IPS chuẩn màu', link: '/products', queryParams: { category: 'man-hinh', q: 'IPS' } },
          { label: 'Tấm nền OLED / QD-OLED đỉnh cao', link: '/products', queryParams: { category: 'man-hinh', q: 'OLED' }, isHot: true },
        ],
      },
    ],
    promoBanner: {
      title: 'MÀN HÌNH OLED 240HZ',
      subtitle: 'Thời gian đáp ứng 0.03ms',
      imageUrl: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=500&auto=format&fit=crop&q=80',
      link: '/products?category=man-hinh',
    },
  },
  'ban-phim': {
    categorySlug: 'ban-phim',
    columns: [
      {
        title: 'Kiểu kết nối',
        items: [
          { label: 'Bàn phím cơ không dây (Bluetooth / 2.4G)', link: '/products', queryParams: { category: 'ban-phim', q: 'Wireless' }, isHot: true },
          { label: 'Bàn phím cơ có dây Type-C', link: '/products', queryParams: { category: 'ban-phim' } },
        ],
      },
      {
        title: 'Layout & Kích thước',
        items: [
          { label: 'Fullsize 104/108 phím', link: '/products', queryParams: { category: 'ban-phim' } },
          { label: 'Tenkeyless (TKL 87 phím)', link: '/products', queryParams: { category: 'ban-phim' }, isHot: true },
          { label: 'Compact 75% / 65% nhỏ gọn', link: '/products', queryParams: { category: 'ban-phim' } },
        ],
      },
      {
        title: 'Thương hiệu phổ biến',
        items: [
          { label: 'Logitech G', link: '/products', queryParams: { category: 'ban-phim', brand: 'logitech' } },
          { label: 'Akko / MonsGeek', link: '/products', queryParams: { category: 'ban-phim' }, isHot: true },
          { label: 'Corsair / Razer', link: '/products', queryParams: { category: 'ban-phim' } },
        ],
      },
    ],
  },
  'chuot': {
    categorySlug: 'chuot',
    columns: [
      {
        title: 'Loại chuột',
        items: [
          { label: 'Chuột chơi game không dây siêu nhẹ', link: '/products', queryParams: { category: 'chuot', q: 'Wireless' }, isHot: true },
          { label: 'Chuột công thái học văn phòng', link: '/products', queryParams: { category: 'chuot' } },
        ],
      },
      {
        title: 'Thương hiệu hàng đầu',
        items: [
          { label: 'Logitech G Pro Series', link: '/products', queryParams: { category: 'chuot', brand: 'logitech' }, isHot: true },
          { label: 'Razer DeathAdder / Viper', link: '/products', queryParams: { category: 'chuot' } },
          { label: 'Pulsar / Lamzu / Ninjutso', link: '/products', queryParams: { category: 'chuot' }, isHot: true },
        ],
      },
    ],
  },
  'tai-nghe': {
    categorySlug: 'tai-nghe',
    columns: [
      {
        title: 'Kiểu tai nghe',
        items: [
          { label: 'Tai nghe Gaming chụp tai (Over-ear)', link: '/products', queryParams: { category: 'tai-nghe-gaming', q: 'Over-ear' }, isHot: true },
          { label: 'Tai nghe Gaming không dây (Wireless)', link: '/products', queryParams: { category: 'tai-nghe-gaming', q: 'Wireless' }, isHot: true },
          { label: 'Tai nghe In-ear / Earbuds gaming', link: '/products', queryParams: { category: 'tai-nghe-gaming', q: 'In-ear' } },
          { label: 'Tai nghe True Wireless (TWS)', link: '/products', queryParams: { category: 'tai-nghe-gaming', q: 'True Wireless' } },
          { label: 'Tai nghe Audio chuyên nghe nhạc', link: '/products', queryParams: { category: 'tai-nghe-audio' } },
          { label: 'Giá treo tai nghe & Phụ kiện', link: '/products', queryParams: { category: 'phu-kien-gear', q: 'Tai nghe' } },
        ],
      },
      {
        title: 'Thương hiệu nổi tiếng',
        items: [
          { label: 'Tai nghe Logitech G', link: '/products', queryParams: { category: 'tai-nghe-gaming', brand: 'logitech' }, isHot: true },
          { label: 'Tai nghe Razer', link: '/products', queryParams: { category: 'tai-nghe-gaming', brand: 'razer' }, isHot: true },
          { label: 'Tai nghe SteelSeries Arctis', link: '/products', queryParams: { category: 'tai-nghe-gaming', brand: 'steelseries' } },
          { label: 'Tai nghe Corsair Void / HS', link: '/products', queryParams: { category: 'tai-nghe-gaming', brand: 'corsair' } },
          { label: 'Tai nghe HyperX Cloud', link: '/products', queryParams: { category: 'tai-nghe-gaming', brand: 'hyperx' } },
          { label: 'Tai nghe Sony / JBL Audio', link: '/products', queryParams: { category: 'tai-nghe-audio' } },
        ],
      },
      {
        title: 'Khoảng giá',
        items: [
          { label: 'Dưới 500 nghìn', link: '/products', queryParams: { category: 'tai-nghe-gaming', maxPrice: '500000' } },
          { label: 'Từ 500k - 1.5 triệu', link: '/products', queryParams: { category: 'tai-nghe-gaming', minPrice: '500000', maxPrice: '1500000' }, isHot: true },
          { label: 'Từ 1.5 - 3 triệu', link: '/products', queryParams: { category: 'tai-nghe-gaming', minPrice: '1500000', maxPrice: '3000000' } },
          { label: 'Trên 3 triệu Hi-End', link: '/products', queryParams: { category: 'tai-nghe-gaming', minPrice: '3000000' } },
        ],
      },
    ],
    promoBanner: {
      title: 'TAI NGHE GAMING KHÔNG DÂY',
      subtitle: 'Âm thanh vòm 7.1, mic lọc ồn AI',
      imageUrl: 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=500&auto=format&fit=crop&q=80',
      link: '/products?category=tai-nghe-gaming',
    },
  },
  'case-nguon-tan': {
    categorySlug: 'case-nguon-tan',
    columns: [
      {
        title: 'Vỏ máy tính (Case)',
        items: [
          { label: 'Vỏ Case Bể cá Panoramic', link: '/products', queryParams: { category: 'vo-may-tinh-case', q: 'Bể cá' }, isHot: true },
          { label: 'Vỏ Case Mid Tower tiêu chuẩn', link: '/products', queryParams: { category: 'vo-may-tinh-case' } },
          { label: 'Vỏ Case Mini ITX siêu nhỏ gọn', link: '/products', queryParams: { category: 'vo-may-tinh-case', q: 'ITX' } },
        ],
      },
      {
        title: 'Nguồn máy tính (PSU)',
        items: [
          { label: 'Nguồn 550W - 650W Phổ thông', link: '/products', queryParams: { category: 'nguon-may-tinh-psu', maxPrice: '2000000' } },
          { label: 'Nguồn 750W - 850W Chuẩn Gold', link: '/products', queryParams: { category: 'nguon-may-tinh-psu', minPrice: '2000000', maxPrice: '4000000' }, isHot: true },
          { label: 'Nguồn 1000W+ PCIe 5.0 ATX 3.0', link: '/products', queryParams: { category: 'nguon-may-tinh-psu', minPrice: '4000000' } },
        ],
      },
      {
        title: 'Tản nhiệt & Quạt',
        items: [
          { label: 'Tản nhiệt nước AIO 240 / 360mm', link: '/products', queryParams: { category: 'tan-nhiet-khi-aio' }, isHot: true },
          { label: 'Tản nhiệt khí Dual Tower', link: '/products', queryParams: { category: 'tan-nhiet' } },
          { label: 'Quạt tản nhiệt RGB / ARGB Hub', link: '/products', queryParams: { category: 'quat-may-tinh' } },
        ],
      },
    ],
    promoBanner: {
      title: 'TẢN NHIỆT NƯỚC AIO 360',
      subtitle: 'Màn hình LCD hiển thị nhiệt độ',
      imageUrl: 'https://images.unsplash.com/photo-1587202372634-32705e3bf49c?w=500&auto=format&fit=crop&q=80',
      link: '/products?category=tan-nhiet',
    },
  },
  'o-cung-ram': {
    categorySlug: 'o-cung-ram',
    columns: [
      {
        title: 'Bộ nhớ RAM',
        items: [
          { label: 'RAM DDR5 Gaming cao cấp', link: '/products', queryParams: { category: 'ram', q: 'DDR5' }, isHot: true },
          { label: 'RAM DDR4 Phổ thông', link: '/products', queryParams: { category: 'ram', q: 'DDR4' } },
          { label: 'RAM Laptop SODIMM', link: '/products', queryParams: { category: 'ram-laptop' } },
          { label: 'Kit 32GB (16GBx2) RGB', link: '/products', queryParams: { category: 'ram', q: '32GB' }, isHot: true },
        ],
      },
      {
        title: 'Ổ cứng SSD',
        items: [
          { label: 'SSD M.2 NVMe PCIe 4.0 / 5.0', link: '/products', queryParams: { category: 'o-cung-ssd', q: 'NVMe' }, isHot: true },
          { label: 'SSD Dung lượng 1TB - 2TB', link: '/products', queryParams: { category: 'o-cung-ssd', q: '1TB' } },
          { label: 'SSD SATA III 2.5 inch', link: '/products', queryParams: { category: 'o-cung-ssd', q: 'SATA' } },
        ],
      },
      {
        title: 'Ổ cứng HDD & Thẻ nhớ',
        items: [
          { label: 'HDD 1TB - 4TB Lưu trữ dữ liệu', link: '/products', queryParams: { category: 'o-cung-hdd' } },
          { label: 'Thẻ nhớ MicroSD tốc độ cao', link: '/products', queryParams: { category: 'phu-kien-pc', q: 'Thẻ nhớ' } },
        ],
      },
    ],
    promoBanner: {
      title: 'SSD GEN 4 TỐC ĐỘ 7400MB/s',
      subtitle: 'Load game tức thì, tản nhiệt nhôm',
      imageUrl: 'https://images.unsplash.com/photo-1562976540-1502c2145186?w=500&auto=format&fit=crop&q=80',
      link: '/products?category=o-cung-ssd',
    },
  },
  'loa-micro-webcam': {
    categorySlug: 'loa-micro-webcam',
    columns: [
      {
        title: 'Loa vi tính',
        items: [
          { label: 'Loa Soundbar để bàn', link: '/products', queryParams: { category: 'loa', q: 'Soundbar' }, isHot: true },
          { label: 'Hệ thống loa 2.1 Bass trầm', link: '/products', queryParams: { category: 'loa', q: '2.1' } },
          { label: 'Loa Bluetooth Gaming di động', link: '/products', queryParams: { category: 'loa', q: 'Bluetooth' } },
        ],
      },
      {
        title: 'Microphone Streamer',
        items: [
          { label: 'Micro Thu âm USB Cardioid', link: '/products', queryParams: { category: 'microphone', q: 'USB' }, isHot: true },
          { label: 'Micro Condenser chuyên nghiệp', link: '/products', queryParams: { category: 'microphone' } },
        ],
      },
      {
        title: 'Webcam Livestream',
        items: [
          { label: 'Webcam Full HD 1080p 60fps', link: '/products', queryParams: { category: 'webcam', q: '1080p' }, isHot: true },
          { label: 'Webcam 4K Ultra HD AI Focus', link: '/products', queryParams: { category: 'webcam', q: '4K' } },
        ],
      },
    ],
    promoBanner: {
      title: 'COMBO LIVESTREAM & STREAMING',
      subtitle: 'Mic lọc ồn + Webcam 60fps góc rộng',
      imageUrl: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=500&auto=format&fit=crop&q=80',
      link: '/products?category=loa',
    },
  },
  'ghe-ban': {
    categorySlug: 'ghe-ban',
    columns: [
      {
        title: 'Ghế công thái học & Gaming',
        items: [
          { label: 'Ghế công thái học lưới thoáng khí', link: '/products', queryParams: { category: 'ghe-gaming', q: 'Ergonomic' }, isHot: true },
          { label: 'Ghế Gaming bọc da PU đệm đúc', link: '/products', queryParams: { category: 'ghe-gaming' } },
        ],
      },
      {
        title: 'Bàn gaming & Làm việc',
        items: [
          { label: 'Bàn nâng hạ tự động Smart Desk', link: '/products', queryParams: { category: 'ban-gaming', q: 'Nâng hạ' }, isHot: true },
          { label: 'Bàn Gaming chữ Z / K mặt carbon', link: '/products', queryParams: { category: 'ban-gaming' } },
        ],
      },
    ],
    promoBanner: {
      title: 'GHẾ CÔNG THÁI HỌC PRO',
      subtitle: 'Bảo vệ cột sống khi ngồi lâu',
      imageUrl: 'https://images.unsplash.com/photo-1598550476439-6847785fcea6?w=500&auto=format&fit=crop&q=80',
      link: '/products?category=ghe-gaming',
    },
  },
  'phan-mem-mang': {
    categorySlug: 'phan-mem-mang',
    columns: [
      {
        title: 'Thiết bị mạng Wi-Fi',
        items: [
          { label: 'Router Wi-Fi 6 / Wi-Fi 7 Gigabit', link: '/products', queryParams: { category: 'router' }, isHot: true },
          { label: 'Hệ thống Wi-Fi Mesh toàn nhà', link: '/products', queryParams: { category: 'thiet-bi-mang', q: 'Mesh' } },
          { label: 'Card Wi-Fi PCIe / USB cho PC', link: '/products', queryParams: { category: 'thiet-bi-mang' } },
        ],
      },
      {
        title: 'Phần mềm bản quyền',
        items: [
          { label: 'Windows 11 Home / Pro bản quyền', link: '/products', queryParams: { category: 'phan-mem', q: 'Windows' }, isHot: true },
          { label: 'Microsoft 365 Personal / Family', link: '/products', queryParams: { category: 'phan-mem', q: 'Office' } },
        ],
      },
    ],
    promoBanner: {
      title: 'ROUTER WIFI 6 GAMING',
      subtitle: 'Ping thấp cực độ, phủ sóng xuyên tường',
      imageUrl: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=500&auto=format&fit=crop&q=80',
      link: '/products?category=thiet-bi-mang',
    },
  },
  'handheld-console': {
    categorySlug: 'handheld-console',
    columns: [
      {
        title: 'Máy chơi game',
        items: [
          { label: 'Máy chơi game cầm tay Steam Deck / ROG Ally', link: '/products', queryParams: { category: 'may-choi-game-cam-tay' }, isHot: true },
          { label: 'Sony PlayStation 5 Slim', link: '/products', queryParams: { category: 'console-game', q: 'PS5' } },
          { label: 'Nintendo Switch OLED', link: '/products', queryParams: { category: 'console-game', q: 'Switch' } },
        ],
      },
      {
        title: 'Tay cầm chơi game (Gamepad)',
        items: [
          { label: 'Tay cầm Xbox Wireless Controller', link: '/products', queryParams: { category: 'tay-cam', q: 'Xbox' }, isHot: true },
          { label: 'Tay cầm Sony DualSense PS5', link: '/products', queryParams: { category: 'tay-cam', q: 'DualSense' } },
          { label: 'Tay cầm Hall Effect chống trôi', link: '/products', queryParams: { category: 'tay-cam' } },
        ],
      },
    ],
    promoBanner: {
      title: 'MÁY CHƠI GAME CẦM TAY',
      subtitle: 'Chiến game AAA mượt mà mọi lúc mọi nơi',
      imageUrl: 'https://images.unsplash.com/photo-1612287232252-0544f8f413fb?w=500&auto=format&fit=crop&q=80',
      link: '/products?category=may-choi-game-cam-tay',
    },
  },
  'phu-kien': {
    categorySlug: 'phu-kien',
    columns: [
      {
        title: 'Cáp kết nối & Củ sạc',
        items: [
          { label: 'Cáp HDMI 2.1 8K / DisplayPort 1.4', link: '/products', queryParams: { category: 'phu-kien-pc', q: 'HDMI' }, isHot: true },
          { label: 'Cáp Type-C Thunderbolt 4 100W', link: '/products', queryParams: { category: 'phu-kien-pc', q: 'Type-C' } },
          { label: 'Củ sạc nhanh GaN 65W - 100W', link: '/products', queryParams: { category: 'phu-kien-pc', q: 'GaN' } },
        ],
      },
      {
        title: 'Hub chuyển đổi & Box ổ cứng',
        items: [
          { label: 'Hub chuyển đổi USB-C Đa năng', link: '/products', queryParams: { category: 'phu-kien-pc', q: 'Hub' }, isHot: true },
          { label: 'Box ổ cứng di động SSD M.2 NVMe', link: '/products', queryParams: { category: 'phu-kien-pc', q: 'Box' } },
        ],
      },
    ],
    promoBanner: {
      title: 'HUB TYPE-C 8 IN 1 CHÍNH HÃNG',
      subtitle: 'Xuất màn hình 4K 60Hz, sạc PD 100W',
      imageUrl: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=500&auto=format&fit=crop&q=80',
      link: '/products?category=phu-kien-pc',
    },
  },
  'dich-vu': {
    categorySlug: 'dich-vu',
    columns: [
      {
        title: 'Dịch vụ kỹ thuật',
        items: [
          { label: 'Vệ sinh tra keo tản nhiệt PC / Laptop', link: '/warranty', isHot: true },
          { label: 'Cài đặt hệ điều hành và phần mềm', link: '/warranty' },
          { label: 'Nâng cấp linh kiện RAM / SSD lấy liền', link: '/warranty' },
        ],
      },
      {
        title: 'Chính sách & Bảo hành',
        items: [
          { label: 'Chính sách bảo hành 1 đổi 1 trong 30 ngày', link: '/warranty', isHot: true },
          { label: 'Dịch vụ bảo hành tận nơi theo yêu cầu', link: '/warranty' },
          { label: 'Chính sách trả góp 0% lãi suất', link: '/warranty' },
        ],
      },
    ],
    promoBanner: {
      title: 'VỆ SINH PC & LAPTOP CHUYÊN SÂU',
      subtitle: 'Giảm nhiệt độ tức thì, êm ái tối đa',
      imageUrl: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=500&auto=format&fit=crop&q=80',
      link: '/warranty',
    },
  },
};
