CREATE TABLE stores (
    id          BIGSERIAL PRIMARY KEY,
    code        VARCHAR(20)  NOT NULL UNIQUE,
    name        VARCHAR(100) NOT NULL,
    address     TEXT,
    phone       VARCHAR(20),
    region_code VARCHAR(10),
    active      BOOLEAN NOT NULL DEFAULT true,
    created_at  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_stores_region ON stores(region_code);
CREATE INDEX idx_stores_active  ON stores(active);

INSERT INTO stores (code, name, address, phone, region_code)
VALUES
    ('HN-01',  'Chi nhánh Đống Đa',       '180 Thái Hà, Q. Đống Đa, Hà Nội',              '024.7305.3456', 'HN'),
    ('HN-02',  'Chi nhánh Hai Bà Trưng',   '79 Trần Đại Nghĩa, Q. Hai Bà Trưng, Hà Nội',  '024.7305.8899', 'HN'),
    ('HCM-01', 'Chi nhánh Tân Bình',       '78 Hoàng Hoa Thám, Q. Tân Bình, TP.HCM',       '028.7108.1800', 'HCM'),
    ('HCM-02', 'Chi nhánh Quận 1',         '90 Nguyễn Thị Minh Khai, Q.1, TP.HCM',         '028.7108.6688', 'HCM');
