"use client";

import { useState } from "react";
import { PasswordInput } from "@/components/PasswordInput";

export function ChangePasswordClient() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to update password.");
      } else {
        setSuccess("Your password has been changed successfully.");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    } catch {
      setError("Network error while updating password.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white border border-warmgrey-border p-6 max-w-lg space-y-4">
      <h2 className="font-serif text-2xl font-semibold text-burgundy">Change Password</h2>
      <p className="text-xs text-warmgrey">
        If you signed in with an initial default password (such as <code>ParishDev@2026!</code>),
        please set a personal password below.
      </p>

      {error && (
        <div role="alert" className="border-l-4 border-burgundy bg-burgundy-muted p-3 text-sm text-burgundy">
          {error}
        </div>
      )}
      {success && (
        <div className="border-l-4 border-gold bg-gold-muted p-3 text-sm text-charcoal">
          {success}
        </div>
      )}

      <div>
        <label htmlFor="currentPassword" className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
          Current Password
        </label>
        <PasswordInput
          id="currentPassword"
          required
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
        />
      </div>

      <div>
        <label htmlFor="newPassword" className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
          New Password (min 8 characters)
        </label>
        <PasswordInput
          id="newPassword"
          required
          minLength={8}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
        />
      </div>

      <div>
        <label htmlFor="confirmPassword" className="block text-xs font-semibold uppercase tracking-wider text-warmgrey mb-1">
          Confirm New Password
        </label>
        <PasswordInput
          id="confirmPassword"
          required
          minLength={8}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className="w-full border border-warmgrey-border px-3 py-2 text-sm bg-white"
        />
      </div>

      <button
        type="submit"
        disabled={saving}
        className="bg-burgundy text-white px-5 py-2 text-xs font-semibold uppercase tracking-wider hover:bg-burgundy-dark disabled:opacity-50"
      >
        {saving ? "Updating..." : "Update Password"}
      </button>
    </form>
  );
}
