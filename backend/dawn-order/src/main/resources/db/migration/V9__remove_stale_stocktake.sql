-- dawn-order: remove stale stocktake tables — stocktake belongs to dawn-inventory (V3)
-- dawn-inventory owns: stocktake, stocktake_item tables
-- These tables were created in V1 under the old monolith design; removing per Rule 1

DROP TABLE IF EXISTS stock_take_item;
DROP TABLE IF EXISTS stock_take_session;
