import { randomUUID } from "node:crypto";
import type { Db } from "@/lib/db";
import { ApiError } from "@/lib/api";
import { logActivity } from "@/lib/services/activity";
import type { PropertyType } from "@/lib/constants";
import { todayDhaka } from "@/lib/dates";

export type PropertyWithStats = {
  id: string;
  name: string;
  address: string;
  floors: number;
  property_type: PropertyType;
  description: string | null;
  is_demo: number;
  archived: number;
  created_at: string;
  room_count: number;
  occupied_rooms: number;
  active_tenants: number;
  outstanding_paisa: number;
};

export function listProperties(db: Db, landlordId: string): PropertyWithStats[] {
  return db
    .prepare(
      `SELECT p.id, p.name, p.address, p.floors, p.property_type, p.description, p.is_demo, p.archived, p.created_at,
        (SELECT COUNT(*) FROM rooms r WHERE r.property_id = p.id) AS room_count,
        (SELECT COUNT(DISTINCT a.room_id) FROM tenant_assignments a
          JOIN rooms r2 ON r2.id = a.room_id
          JOIN tenants t ON t.id = a.tenant_id
          WHERE r2.property_id = p.id AND a.is_active = 1 AND t.status = 'active') AS occupied_rooms,
        (SELECT COUNT(DISTINCT a.tenant_id) FROM tenant_assignments a
          JOIN rooms r3 ON r3.id = a.room_id
          JOIN tenants t ON t.id = a.tenant_id
          WHERE r3.property_id = p.id AND a.is_active = 1 AND t.status = 'active') AS active_tenants,
        (SELECT COALESCE(SUM(CASE WHEN b.total_paisa > b.paid_paisa THEN b.total_paisa - b.paid_paisa ELSE 0 END),0)
          FROM bills b WHERE b.property_id = p.id AND b.published_at IS NOT NULL) AS outstanding_paisa
       FROM properties p
       WHERE p.landlord_id = ? AND p.archived = 0
       ORDER BY p.created_at DESC`,
    )
    .all(landlordId) as PropertyWithStats[];
}

export function getProperty(db: Db, landlordId: string, propertyId: string) {
  const property = db
    .prepare("SELECT * FROM properties WHERE id = ? AND landlord_id = ?")
    .get(propertyId, landlordId) as
    | {
        id: string;
        landlord_id: string;
        name: string;
        address: string;
        floors: number;
        property_type: PropertyType;
        description: string | null;
        is_demo: number;
        archived: number;
        created_at: string;
        updated_at: string;
      }
    | undefined;
  if (!property) throw new ApiError("Property not found", 404);
  return property;
}

export function createProperty(
  db: Db,
  input: {
    landlordId: string;
    actorUserId: string;
    name: string;
    address: string;
    floors: number;
    propertyType: PropertyType;
    description: string | null;
    ip?: string | null;
  },
): { id: string } {
  const id = randomUUID();
  db.prepare(
    `INSERT INTO properties (id, landlord_id, name, address, floors, property_type, description)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, input.landlordId, input.name, input.address, input.floors, input.propertyType, input.description);
  logActivity(db, {
    actorUserId: input.actorUserId,
    landlordId: input.landlordId,
    action: "property.created",
    entityType: "property",
    entityId: id,
    metadata: { name: input.name },
    ip: input.ip,
  });
  return { id };
}

export function updateProperty(
  db: Db,
  input: {
    landlordId: string;
    actorUserId: string;
    propertyId: string;
    name: string;
    address: string;
    floors: number;
    propertyType: PropertyType;
    description: string | null;
    archived?: boolean;
    ip?: string | null;
  },
): void {
  getProperty(db, input.landlordId, input.propertyId);
  db.prepare(
    `UPDATE properties SET name = ?, address = ?, floors = ?, property_type = ?, description = ?,
      archived = COALESCE(?, archived), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
     WHERE id = ? AND landlord_id = ?`,
  ).run(
    input.name,
    input.address,
    input.floors,
    input.propertyType,
    input.description,
    input.archived === undefined ? null : input.archived ? 1 : 0,
    input.propertyId,
    input.landlordId,
  );
  logActivity(db, {
    actorUserId: input.actorUserId,
    landlordId: input.landlordId,
    action: "property.updated",
    entityType: "property",
    entityId: input.propertyId,
    ip: input.ip,
  });
}

export function deleteProperty(
  db: Db,
  input: { landlordId: string; actorUserId: string; propertyId: string; ip?: string | null },
): void {
  getProperty(db, input.landlordId, input.propertyId);
  const bills = db.prepare("SELECT COUNT(*) AS n FROM bills WHERE property_id = ?").get(input.propertyId) as {
    n: number;
  };
  if (bills.n > 0) {
    throw new ApiError(
      "This property has billing history and cannot be deleted. Keep it for audit purposes or archive it instead.",
      409,
    );
  }
  const active = db
    .prepare(
      `SELECT COUNT(*) AS n FROM tenant_assignments a JOIN rooms r ON r.id = a.room_id
       WHERE r.property_id = ? AND a.is_active = 1`,
    )
    .get(input.propertyId) as { n: number };
  if (active.n > 0) {
    throw new ApiError("Remove or deactivate all tenants before deleting this property", 409);
  }
  db.prepare("DELETE FROM properties WHERE id = ? AND landlord_id = ?").run(input.propertyId, input.landlordId);
  logActivity(db, {
    actorUserId: input.actorUserId,
    landlordId: input.landlordId,
    action: "property.deleted",
    entityType: "property",
    entityId: input.propertyId,
    ip: input.ip,
  });
}

export function listRooms(db: Db, propertyId: string) {
  return db
    .prepare(
      `SELECT r.*,
        (SELECT COUNT(*) FROM tenant_assignments a JOIN tenants t ON t.id=a.tenant_id
          WHERE a.room_id=r.id AND a.is_active=1 AND t.status='active') AS active_tenants,
        (SELECT GROUP_CONCAT(t2.full_name, ', ') FROM tenant_assignments a2 JOIN tenants t2 ON t2.id=a2.tenant_id
          WHERE a2.room_id=r.id AND a2.is_active=1 AND t2.status='active') AS tenant_names
       FROM rooms r WHERE r.property_id = ? ORDER BY r.name`,
    )
    .all(propertyId) as Array<{
    id: string;
    property_id: string;
    name: string;
    monthly_rent_paisa: number;
    description: string | null;
    active_tenants: number;
    tenant_names: string | null;
  }>;
}

export function getRoom(db: Db, propertyId: string, roomId: string) {
  const room = db
    .prepare("SELECT * FROM rooms WHERE id = ? AND property_id = ?")
    .get(roomId, propertyId) as
    | { id: string; property_id: string; name: string; monthly_rent_paisa: number; description: string | null }
    | undefined;
  if (!room) throw new ApiError("Room not found", 404);
  return room;
}

export function createRoom(
  db: Db,
  input: {
    landlordId: string;
    actorUserId: string;
    propertyId: string;
    name: string;
    monthlyRentPaisa: number;
    description: string | null;
    ip?: string | null;
  },
): { id: string } {
  getProperty(db, input.landlordId, input.propertyId);
  const id = randomUUID();
  db.prepare(
    "INSERT INTO rooms (id, property_id, name, monthly_rent_paisa, description) VALUES (?, ?, ?, ?, ?)",
  ).run(id, input.propertyId, input.name, input.monthlyRentPaisa, input.description);
  logActivity(db, {
    actorUserId: input.actorUserId,
    landlordId: input.landlordId,
    action: "room.created",
    entityType: "room",
    entityId: id,
    metadata: { propertyId: input.propertyId, name: input.name },
    ip: input.ip,
  });
  return { id };
}

export function updateRoom(
  db: Db,
  input: {
    landlordId: string;
    actorUserId: string;
    propertyId: string;
    roomId: string;
    name: string;
    monthlyRentPaisa: number;
    description: string | null;
    ip?: string | null;
  },
): void {
  getProperty(db, input.landlordId, input.propertyId);
  getRoom(db, input.propertyId, input.roomId);
  db.prepare(
    `UPDATE rooms SET name = ?, monthly_rent_paisa = ?, description = ?,
      updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`,
  ).run(input.name, input.monthlyRentPaisa, input.description, input.roomId);
  logActivity(db, {
    actorUserId: input.actorUserId,
    landlordId: input.landlordId,
    action: "room.updated",
    entityType: "room",
    entityId: input.roomId,
    ip: input.ip,
  });
}

export function deleteRoom(
  db: Db,
  input: { landlordId: string; actorUserId: string; propertyId: string; roomId: string; ip?: string | null },
): void {
  getProperty(db, input.landlordId, input.propertyId);
  getRoom(db, input.propertyId, input.roomId);
  const active = db
    .prepare("SELECT COUNT(*) AS n FROM tenant_assignments WHERE room_id = ? AND is_active = 1")
    .get(input.roomId) as { n: number };
  if (active.n > 0) throw new ApiError("Reassign or deactivate the tenants in this room first", 409);
  const bills = db.prepare("SELECT COUNT(*) AS n FROM bills WHERE room_id = ?").get(input.roomId) as { n: number };
  if (bills.n > 0) throw new ApiError("This room has billing history and cannot be deleted", 409);
  db.prepare("DELETE FROM rooms WHERE id = ?").run(input.roomId);
  logActivity(db, {
    actorUserId: input.actorUserId,
    landlordId: input.landlordId,
    action: "room.deleted",
    entityType: "room",
    entityId: input.roomId,
    ip: input.ip,
  });
}

export type TenantListItem = {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  monthly_rent_paisa: number;
  move_in_date: string;
  status: "active" | "inactive";
  user_id: string | null;
  is_demo: number;
  property_id: string | null;
  property_name: string | null;
  room_id: string | null;
  room_name: string | null;
  outstanding_paisa: number;
  pending_paisa: number;
};

export function listTenants(
  db: Db,
  landlordId: string,
  opts: { propertyId?: string; search?: string; status?: string } = {},
): TenantListItem[] {
  const clauses = ["t.landlord_id = ?"];
  const params: unknown[] = [landlordId];
  if (opts.propertyId) {
    clauses.push("p.id = ?");
    params.push(opts.propertyId);
  }
  if (opts.search) {
    clauses.push("(t.full_name LIKE ? OR t.phone LIKE ? OR t.email LIKE ?)");
    const like = `%${opts.search}%`;
    params.push(like, like, like);
  }
  if (opts.status === "active" || opts.status === "inactive") {
    clauses.push("t.status = ?");
    params.push(opts.status);
  }
  return db
    .prepare(
      `SELECT t.id, t.full_name, t.phone, t.email, t.monthly_rent_paisa, t.move_in_date, t.status, t.user_id, t.is_demo,
              p.id AS property_id, p.name AS property_name, r.id AS room_id, r.name AS room_name,
        (SELECT COALESCE(SUM(CASE WHEN b.total_paisa > b.paid_paisa THEN b.total_paisa - b.paid_paisa ELSE 0 END),0)
          FROM bills b WHERE b.tenant_id = t.id AND b.published_at IS NOT NULL) AS outstanding_paisa,
        (SELECT COALESCE(SUM(ps.amount_paisa),0) FROM payment_submissions ps WHERE ps.tenant_id = t.id AND ps.status='pending') AS pending_paisa
       FROM tenants t
       LEFT JOIN tenant_assignments a ON a.tenant_id = t.id AND a.is_active = 1
       LEFT JOIN rooms r ON r.id = a.room_id
       LEFT JOIN properties p ON p.id = r.property_id
       WHERE ${clauses.join(" AND ")}
       ORDER BY t.status DESC, t.full_name`,
    )
    .all(...params) as TenantListItem[];
}

export function getTenant(db: Db, landlordId: string, tenantId: string) {
  const tenant = db
    .prepare("SELECT * FROM tenants WHERE id = ? AND landlord_id = ?")
    .get(tenantId, landlordId) as
    | {
        id: string;
        landlord_id: string;
        user_id: string | null;
        full_name: string;
        phone: string;
        email: string | null;
        monthly_rent_paisa: number;
        move_in_date: string;
        status: "active" | "inactive";
        is_demo: number;
      }
    | undefined;
  if (!tenant) throw new ApiError("Tenant not found", 404);
  return tenant;
}

export function createTenant(
  db: Db,
  input: {
    landlordId: string;
    actorUserId: string;
    fullName: string;
    phone: string;
    email: string | null;
    propertyId: string;
    roomId: string;
    monthlyRentPaisa: number;
    moveInDate: string;
    status: "active" | "inactive";
    ip?: string | null;
  },
): { id: string } {
  getProperty(db, input.landlordId, input.propertyId);
  getRoom(db, input.propertyId, input.roomId);
  const tenantId = randomUUID();
  db.transaction(() => {
    db.prepare(
      `INSERT INTO tenants (id, landlord_id, full_name, phone, email, monthly_rent_paisa, move_in_date, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      tenantId,
      input.landlordId,
      input.fullName,
      input.phone,
      input.email,
      input.monthlyRentPaisa,
      input.moveInDate,
      input.status,
    );
    db.prepare(
      `INSERT INTO tenant_assignments (id, tenant_id, room_id, start_date, is_active) VALUES (?, ?, ?, ?, 1)`,
    ).run(randomUUID(), tenantId, input.roomId, input.moveInDate);
    logActivity(db, {
      actorUserId: input.actorUserId,
      landlordId: input.landlordId,
      action: "tenant.created",
      entityType: "tenant",
      entityId: tenantId,
      metadata: { name: input.fullName, roomId: input.roomId, rentPaisa: input.monthlyRentPaisa },
      ip: input.ip,
    });
  })();
  return { id: tenantId };
}

export function updateTenant(
  db: Db,
  input: {
    landlordId: string;
    actorUserId: string;
    tenantId: string;
    fullName: string;
    phone: string;
    email: string | null;
    roomId: string;
    monthlyRentPaisa: number;
    moveInDate: string;
    status: "active" | "inactive";
    ip?: string | null;
  },
): void {
  const tenant = getTenant(db, input.landlordId, input.tenantId);
  const room = db
    .prepare(
      `SELECT r.id, r.property_id FROM rooms r JOIN properties p ON p.id = r.property_id
       WHERE r.id = ? AND p.landlord_id = ?`,
    )
    .get(input.roomId, input.landlordId) as { id: string; property_id: string } | undefined;
  if (!room) throw new ApiError("Room not found for this landlord", 404);

  db.transaction(() => {
    db.prepare(
      `UPDATE tenants SET full_name = ?, phone = ?, email = ?, monthly_rent_paisa = ?, move_in_date = ?, status = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`,
    ).run(
      input.fullName,
      input.phone,
      input.email,
      input.monthlyRentPaisa,
      input.moveInDate,
      input.status,
      input.tenantId,
    );
    const active = db
      .prepare("SELECT id, room_id FROM tenant_assignments WHERE tenant_id = ? AND is_active = 1")
      .get(input.tenantId) as { id: string; room_id: string } | undefined;
    if (active && (active.room_id !== input.roomId || input.status === "inactive")) {
      db.prepare(
        "UPDATE tenant_assignments SET is_active = 0, end_date = ? WHERE id = ?",
      ).run(todayDhaka(), active.id);
    }
    if (input.status === "active") {
      const current = db
        .prepare("SELECT id, room_id FROM tenant_assignments WHERE tenant_id = ? AND is_active = 1")
        .get(input.tenantId) as { id: string; room_id: string } | undefined;
      if (!current) {
        db.prepare(
          `INSERT INTO tenant_assignments (id, tenant_id, room_id, start_date, is_active) VALUES (?, ?, ?, ?, 1)`,
        ).run(randomUUID(), input.tenantId, input.roomId, todayDhaka());
      }
    }
    logActivity(db, {
      actorUserId: input.actorUserId,
      landlordId: input.landlordId,
      action: "tenant.updated",
      entityType: "tenant",
      entityId: input.tenantId,
      metadata: { name: input.fullName, roomId: input.roomId, status: input.status },
      ip: input.ip,
    });
  })();
  void tenant;
}

export function deleteTenant(
  db: Db,
  input: { landlordId: string; actorUserId: string; tenantId: string; ip?: string | null },
): void {
  getTenant(db, input.landlordId, input.tenantId);
  const bills = db.prepare("SELECT COUNT(*) AS n FROM bills WHERE tenant_id = ?").get(input.tenantId) as { n: number };
  if (bills.n > 0) {
    throw new ApiError("This tenant has billing history and cannot be deleted. Mark them inactive instead.", 409);
  }
  db.prepare("DELETE FROM tenants WHERE id = ? AND landlord_id = ?").run(input.tenantId, input.landlordId);
  logActivity(db, {
    actorUserId: input.actorUserId,
    landlordId: input.landlordId,
    action: "tenant.deleted",
    entityType: "tenant",
    entityId: input.tenantId,
    ip: input.ip,
  });
}

export function getRoomOwnership(db: Db, landlordId: string, roomId: string) {
  const room = db
    .prepare(
      `SELECT r.id, r.property_id FROM rooms r JOIN properties p ON p.id = r.property_id
       WHERE r.id = ? AND p.landlord_id = ?`,
    )
    .get(roomId, landlordId) as { id: string; property_id: string } | undefined;
  if (!room) throw new ApiError("Room not found", 404);
  return room;
}
