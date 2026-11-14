-- dawn-catalog: brands, categories, SKUs, builder templates, ratings, media

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE brand
(
    id         BIGSERIAL    PRIMARY KEY,
    name       VARCHAR(255) NOT NULL UNIQUE,
    logo_url   VARCHAR(255),
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

CREATE TABLE category
(
    id         BIGSERIAL    PRIMARY KEY,
    name       VARCHAR(255) NOT NULL,
    slug       VARCHAR(255) NOT NULL UNIQUE,
    parent_id  BIGINT       REFERENCES category (id),
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX idx_category_parent ON category (parent_id);

CREATE TABLE sku
(
    id               BIGSERIAL      PRIMARY KEY,
    sku_code         VARCHAR(100)   NOT NULL UNIQUE,
    group_id         VARCHAR(100),
    barcode          VARCHAR(50),
    name             VARCHAR(500)   NOT NULL,
    slug             VARCHAR(500)   NOT NULL UNIQUE,
    description      TEXT,
    brand_id         BIGINT         REFERENCES brand (id),
    category_id      BIGINT         NOT NULL REFERENCES category (id),
    product_type     VARCHAR(20)    NOT NULL DEFAULT 'PHYSICAL' CHECK (product_type IN ('PHYSICAL', 'SERVICE')),
    status           VARCHAR(20)    NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'HIDDEN', 'DISCONTINUED')),
    price            NUMERIC(14, 2) NOT NULL,
    cost_price       NUMERIC(14, 2),
    compare_at_price NUMERIC(14, 2),
    warranty_months  INT            DEFAULT 12,
    weight_grams     INT            DEFAULT 0,
    attributes       JSONB          NOT NULL DEFAULT '{}',
    specs            JSONB          NOT NULL DEFAULT '{}',
    image_urls       JSONB          NOT NULL DEFAULT '[]',
    created_at       TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    deleted_at       TIMESTAMPTZ
);
CREATE INDEX idx_sku_brand       ON sku (brand_id);
CREATE INDEX idx_sku_category    ON sku (category_id);
CREATE INDEX idx_sku_group_id    ON sku (group_id) WHERE deleted_at IS NULL AND status = 'ACTIVE';
CREATE INDEX idx_sku_barcode     ON sku (barcode) WHERE barcode IS NOT NULL;
CREATE INDEX idx_sku_status      ON sku (status) WHERE deleted_at IS NULL;
CREATE INDEX idx_sku_specs_gin   ON sku USING GIN (specs);
CREATE INDEX idx_sku_attrs_gin   ON sku USING GIN (attributes);
CREATE INDEX idx_sku_name_trgm   ON sku USING GIN (name gin_trgm_ops);
CREATE INDEX idx_sku_lower_name_trgm ON sku USING GIN (lower(name) gin_trgm_ops);
CREATE INDEX idx_sku_cat_price_active ON sku (category_id, price, id) WHERE deleted_at IS NULL AND status = 'ACTIVE';
CREATE INDEX idx_sku_cat_id_desc ON sku (category_id, id DESC) WHERE deleted_at IS NULL AND status = 'ACTIVE';
CREATE INDEX idx_sku_brand_price_active ON sku (brand_id, price, id) WHERE deleted_at IS NULL AND status = 'ACTIVE';
CREATE INDEX idx_sku_price_id_active ON sku (price, id) WHERE deleted_at IS NULL AND status = 'ACTIVE';
CREATE INDEX idx_sku_created_desc ON sku (created_at DESC) WHERE deleted_at IS NULL AND status = 'ACTIVE';

CREATE TABLE build_template
(
    id            BIGSERIAL    PRIMARY KEY,
    name          VARCHAR(255) NOT NULL,
    description   TEXT,
    thumbnail_url VARCHAR(500),
    status        VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
    created_by    BIGINT       NOT NULL,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_build_template_status ON build_template (status);

CREATE TABLE build_template_slot
(
    id              BIGSERIAL   PRIMARY KEY,
    template_id     BIGINT      NOT NULL REFERENCES build_template (id) ON DELETE CASCADE,
    slot_type       VARCHAR(20) NOT NULL CHECK (slot_type IN (
                        'CPU', 'MAINBOARD', 'RAM', 'GPU', 'PSU', 'CASE',
                        'STORAGE', 'COOLER', 'MONITOR', 'KEYBOARD', 'MOUSE', 'HEADSET')),
    default_sku_id  BIGINT,
    allowed_sku_ids JSONB,
    is_removable    BOOLEAN     NOT NULL DEFAULT false,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (template_id, slot_type)
);
CREATE INDEX idx_build_template_slot_template ON build_template_slot (template_id);

CREATE TABLE ratings
(
    id         BIGSERIAL   PRIMARY KEY,
    user_id    BIGINT      NOT NULL,
    sku_id     BIGINT      NOT NULL,
    order_id   BIGINT      NOT NULL,
    score      SMALLINT    NOT NULL CHECK (score BETWEEN 1 AND 5),
    comment    TEXT,
    image_urls JSONB                DEFAULT '[]',
    status     VARCHAR(20) NOT NULL DEFAULT 'PENDING_REVIEW',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_rating_user_sku_order UNIQUE (user_id, sku_id, order_id)
);
CREATE INDEX idx_ratings_sku_status ON ratings (sku_id, status);
CREATE INDEX idx_ratings_user       ON ratings (user_id);

CREATE TABLE media_assets
(
    id           BIGSERIAL     PRIMARY KEY,
    object_key   VARCHAR(500)  NOT NULL UNIQUE,
    public_url   VARCHAR(1000) NOT NULL,
    content_type VARCHAR(100),
    size_bytes   BIGINT,
    purpose      VARCHAR(50),
    uploaded_by  BIGINT,
    created_at   TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX idx_media_uploaded_by ON media_assets (uploaded_by, created_at DESC);

-- ========================================================
-- SEED DATA: MULTI-TIER CATEGORY TAXONOMY
-- ========================================================

INSERT INTO category (name, slug, parent_id) VALUES ('Linh kiện máy tính', 'linh-kien-may-tinh', NULL) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Màn hình máy tính', 'man-hinh-may-tinh', NULL) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Laptop & Máy tính', 'laptop-may-bo', NULL) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Gaming Gear & Nội thất', 'gaming-gear-phu-kien', NULL) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Thiết bị mạng & Âm thanh', 'thiet-bi-mang-am-thanh', NULL) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Khác', 'khac', NULL) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Bộ vi xử lý', 'cpu-bo-vi-xu-ly', (SELECT id FROM category WHERE slug = 'linh-kien-may-tinh')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('CPU Intel', 'cpu-intel', (SELECT id FROM category WHERE slug = 'cpu-bo-vi-xu-ly')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('CPU AMD', 'cpu-amd', (SELECT id FROM category WHERE slug = 'cpu-bo-vi-xu-ly')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Bo mạch chủ', 'mainboard-bo-mach-chu', (SELECT id FROM category WHERE slug = 'linh-kien-may-tinh')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Mainboard Intel', 'mainboard-intel', (SELECT id FROM category WHERE slug = 'mainboard-bo-mach-chu')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Mainboard AMD', 'mainboard-amd', (SELECT id FROM category WHERE slug = 'mainboard-bo-mach-chu')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Card màn hình', 'vga-card-man-hinh', (SELECT id FROM category WHERE slug = 'linh-kien-may-tinh')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('VGA NVIDIA GeForce', 'vga-nvidia', (SELECT id FROM category WHERE slug = 'vga-card-man-hinh')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('VGA AMD Radeon', 'vga-amd', (SELECT id FROM category WHERE slug = 'vga-card-man-hinh')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('RAM', 'ram', (SELECT id FROM category WHERE slug = 'linh-kien-may-tinh')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('RAM Desktop', 'ram-desktop', (SELECT id FROM category WHERE slug = 'ram')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('RAM Laptop', 'ram-laptop', (SELECT id FROM category WHERE slug = 'ram')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Ổ cứng', 'o-cung', (SELECT id FROM category WHERE slug = 'linh-kien-may-tinh')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Ổ cứng SSD', 'o-cung-ssd', (SELECT id FROM category WHERE slug = 'o-cung')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Ổ cứng HDD', 'o-cung-hdd', (SELECT id FROM category WHERE slug = 'o-cung')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Nguồn máy tính', 'nguon-may-tinh-psu', (SELECT id FROM category WHERE slug = 'linh-kien-may-tinh')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Vỏ máy tính', 'vo-may-tinh-case', (SELECT id FROM category WHERE slug = 'linh-kien-may-tinh')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Tản nhiệt', 'tan-nhiet', (SELECT id FROM category WHERE slug = 'linh-kien-may-tinh')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Tản nhiệt khí & AIO', 'tan-nhiet-khi-aio', (SELECT id FROM category WHERE slug = 'tan-nhiet')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Tản nhiệt nước Custom', 'tan-nhiet-nuoc-custom', (SELECT id FROM category WHERE slug = 'tan-nhiet')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Quạt máy tính', 'quat-may-tinh', (SELECT id FROM category WHERE slug = 'linh-kien-may-tinh')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Phụ kiện PC', 'phu-kien-pc', (SELECT id FROM category WHERE slug = 'linh-kien-may-tinh')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Màn hình', 'man-hinh', (SELECT id FROM category WHERE slug = 'man-hinh-may-tinh')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Màn hình di động', 'man-hinh-di-dong', (SELECT id FROM category WHERE slug = 'man-hinh-may-tinh')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Phụ kiện màn hình', 'phu-kien-man-hinh', (SELECT id FROM category WHERE slug = 'man-hinh-may-tinh')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Laptop Gaming', 'laptop-gaming', (SELECT id FROM category WHERE slug = 'laptop-may-bo')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Laptop Phổ Thông', 'laptop-pho-thong', (SELECT id FROM category WHERE slug = 'laptop-may-bo')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Laptop', 'laptop', (SELECT id FROM category WHERE slug = 'laptop-may-bo')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Macbook', 'macbook', (SELECT id FROM category WHERE slug = 'laptop-may-bo')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Máy tính Apple', 'may-tinh-apple', (SELECT id FROM category WHERE slug = 'laptop-may-bo')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Máy bộ hãng', 'may-bo-hang', (SELECT id FROM category WHERE slug = 'laptop-may-bo')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Máy chơi game Console', 'console-game', (SELECT id FROM category WHERE slug = 'laptop-may-bo')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Máy chơi game cầm tay', 'may-choi-game-cam-tay', (SELECT id FROM category WHERE slug = 'laptop-may-bo')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Bàn phím', 'ban-phim', (SELECT id FROM category WHERE slug = 'gaming-gear-phu-kien')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Chuột', 'chuot', (SELECT id FROM category WHERE slug = 'gaming-gear-phu-kien')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Tấm lót chuột', 'tam-lot-chuot', (SELECT id FROM category WHERE slug = 'gaming-gear-phu-kien')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Tai nghe gaming', 'tai-nghe-gaming', (SELECT id FROM category WHERE slug = 'gaming-gear-phu-kien')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Bàn gaming', 'ban-gaming', (SELECT id FROM category WHERE slug = 'gaming-gear-phu-kien')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Ghế', 'ghe', (SELECT id FROM category WHERE slug = 'gaming-gear-phu-kien')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Ghế gaming', 'ghe-gaming', (SELECT id FROM category WHERE slug = 'gaming-gear-phu-kien')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Tay cầm', 'tay-cam', (SELECT id FROM category WHERE slug = 'gaming-gear-phu-kien')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Keycap & Switch', 'keycap-switch', (SELECT id FROM category WHERE slug = 'gaming-gear-phu-kien')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Phụ kiện Gear', 'phu-kien-gear', (SELECT id FROM category WHERE slug = 'gaming-gear-phu-kien')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Gaming Gear', 'gaming-gear', (SELECT id FROM category WHERE slug = 'gaming-gear-phu-kien')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Router', 'router', (SELECT id FROM category WHERE slug = 'thiet-bi-mang-am-thanh')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Thiết bị mạng', 'thiet-bi-mang', (SELECT id FROM category WHERE slug = 'thiet-bi-mang-am-thanh')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Tai nghe Audio', 'tai-nghe-audio', (SELECT id FROM category WHERE slug = 'thiet-bi-mang-am-thanh')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Loa', 'loa', (SELECT id FROM category WHERE slug = 'thiet-bi-mang-am-thanh')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Microphone', 'microphone', (SELECT id FROM category WHERE slug = 'thiet-bi-mang-am-thanh')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Webcam', 'webcam', (SELECT id FROM category WHERE slug = 'thiet-bi-mang-am-thanh')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Máy in', 'may-in', (SELECT id FROM category WHERE slug = 'thiet-bi-mang-am-thanh')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Máy chiếu', 'may-chieu', (SELECT id FROM category WHERE slug = 'thiet-bi-mang-am-thanh')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Balo & Túi chống sốc', 'balo-tui-chong-soc', (SELECT id FROM category WHERE slug = 'thiet-bi-mang-am-thanh')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Phần mềm', 'phan-mem', (SELECT id FROM category WHERE slug = 'khac')) ON CONFLICT (slug) DO NOTHING;
INSERT INTO category (name, slug, parent_id) VALUES ('Khác', 'san-pham-khac', (SELECT id FROM category WHERE slug = 'khac')) ON CONFLICT (slug) DO NOTHING;

-- ========================================================
-- SEED DATA: BRANDS
-- ========================================================

-- 3. Brands
INSERT INTO brand (name) VALUES
  ('ACER'),
  ('Adata'),
  ('AERO'),
  ('AKKO'),
  ('AKRacing'),
  ('AMD'),
  ('AndaSeat'),
  ('AOC'),
  ('Apple'),
  ('Arctic'),
  ('ARES'),
  ('ASRock'),
  ('ASUS'),
  ('ATK'),
  ('Audio-Technica'),
  ('Aukey'),
  ('AULA'),
  ('AVerMedia'),
  ('Avita'),
  ('Beecube'),
  ('Belkin'),
  ('Brateck'),
  ('Cidoo'),
  ('Colorful'),
  ('Cooler Master'),
  ('Corsair'),
  ('Cougar'),
  ('CREATIVE'),
  ('DareU'),
  ('Deepcool'),
  ('DELL'),
  ('Dtech'),
  ('Ducky'),
  ('Durgod'),
  ('DXRacer'),
  ('E-Dra'),
  ('Edifier'),
  ('Elgato'),
  ('Epione'),
  ('EPOS'),
  ('EVGA'),
  ('FL-Esports'),
  ('Focal'),
  ('Forgame'),
  ('FSP'),
  ('Fuhlen'),
  ('G.Skill'),
  ('Gamdias'),
  ('GEARVN'),
  ('Geezer'),
  ('Geil'),
  ('GIGABYTE'),
  ('Glorious'),
  ('Havit'),
  ('HKC'),
  ('Honeywell'),
  ('HP'),
  ('Huawei'),
  ('HyperDrive'),
  ('HyperJuice'),
  ('HyperWork'),
  ('HyperX'),
  ('HYTE'),
  ('ID-Cooling'),
  ('iKBC'),
  ('Imou'),
  ('INNO3D'),
  ('Innostyle'),
  ('Intel'),
  ('InWin'),
  ('IQUNIX'),
  ('iToshiro'),
  ('Jabra'),
  ('JBL'),
  ('Jetek'),
  ('Jisulife'),
  ('Jonsbo'),
  ('Keychron'),
  ('Khác'),
  ('Không thương hiệu'),
  ('KINGMAX'),
  ('KingSpec'),
  ('Kingston'),
  ('Klevv'),
  ('Leadtek'),
  ('LENOVO'),
  ('Leobog'),
  ('Leopold'),
  ('Lexar'),
  ('LG'),
  ('Lian Li'),
  ('Logitech'),
  ('Machenike'),
  ('MADLIONS'),
  ('Manli'),
  ('Mazer'),
  ('Microlab'),
  ('Microsoft'),
  ('MIKIT'),
  ('MIPOW'),
  ('MonsGeek'),
  ('MSI'),
  ('Nanoleaf'),
  ('Newmen'),
  ('Noctua'),
  ('North Bayou'),
  ('NVIDIA'),
  ('NZXT'),
  ('ONIKUMA'),
  ('Orico'),
  ('Palit'),
  ('Patriot'),
  ('Phanteks'),
  ('Philips'),
  ('PISEN'),
  ('PNY'),
  ('Pulsar'),
  ('Rain Design USA'),
  ('Rapoo'),
  ('Razer'),
  ('Recci'),
  ('Samsung'),
  ('SanDisk'),
  ('Seagate'),
  ('Segotep'),
  ('Sennheiser'),
  ('Sihoo'),
  ('SilverStone'),
  ('SKYLOONG'),
  ('Sony'),
  ('Sounarc'),
  ('SoundMax'),
  ('Soundpeats'),
  ('SPARKLE'),
  ('SSTC'),
  ('Steelseries'),
  ('SuperFlower'),
  ('Team Group'),
  ('Tenda'),
  ('Thermaltake'),
  ('Thonet & Vander'),
  ('ThrustMaster'),
  ('Tomtoc'),
  ('Toshiba'),
  ('TP-Link'),
  ('Transcend'),
  ('TRYX'),
  ('Ugreen'),
  ('UNV'),
  ('Upgen'),
  ('V-Color'),
  ('Varmilo'),
  ('Veekos'),
  ('VGN'),
  ('ViewSonic'),
  ('Vortex'),
  ('VSP'),
  ('Wanbo'),
  ('Warrior'),
  ('Western Digital'),
  ('Xigmatek'),
  ('ZADEZ'),
  ('Zotac')
ON CONFLICT (name) DO NOTHING;

-- ========================================================
-- SPRING BATCH METADATA TABLES
-- ========================================================

-- Autogenerated: do not edit this file

CREATE TABLE IF NOT EXISTS BATCH_JOB_INSTANCE  (
	JOB_INSTANCE_ID BIGINT  NOT NULL PRIMARY KEY ,
	VERSION BIGINT ,
	JOB_NAME VARCHAR(100) NOT NULL,
	JOB_KEY VARCHAR(32) NOT NULL,
	constraint JOB_INST_UN unique (JOB_NAME, JOB_KEY)
) ;

CREATE TABLE IF NOT EXISTS BATCH_JOB_EXECUTION  (
	JOB_EXECUTION_ID BIGINT  NOT NULL PRIMARY KEY ,
	VERSION BIGINT  ,
	JOB_INSTANCE_ID BIGINT NOT NULL,
	CREATE_TIME TIMESTAMP NOT NULL,
	START_TIME TIMESTAMP DEFAULT NULL ,
	END_TIME TIMESTAMP DEFAULT NULL ,
	STATUS VARCHAR(10) ,
	EXIT_CODE VARCHAR(2500) ,
	EXIT_MESSAGE VARCHAR(2500) ,
	LAST_UPDATED TIMESTAMP,
	constraint JOB_INST_EXEC_FK foreign key (JOB_INSTANCE_ID)
	references BATCH_JOB_INSTANCE(JOB_INSTANCE_ID)
) ;

CREATE TABLE IF NOT EXISTS BATCH_JOB_EXECUTION_PARAMS  (
	JOB_EXECUTION_ID BIGINT NOT NULL ,
	PARAMETER_NAME VARCHAR(100) NOT NULL ,
	PARAMETER_TYPE VARCHAR(100) NOT NULL ,
	PARAMETER_VALUE VARCHAR(2500) ,
	IDENTIFYING CHAR(1) NOT NULL ,
	constraint JOB_EXEC_PARAMS_FK foreign key (JOB_EXECUTION_ID)
	references BATCH_JOB_EXECUTION(JOB_EXECUTION_ID)
) ;

CREATE TABLE IF NOT EXISTS BATCH_STEP_EXECUTION  (
	STEP_EXECUTION_ID BIGINT  NOT NULL PRIMARY KEY ,
	VERSION BIGINT NOT NULL,
	STEP_NAME VARCHAR(100) NOT NULL,
	JOB_EXECUTION_ID BIGINT NOT NULL,
	CREATE_TIME TIMESTAMP NOT NULL,
	START_TIME TIMESTAMP DEFAULT NULL ,
	END_TIME TIMESTAMP DEFAULT NULL ,
	STATUS VARCHAR(10) ,
	COMMIT_COUNT BIGINT ,
	READ_COUNT BIGINT ,
	FILTER_COUNT BIGINT ,
	WRITE_COUNT BIGINT ,
	READ_SKIP_COUNT BIGINT ,
	WRITE_SKIP_COUNT BIGINT ,
	PROCESS_SKIP_COUNT BIGINT ,
	ROLLBACK_COUNT BIGINT ,
	EXIT_CODE VARCHAR(2500) ,
	EXIT_MESSAGE VARCHAR(2500) ,
	LAST_UPDATED TIMESTAMP,
	constraint JOB_EXEC_STEP_FK foreign key (JOB_EXECUTION_ID)
	references BATCH_JOB_EXECUTION(JOB_EXECUTION_ID)
) ;

CREATE TABLE IF NOT EXISTS BATCH_STEP_EXECUTION_CONTEXT  (
	STEP_EXECUTION_ID BIGINT NOT NULL PRIMARY KEY,
	SHORT_CONTEXT VARCHAR(2500) NOT NULL,
	SERIALIZED_CONTEXT TEXT ,
	constraint STEP_EXEC_CTX_FK foreign key (STEP_EXECUTION_ID)
	references BATCH_STEP_EXECUTION(STEP_EXECUTION_ID)
) ;

CREATE TABLE IF NOT EXISTS BATCH_JOB_EXECUTION_CONTEXT  (
	JOB_EXECUTION_ID BIGINT NOT NULL PRIMARY KEY,
	SHORT_CONTEXT VARCHAR(2500) NOT NULL,
	SERIALIZED_CONTEXT TEXT ,
	constraint JOB_EXEC_CTX_FK foreign key (JOB_EXECUTION_ID)
	references BATCH_JOB_EXECUTION(JOB_EXECUTION_ID)
) ;

CREATE SEQUENCE IF NOT EXISTS BATCH_STEP_EXECUTION_SEQ MAXVALUE 9223372036854775807 NO CYCLE;
CREATE SEQUENCE IF NOT EXISTS BATCH_JOB_EXECUTION_SEQ MAXVALUE 9223372036854775807 NO CYCLE;
CREATE SEQUENCE IF NOT EXISTS BATCH_JOB_SEQ MAXVALUE 9223372036854775807 NO CYCLE;
