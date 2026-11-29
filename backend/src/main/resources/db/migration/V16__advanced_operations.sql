-- Additive school operations controls; no actual financial transfer or payroll computation.
CREATE TABLE driver_assignments(
 tenant_id uuid NOT NULL,id uuid NOT NULL,school_id uuid NOT NULL,vehicle_id uuid NOT NULL,staff_id uuid NOT NULL,
 assigned_by varchar(255) NOT NULL,assigned_at timestamptz NOT NULL DEFAULT now(),released_at timestamptz,released_by varchar(255),release_reason varchar(500),
 PRIMARY KEY(tenant_id,id),FOREIGN KEY(tenant_id,school_id,vehicle_id) REFERENCES transport_vehicles(tenant_id,school_id,id),FOREIGN KEY(tenant_id,school_id,staff_id) REFERENCES staff(tenant_id,school_id,id),
 CHECK((released_at IS NULL)=(released_by IS NULL)),CHECK((released_at IS NULL)=(release_reason IS NULL))
);
ALTER TABLE driver_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE driver_assignments FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON driver_assignments USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON driver_assignments TO edu_app;
GRANT UPDATE(released_at,released_by,release_reason) ON driver_assignments TO edu_app;
CREATE TABLE transport_stop_assignments(
 tenant_id uuid NOT NULL,id uuid NOT NULL,allocation_id uuid NOT NULL,pickup_stop_id uuid NOT NULL,dropoff_stop_id uuid NOT NULL,
 actor varchar(255) NOT NULL,updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,allocation_id),FOREIGN KEY(tenant_id,allocation_id) REFERENCES transport_allocations(tenant_id,id),
 FOREIGN KEY(tenant_id,pickup_stop_id) REFERENCES transport_stops(tenant_id,id),FOREIGN KEY(tenant_id,dropoff_stop_id) REFERENCES transport_stops(tenant_id,id)
);
ALTER TABLE transport_stop_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE transport_stop_assignments FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON transport_stop_assignments USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON transport_stop_assignments TO edu_app;
GRANT UPDATE(pickup_stop_id,dropoff_stop_id,actor,updated_at) ON transport_stop_assignments TO edu_app;
CREATE TABLE hostel_reservations(
 tenant_id uuid NOT NULL,id uuid NOT NULL,school_id uuid NOT NULL,room_id uuid NOT NULL,student_id uuid NOT NULL,
 starts_on date NOT NULL,ends_on date NOT NULL,state text NOT NULL DEFAULT 'HELD' CHECK(state IN ('HELD','FULFILLED','CANCELLED','EXPIRED')),
 actor varchar(255) NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),changed_at timestamptz,changed_by varchar(255),change_reason varchar(500),
 PRIMARY KEY(tenant_id,id),FOREIGN KEY(tenant_id,school_id,room_id) REFERENCES hostel_rooms(tenant_id,school_id,id),
 FOREIGN KEY(tenant_id,school_id,student_id) REFERENCES students(tenant_id,school_id,id),CHECK(ends_on>=starts_on AND ends_on-starts_on<=90),
 CHECK((state='HELD')=(changed_at IS NULL)),CHECK((changed_at IS NULL)=(changed_by IS NULL)),CHECK((changed_at IS NULL)=(change_reason IS NULL))
);
ALTER TABLE hostel_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE hostel_reservations FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON hostel_reservations USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON hostel_reservations TO edu_app;
GRANT UPDATE(state,changed_at,changed_by,change_reason) ON hostel_reservations TO edu_app;
CREATE TABLE library_fines(
 tenant_id uuid NOT NULL,id uuid NOT NULL,loan_id uuid NOT NULL,overdue_days integer NOT NULL CHECK(overdue_days>0),
 daily_minor bigint NOT NULL CHECK(daily_minor BETWEEN 1 AND 100000),amount_minor bigint NOT NULL CHECK(amount_minor>0 AND amount_minor=overdue_days*daily_minor),
 status text NOT NULL DEFAULT 'ASSESSED' CHECK(status IN ('ASSESSED','PAID','WAIVED')),
 reason varchar(500) NOT NULL,actor varchar(255) NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 resolution_reference varchar(100),resolved_by varchar(255),resolved_at timestamptz,
 PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,loan_id),FOREIGN KEY(tenant_id,loan_id) REFERENCES library_loans(tenant_id,id),
 CHECK((status='ASSESSED')=(resolved_at IS NULL)),CHECK((resolved_at IS NULL)=(resolved_by IS NULL)),CHECK((resolved_at IS NULL)=(resolution_reference IS NULL))
);
ALTER TABLE library_fines ENABLE ROW LEVEL SECURITY;
ALTER TABLE library_fines FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON library_fines USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON library_fines TO edu_app;
GRANT UPDATE(status,resolution_reference,resolved_by,resolved_at) ON library_fines TO edu_app;
CREATE TABLE suppliers(
 tenant_id uuid NOT NULL,id uuid NOT NULL,school_id uuid NOT NULL,name varchar(150) NOT NULL,code varchar(60) NOT NULL,
 actor varchar(255) NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,school_id,id),UNIQUE(tenant_id,school_id,code),FOREIGN KEY(tenant_id,school_id) REFERENCES schools(tenant_id,id)
);
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON suppliers USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON suppliers TO edu_app;
CREATE TABLE purchase_orders(
 tenant_id uuid NOT NULL,id uuid NOT NULL,school_id uuid NOT NULL,supplier_id uuid NOT NULL,item_id uuid NOT NULL,
 reference varchar(80) NOT NULL,quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 100000),unit_minor bigint NOT NULL CHECK(unit_minor BETWEEN 1 AND 1000000000),
 total_minor bigint GENERATED ALWAYS AS (quantity*unit_minor) STORED,status text NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','APPROVED','RECEIVED','CANCELLED')),
 actor varchar(255) NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),changed_by varchar(255),changed_at timestamptz,change_reason varchar(200),movement_id uuid,
 PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,reference),UNIQUE(tenant_id,movement_id),
 FOREIGN KEY(tenant_id,school_id,supplier_id) REFERENCES suppliers(tenant_id,school_id,id),
 FOREIGN KEY(tenant_id,item_id) REFERENCES inventory_items(tenant_id,id),FOREIGN KEY(tenant_id,movement_id) REFERENCES inventory_movements(tenant_id,id),
 CHECK((status='RECEIVED')=(movement_id IS NOT NULL)),CHECK((status='DRAFT')=(changed_at IS NULL)),CHECK((changed_at IS NULL)=(changed_by IS NULL)),CHECK((changed_at IS NULL)=(change_reason IS NULL))
);
ALTER TABLE purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_orders FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON purchase_orders USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON purchase_orders TO edu_app;
GRANT UPDATE(status,changed_by,changed_at,change_reason,movement_id) ON purchase_orders TO edu_app;
CREATE UNIQUE INDEX one_current_driver_vehicle ON driver_assignments(tenant_id,vehicle_id) WHERE released_at IS NULL;
CREATE UNIQUE INDEX one_current_driver_staff ON driver_assignments(tenant_id,staff_id) WHERE released_at IS NULL;
CREATE UNIQUE INDEX one_held_hostel_student ON hostel_reservations(tenant_id,student_id) WHERE state='HELD';
CREATE INDEX held_hostel_room ON hostel_reservations(tenant_id,room_id,starts_on,ends_on) WHERE state='HELD';
CREATE UNIQUE INDEX one_fine_payment_reference ON library_fines(tenant_id,resolution_reference) WHERE status='PAID';
ALTER TABLE inventory_items ADD UNIQUE(tenant_id,school_id,id);
ALTER TABLE purchase_orders ADD FOREIGN KEY(tenant_id,school_id,item_id) REFERENCES inventory_items(tenant_id,school_id,id);
