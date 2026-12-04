ALTER TABLE devices
    ADD COLUMN device_type VARCHAR(40) NOT NULL DEFAULT 'vehicle' AFTER name,
    ADD COLUMN manufacturer VARCHAR(100) NULL AFTER vehicle_plate,
    ADD COLUMN model VARCHAR(100) NULL AFTER manufacturer,
    ADD COLUMN serial_number VARCHAR(80) NULL AFTER model,
    ADD COLUMN image_path VARCHAR(255) NULL AFTER serial_number,
    ADD COLUMN notes TEXT NULL AFTER image_path;