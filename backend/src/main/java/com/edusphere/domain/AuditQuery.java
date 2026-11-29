package com.edusphere.domain;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** Validated, parameterized audit search. IDs remain decimal strings on the wire. */
public record AuditQuery(String actor, String action, UUID target, LocalDate from, LocalDate to,
                         int limit, Long before, Long through) {
 public AuditQuery {
  actor = actor == null ? "" : actor.strip();
  action = action == null ? "" : action.strip();
  if (actor.length() > 255 || action.length() > 100 || limit < 1 || limit > 100
      || (from != null && to != null && from.isAfter(to))
      || (before != null && (before < 1 || through == null || before > through))
      || (through != null && through < 0)) throw new IllegalArgumentException("Invalid audit search");
  // Ensure an exclusive end date can be represented before executing SQL.
  if (to != null) to.plusDays(1);
 }
 public static Long cursor(String value) {
  if (value == null) return null;
  if (!value.matches("0|[1-9][0-9]{0,18}")) throw new IllegalArgumentException("Invalid audit cursor");
  return Long.valueOf(value);
 }
 public record Statement(String sql, List<Object> arguments) {}
 public Statement statement(UUID tenant, long boundary) {
  if (boundary < 0) throw new IllegalArgumentException("Invalid audit boundary");
  StringBuilder sql = new StringBuilder("select id::text as id,actor,action,target_id,created_at from audit_events where tenant_id=? and id<=?");
  List<Object> args = new ArrayList<>(List.of(tenant, boundary));
  if (before != null) { sql.append(" and id<?"); args.add(before); }
  if (!actor.isEmpty()) { sql.append(" and actor=?"); args.add(actor); }
  if (!action.isEmpty()) { sql.append(" and action=?"); args.add(action); }
  if (target != null) { sql.append(" and target_id=?"); args.add(target); }
  if (from != null) { sql.append(" and created_at>=?"); args.add(from.atStartOfDay().atOffset(ZoneOffset.UTC)); }
  if (to != null) { sql.append(" and created_at<?"); args.add(to.plusDays(1).atStartOfDay().atOffset(ZoneOffset.UTC)); }
  sql.append(" order by id desc limit ?"); args.add(limit + 1);
  return new Statement(sql.toString(), List.copyOf(args));
 }
}
