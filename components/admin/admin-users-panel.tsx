"use client";

import { useState, useTransition } from "react";
import type { AdminRole, AdminUser } from "@/types";
import { addAdminAction, updateAdminAction } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

const ROLES: AdminRole[] = ["owner", "admin", "moderator"];

export function AdminUsersPanel({
  admins,
  currentAdminId,
}: {
  admins: AdminUser[];
  currentAdminId: string;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [form, setForm] = useState({
    email: "",
    password: "",
    displayName: "",
    role: "moderator" as AdminRole,
  });

  function add(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await addAdminAction(form);
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setMessage(`${form.email} added as ${form.role}.`);
      setForm({ email: "", password: "", displayName: "", role: "moderator" });
    });
  }

  function update(admin: AdminUser, role: AdminRole, isActive: boolean) {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await updateAdminAction({
        adminId: admin.id,
        role,
        isActive,
      });
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setMessage(`${admin.email} updated.`);
    });
  }

  return (
    <div className="space-y-5">
      {error ? (
        <Notice tone="error" role="alert">
          {error}
        </Notice>
      ) : null}
      {message ? (
        <Notice tone="success" role="status">
          {message}
        </Notice>
      ) : null}

      <ul className="divide-y divide-outline-variant">
        {admins.map((admin) => (
          <AdminRow
            key={admin.id}
            admin={admin}
            disabled={pending}
            isSelf={admin.id === currentAdminId}
            onUpdate={update}
          />
        ))}
      </ul>

      <form
        onSubmit={add}
        className="space-y-3 rounded-xl border border-outline-variant bg-surface-container-low/60 p-4"
        noValidate
      >
        <p className="text-[12px] font-medium">Add an administrator</p>
        <p className="text-[11px] leading-relaxed text-on-surface-variant">
          Create the account here and set a temporary password. Share it
          privately, not in a group chat. Only owners can add administrators.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label="Email"
            type="email"
            autoComplete="off"
            value={form.email}
            onChange={(event) =>
              setForm((current) => ({ ...current, email: event.target.value }))
            }
          />
          <TextField
            label="Temporary password"
            type="password"
            autoComplete="new-password"
            value={form.password}
            onChange={(event) =>
              setForm((current) => ({ ...current, password: event.target.value }))
            }
            placeholder="At least 10 characters"
          />
          <TextField
            label="Display name"
            value={form.displayName}
            onChange={(event) =>
              setForm((current) => ({ ...current, displayName: event.target.value }))
            }
            placeholder="Optional"
          />
          <SelectField
            label="Role"
            value={form.role}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                role: event.target.value as AdminRole,
              }))
            }
          >
            {ROLES.map((role) => (
              <option key={role} value={role} className="capitalize">
                {role}
              </option>
            ))}
          </SelectField>
        </div>
        <Button
          type="submit"
          size="sm"
          disabled={
            pending ||
            form.password.length < 10 ||
            form.email.trim().length < 5
          }
        >
          {pending ? "Adding…" : "Add administrator"}
        </Button>
      </form>
    </div>
  );
}

function AdminRow({
  admin,
  disabled,
  isSelf,
  onUpdate,
}: {
  admin: AdminUser;
  disabled: boolean;
  isSelf: boolean;
  onUpdate: (admin: AdminUser, role: AdminRole, isActive: boolean) => void;
}) {
  const [role, setRole] = useState<AdminRole>(admin.role);
  const [active, setActive] = useState(admin.is_active);
  const changed = role !== admin.role || active !== admin.is_active;

  return (
    <li className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-[13.5px] font-medium">
          {admin.display_name || admin.email}
          {isSelf ? (
            <span className="ml-2 text-[10px] uppercase tracking-[0.14em] text-primary">
              you
            </span>
          ) : null}
        </p>
        <p className="break-all text-[11px] text-on-surface-variant">{admin.email}</p>
        {!admin.is_active ? (
          <p className="text-[11px] text-primary">Deactivated</p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label={`Role for ${admin.email}`}
          value={role}
          onChange={(event) => setRole(event.target.value as AdminRole)}
          className="h-9 rounded-lg border border-outline-variant bg-surface-container-lowest px-2.5 text-[12px] capitalize focus:border-primary focus:outline-none"
        >
          {ROLES.map((item) => (
            <option key={item} value={item} className="capitalize">
              {item}
            </option>
          ))}
        </select>

        <label className="flex items-center gap-1.5 text-[12px] text-on-surface-variant">
          <input
            type="checkbox"
            checked={active}
            onChange={(event) => setActive(event.target.checked)}
            className="size-3.5"
          />
          Active
        </label>

        <Button
          size="sm"
          variant="secondary"
          disabled={disabled || !changed}
          onClick={() => onUpdate(admin, role, active)}
        >
          Save
        </Button>
      </div>
    </li>
  );
}
