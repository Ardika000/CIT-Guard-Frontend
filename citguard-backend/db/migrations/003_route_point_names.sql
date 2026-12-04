ALTER TABLE trip_route_points
    ADD COLUMN place_name VARCHAR(160) NULL AFTER point_order;