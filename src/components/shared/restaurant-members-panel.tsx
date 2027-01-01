"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2Icon, UserPlusIcon } from "lucide-react";

import {
  enrollRestaurantMemberAction,
  removeRestaurantMemberAction,
  updateRestaurantMemberRoleAction,
} from "@/actions/restaurant-member.actions";
import { PhoneInput } from "@/components/phone-input";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { RestaurantMemberDTO } from "@/services/restaurant-member.service";

interface RestaurantMembersPanelProps {
  readonly restaurantId: string;
  readonly members: readonly RestaurantMemberDTO[];
  readonly canEdit: boolean;
  readonly scopeLabel?: string;
}

export function RestaurantMembersPanel({
  restaurantId,
  members,
  canEdit,
  scopeLabel,
}: RestaurantMembersPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<"MANAGER" | "ADMIN">("MANAGER");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleEnroll = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);

    startTransition(async () => {
      const res = await enrollRestaurantMemberAction({
        restaurantId,
        phone: phone || undefined,
        email: email.trim() || undefined,
        name: name.trim() || undefined,
        role,
      });

      if (!res.ok) {
        setError(res.error ?? "Failed to enroll user.");
        return;
      }

      setNotice(
        res.isNewUser
          ? "New user created and enrolled in this restaurant."
          : "Existing user linked to this restaurant.",
      );
      setPhone("");
      setEmail("");
      setName("");
      setRole("MANAGER");
      router.refresh();
    });
  };

  const handleRoleChange = (userId: string, nextRole: "MANAGER" | "ADMIN") => {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await updateRestaurantMemberRoleAction({
        restaurantId,
        userId,
        role: nextRole,
      });
      if (!res.ok) {
        setError(res.error ?? "Failed to update role.");
        return;
      }
      setNotice("Member role updated.");
      router.refresh();
    });
  };

  const handleRemove = (userId: string) => {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await removeRestaurantMemberAction({
        restaurantId,
        userId,
      });
      if (!res.ok) {
        setError(res.error ?? "Failed to remove user.");
        return;
      }
      setNotice("User removed from this restaurant.");
      router.refresh();
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <UserPlusIcon className="size-4" />
          Team &amp; Access
        </CardTitle>
        <CardDescription>
          {scopeLabel ??
            "Enroll a new or existing user into this restaurant. Restaurant Admins can only manage users inside their own restaurant."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {canEdit && (
          <form
            onSubmit={handleEnroll}
            className="grid gap-4 rounded-lg border bg-muted/20 p-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <Field>
              <FieldLabel htmlFor={`member-phone-${restaurantId}`}>
                Phone
              </FieldLabel>
              <PhoneInput
                id={`member-phone-${restaurantId}`}
                onChange={setPhone}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor={`member-email-${restaurantId}`}>
                Email
              </FieldLabel>
              <Input
                id={`member-email-${restaurantId}`}
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="user@example.com"
              />
            </Field>

            <Field>
              <FieldLabel htmlFor={`member-name-${restaurantId}`}>
                Name (new user)
              </FieldLabel>
              <Input
                id={`member-name-${restaurantId}`}
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Optional"
              />
            </Field>

            <Field>
              <FieldLabel htmlFor={`member-role-${restaurantId}`}>
                Restaurant Role
              </FieldLabel>
              <select
                id={`member-role-${restaurantId}`}
                value={role}
                onChange={(event) =>
                  setRole(event.target.value === "ADMIN" ? "ADMIN" : "MANAGER")
                }
                className="border-input bg-background ring-offset-background focus-visible:ring-ring flex h-9 w-full rounded-md border px-3 py-1 text-sm shadow-xs focus-visible:ring-2 focus-visible:outline-none"
              >
                <option value="MANAGER">Manager</option>
                <option value="ADMIN">Restaurant Admin</option>
              </select>
            </Field>

            <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2 lg:col-span-4">
              <FieldDescription>
                Provide phone or email. Existing accounts are reused
                automatically; otherwise a new user account is created.
              </FieldDescription>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Saving..." : "Enroll User"}
              </Button>
            </div>
          </form>
        )}

        {error && (
          <p className="text-destructive text-sm font-medium">{error}</p>
        )}
        {notice && <p className="text-primary text-sm font-medium">{notice}</p>}

        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-muted-foreground border-b text-xs">
              <tr>
                <th className="px-4 py-2.5 text-left font-medium">User</th>
                <th className="px-4 py-2.5 text-left font-medium">Contact</th>
                <th className="px-4 py-2.5 text-left font-medium">Role</th>
                <th className="px-4 py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {members.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="text-muted-foreground px-4 py-5 text-center"
                  >
                    No enrolled users yet.
                  </td>
                </tr>
              ) : (
                members.map((member) => (
                  <tr key={member.userId} className="[&>td]:px-4 [&>td]:py-2.5">
                    <td className="font-medium">
                      <div className="flex flex-wrap items-center gap-2">
                        <span>{member.name ?? "—"}</span>
                        {member.isPrimaryOwner && (
                          <span className="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-[10px] font-semibold">
                            Owner
                          </span>
                        )}
                        {member.isSuspended && (
                          <span className="bg-destructive/10 text-destructive rounded-full px-2 py-0.5 text-[10px] font-semibold">
                            Suspended
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="text-muted-foreground text-xs">
                      {member.phone ?? member.email ?? "—"}
                    </td>
                    <td>
                      {canEdit && !member.isPrimaryOwner ? (
                        <select
                          aria-label={`Role for ${member.name ?? member.userId}`}
                          value={member.role === "ADMIN" ? "ADMIN" : "MANAGER"}
                          disabled={isPending}
                          onChange={(event) =>
                            handleRoleChange(
                              member.userId,
                              event.target.value === "ADMIN"
                                ? "ADMIN"
                                : "MANAGER",
                            )
                          }
                          className="border-input bg-background rounded-md border px-2 py-1 text-xs"
                        >
                          <option value="MANAGER">Manager</option>
                          <option value="ADMIN">Restaurant Admin</option>
                        </select>
                      ) : (
                        <span className="text-xs font-medium">
                          {member.role === "ADMIN"
                            ? "Restaurant Admin"
                            : "Manager"}
                        </span>
                      )}
                    </td>
                    <td className="text-right">
                      {canEdit && !member.isPrimaryOwner ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleRemove(member.userId)}
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2Icon className="mr-1 size-3.5" />
                          Remove
                        </Button>
                      ) : (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
