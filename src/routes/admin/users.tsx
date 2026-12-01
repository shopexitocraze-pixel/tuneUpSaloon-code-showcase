import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Route as AdminRoute } from "../admin";
import {
  createUserFn,
  deleteUserFn,
  resetUserPasswordFn,
  setUserActiveFn,
  updateUserRoleFn,
} from "@/fns/users";
import { queryKeys, useUsers } from "@/lib/queries";
import type { UserRole } from "@/lib/server/db";

export const Route = createFileRoute("/admin/users")({
  component: UsersPage,
});

const fmtDate = (timestamp: number) =>
  new Date(timestamp).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

function UsersPage() {
  const session = AdminRoute.useLoaderData();
  const queryClient = useQueryClient();
  const { data: users = [], isLoading } = useUsers(true);
  const currentUsername = session.user?.username;

  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("staff");
  const [formError, setFormError] = useState("");
  const [formOk, setFormOk] = useState("");
  const [resetFor, setResetFor] = useState<string | null>(null);
  const [resetPassword, setResetPassword] = useState("");

  const invalidate = () => void queryClient.invalidateQueries({ queryKey: queryKeys.users });

  const createUser = useMutation({
    mutationFn: (input: { username: string; password: string; role: UserRole }) =>
      createUserFn({ data: input }),
    onSuccess: (result) => {
      if (result.ok) {
        setFormError("");
        setFormOk(`Created ${result.user.username} (${result.user.role}).`);
        setNewUsername("");
        setNewPassword("");
        setNewRole("staff");
        invalidate();
      } else {
        setFormOk("");
        setFormError(result.error);
      }
    },
    onError: (error) => {
      setFormOk("");
      setFormError(error instanceof Error ? error.message.slice(0, 200) : "Could not create user.");
    },
  });

  const changeRole = useMutation({
    mutationFn: (input: { username: string; role: UserRole }) => updateUserRoleFn({ data: input }),
    onSuccess: invalidate,
    onError: (error) =>
      alert(error instanceof Error ? error.message.slice(0, 200) : "Update failed."),
  });

  const changeActive = useMutation({
    mutationFn: (input: { username: string; active: boolean }) => setUserActiveFn({ data: input }),
    onSuccess: invalidate,
    onError: (error) =>
      alert(error instanceof Error ? error.message.slice(0, 200) : "Update failed."),
  });

  const saveNewPassword = useMutation({
    mutationFn: (input: { username: string; password: string }) =>
      resetUserPasswordFn({ data: input }),
    onSuccess: () => {
      setResetFor(null);
      setResetPassword("");
      invalidate();
    },
    onError: (error) =>
      alert(error instanceof Error ? error.message.slice(0, 200) : "Reset failed."),
  });

  const removeUser = useMutation({
    mutationFn: (username: string) => deleteUserFn({ data: { username } }),
    onSuccess: invalidate,
    onError: (error) =>
      alert(error instanceof Error ? error.message.slice(0, 200) : "Delete failed."),
  });

  if (session.user?.role !== "admin") {
    return (
      <div className="admin-card">
        <h1 className="admin-h1 mb-2">Users</h1>
        <p className="admin-muted">
          Only admin accounts can manage users. Ask an admin if you need access.
        </p>
      </div>
    );
  }

  const submitCreate = (event: React.FormEvent) => {
    event.preventDefault();
    setFormOk("");
    setFormError("");
    createUser.mutate({
      username: newUsername.trim().toLowerCase(),
      password: newPassword,
      role: newRole,
    });
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="admin-h1">Users</h1>
        <p className="admin-muted mt-1">
          Database logins. Staff can use billing, bookings, services and gallery; only admins can
          manage this page.
        </p>
      </div>

      <form onSubmit={submitCreate} className="admin-card mb-8">
        <h2 className="admin-h2 mb-4">Add user</h2>
        <div className="grid gap-4 sm:grid-cols-[1fr_1fr_140px_auto] sm:items-end">
          <label className="block">
            <span className="admin-label">Username</span>
            <input
              type="text"
              required
              minLength={3}
              maxLength={32}
              pattern="[a-z0-9][a-z0-9._-]*"
              title="Lowercase letters, digits, dot, dash or underscore"
              value={newUsername}
              onChange={(event) => setNewUsername(event.target.value)}
              className="admin-input"
              placeholder="e.g. staff1"
            />
          </label>
          <label className="block">
            <span className="admin-label">Password</span>
            <input
              type="text"
              required
              minLength={6}
              maxLength={200}
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              className="admin-input"
              placeholder="At least 6 characters"
            />
          </label>
          <label className="block">
            <span className="admin-label">Role</span>
            <select
              value={newRole}
              onChange={(event) => setNewRole(event.target.value as UserRole)}
              className="admin-input"
            >
              <option value="staff">Staff</option>
              <option value="admin">Admin</option>
            </select>
          </label>
          <button
            type="submit"
            disabled={createUser.isPending}
            className="admin-btn admin-btn-primary h-[38px]"
          >
            {createUser.isPending ? "Adding…" : "Add User"}
          </button>
        </div>
        {formError ? (
          <p className="mt-3 text-sm text-red-600" role="alert">
            {formError}
          </p>
        ) : null}
        {formOk ? (
          <p className="mt-3 text-sm text-green-600" role="status">
            {formOk}
          </p>
        ) : null}
      </form>

      <div className="admin-card overflow-x-auto !p-0">
        <table className="admin-table">
          <thead>
            <tr>
              <th className="admin-th">Username</th>
              <th className="admin-th">Role</th>
              <th className="admin-th">Status</th>
              <th className="admin-th">Created</th>
              <th className="admin-th">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={5} className="admin-td admin-muted italic">
                  Loading users…
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={5} className="admin-td admin-muted italic">
                  No database users yet — use the form above, or sign in with username “admin”.
                </td>
              </tr>
            ) : (
              users.map((user) => {
                const isSelf = user.username === currentUsername;
                return (
                  <tr key={user.username}>
                    <td className="admin-td font-medium">
                      {user.username}
                      {isSelf ? <span className="admin-muted ml-2">(you)</span> : null}
                    </td>
                    <td className="admin-td">
                      <select
                        value={user.role}
                        disabled={isSelf || changeRole.isPending}
                        aria-label={`Role for ${user.username}`}
                        onChange={(event) =>
                          changeRole.mutate({
                            username: user.username,
                            role: event.target.value as UserRole,
                          })
                        }
                        className="admin-input !w-auto !py-1 !text-xs"
                      >
                        <option value="staff">Staff</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                    <td className="admin-td">
                      <span
                        className={
                          user.active
                            ? "rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-700"
                            : "rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700"
                        }
                      >
                        {user.active ? "Active" : "Disabled"}
                      </span>
                    </td>
                    <td className="admin-td text-on-surface-variant">{fmtDate(user.createdAt)}</td>
                    <td className="admin-td">
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => {
                            setResetFor(resetFor === user.username ? null : user.username);
                            setResetPassword("");
                          }}
                          className="admin-btn !px-2.5 !py-1 !text-xs"
                        >
                          Reset password
                        </button>
                        <button
                          disabled={isSelf || changeActive.isPending}
                          onClick={() =>
                            changeActive.mutate({
                              username: user.username,
                              active: !user.active,
                            })
                          }
                          className="admin-btn !px-2.5 !py-1 !text-xs"
                        >
                          {user.active ? "Disable" : "Enable"}
                        </button>
                        <button
                          disabled={isSelf || removeUser.isPending}
                          onClick={() => {
                            if (
                              window.confirm(
                                `Delete ${user.username}? They will no longer be able to sign in.`,
                              )
                            ) {
                              removeUser.mutate(user.username);
                            }
                          }}
                          className="admin-btn admin-btn-danger !px-2.5 !py-1 !text-xs"
                        >
                          Delete
                        </button>
                      </div>
                      {resetFor === user.username ? (
                        <div className="mt-2 flex items-center gap-2">
                          <input
                            type="text"
                            value={resetPassword}
                            onChange={(event) => setResetPassword(event.target.value)}
                            placeholder="New password (6+ chars)"
                            className="admin-input !w-56 !py-1 !text-xs"
                          />
                          <button
                            disabled={saveNewPassword.isPending || resetPassword.length < 6}
                            onClick={() =>
                              saveNewPassword.mutate({
                                username: user.username,
                                password: resetPassword,
                              })
                            }
                            className="admin-btn admin-btn-primary !px-2.5 !py-1 !text-xs"
                          >
                            {saveNewPassword.isPending ? "Saving…" : "Save"}
                          </button>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
