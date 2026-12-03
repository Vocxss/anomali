CREATE TYPE user_role_enum AS ENUM ('ADMIN', 'OPERATOR');
CREATE TYPE device_type_enum AS ENUM ('ROUTER', 'SWITCH', 'SERVER', 'ACCESS_POINT');
CREATE TYPE device_status_enum AS ENUM ('AKTIF', 'PERINGATAN', 'TERPUTUS');
CREATE TYPE anomaly_type_enum AS ENUM ('BANDWIDTH_SPIKE', 'PACKET_LOSS_HIGH', 'UTILIZATION_HIGH', 'LATENCY_HIGH');
CREATE TYPE incident_severity_enum AS ENUM ('KRITIS', 'SEDANG', 'RENDAH');
CREATE TYPE incident_status_enum AS ENUM ('TERBUKA', 'DALAM_PENANGANAN', 'SELESAI');
CREATE TYPE notification_type_enum AS ENUM ('BANDWIDTH_SPIKE', 'DEVICE_DOWN', 'PACKET_LOSS_HIGH', 'INCIDENT_CREATED');

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(120) UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role user_role_enum NOT NULL DEFAULT 'OPERATOR',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE devices (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    device_type device_type_enum NOT NULL,
    ip_address VARCHAR(45) NOT NULL UNIQUE,
    location VARCHAR(150) NOT NULL,
    cluster_name VARCHAR(80) NOT NULL DEFAULT 'Lab-Net-UNHAS',
    max_bandwidth_mbps DOUBLE PRECISION NOT NULL CHECK (max_bandwidth_mbps > 0),
    status device_status_enum NOT NULL DEFAULT 'AKTIF',
    current_bandwidth_mbps DOUBLE PRECISION NOT NULL DEFAULT 0,
    current_utilization_pct DOUBLE PRECISION NOT NULL DEFAULT 0,
    latency_ms DOUBLE PRECISION NOT NULL DEFAULT 0,
    packet_loss_pct DOUBLE PRECISION NOT NULL DEFAULT 0,
    last_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE simulation_datasets (
    id SERIAL PRIMARY KEY,
    filename VARCHAR(255) NOT NULL,
    cluster_name VARCHAR(80) NOT NULL DEFAULT 'Lab-Net-UNHAS',
    row_count INTEGER NOT NULL DEFAULT 0,
    file_size_bytes INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    uploaded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE traffic_metrics (
    id SERIAL PRIMARY KEY,
    dataset_id INTEGER NOT NULL REFERENCES simulation_datasets(id) ON DELETE CASCADE,
    device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    recorded_at TIMESTAMPTZ NOT NULL,
    download_mbps DOUBLE PRECISION NOT NULL CHECK (download_mbps >= 0),
    upload_mbps DOUBLE PRECISION NOT NULL CHECK (upload_mbps >= 0),
    latency_ms DOUBLE PRECISION NOT NULL DEFAULT 0,
    packet_loss_pct DOUBLE PRECISION NOT NULL DEFAULT 0,
    utilization_pct DOUBLE PRECISION NOT NULL DEFAULT 0,
    z_score DOUBLE PRECISION,
    is_anomaly BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE anomalies (
    id SERIAL PRIMARY KEY,
    code VARCHAR(32) NOT NULL UNIQUE,
    dataset_id INTEGER NOT NULL REFERENCES simulation_datasets(id) ON DELETE CASCADE,
    device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    traffic_metric_id INTEGER REFERENCES traffic_metrics(id) ON DELETE SET NULL,
    anomaly_type anomaly_type_enum NOT NULL,
    observed_value DOUBLE PRECISION NOT NULL,
    threshold_value DOUBLE PRECISION NOT NULL,
    z_score DOUBLE PRECISION NOT NULL,
    detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_converted_to_incident BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE incidents (
    id SERIAL PRIMARY KEY,
    ticket_code VARCHAR(32) NOT NULL UNIQUE,
    device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    anomaly_id INTEGER REFERENCES anomalies(id) ON DELETE SET NULL,
    title VARCHAR(180) NOT NULL,
    description TEXT NOT NULL,
    severity incident_severity_enum NOT NULL DEFAULT 'SEDANG',
    status incident_status_enum NOT NULL DEFAULT 'TERBUKA',
    reported_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    assigned_to INTEGER REFERENCES users(id) ON DELETE SET NULL,
    resolution_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

CREATE TABLE incident_histories (
    id SERIAL PRIMARY KEY,
    incident_id INTEGER NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
    from_status incident_status_enum,
    to_status incident_status_enum NOT NULL,
    note TEXT,
    changed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE notifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    device_id INTEGER REFERENCES devices(id) ON DELETE SET NULL,
    anomaly_id INTEGER REFERENCES anomalies(id) ON DELETE SET NULL,
    incident_id INTEGER REFERENCES incidents(id) ON DELETE SET NULL,
    notification_type notification_type_enum NOT NULL,
    title VARCHAR(160) NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE system_settings (
    id SERIAL PRIMARY KEY,
    z_score_threshold DOUBLE PRECISION NOT NULL DEFAULT 2.5 CHECK (z_score_threshold >= 1.0 AND z_score_threshold <= 5.0),
    utilization_warning_pct DOUBLE PRECISION NOT NULL DEFAULT 85.0 CHECK (utilization_warning_pct > 0 AND utilization_warning_pct <= 100),
    packet_loss_critical_pct DOUBLE PRECISION NOT NULL DEFAULT 5.0 CHECK (packet_loss_critical_pct >= 0 AND packet_loss_critical_pct <= 100),
    updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX ix_devices_name ON devices(name);
CREATE INDEX ix_devices_status ON devices(status);
CREATE INDEX ix_simulation_datasets_is_active ON simulation_datasets(is_active);
CREATE INDEX ix_traffic_metrics_device_recorded_at ON traffic_metrics(device_id, recorded_at);
CREATE INDEX ix_traffic_metrics_dataset_recorded_at ON traffic_metrics(dataset_id, recorded_at);
CREATE INDEX ix_traffic_metrics_is_anomaly ON traffic_metrics(is_anomaly);
CREATE INDEX ix_anomalies_device_detected_at ON anomalies(device_id, detected_at);
CREATE INDEX ix_anomalies_detected_at ON anomalies(detected_at);
CREATE INDEX ix_incidents_device_id ON incidents(device_id);
CREATE INDEX ix_incidents_severity ON incidents(severity);
CREATE INDEX ix_incidents_status ON incidents(status);
CREATE INDEX ix_incident_histories_incident_id ON incident_histories(incident_id);
CREATE INDEX ix_notifications_user_id ON notifications(user_id);
CREATE INDEX ix_notifications_is_read ON notifications(is_read);
CREATE INDEX ix_notifications_created_at ON notifications(created_at);
