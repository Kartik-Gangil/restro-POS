"use client";

import { useState } from "react";

import { onboardRestaurantAction } from "@/actions/restaurant.actions";
import { PhoneInput } from "@/components/phone-input";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useServerAction } from "@/hooks/use-server-action";

const ERROR_TEXT: Record<string, string> = {
  OWNER_MISMATCH:
    "That phone and that email belong to two different accounts. Use one of them.",
  OWNER_REQUIRED: "Enter the owner's phone or email.",
};

/** Show the first field error instead of a bare "Validation failed". */
const friendlyError = (
  message: string,
  fieldErrors?: Record<string, string[]>,
): string => {
  const first = fieldErrors ? Object.values(fieldErrors).flat()[0] : undefined;
  return first ?? ERROR_TEXT[message] ?? message;
};

export function OnboardRestaurantForm() {
  const [name, setName] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [city, setCity] = useState("");
  const [error, setError] = useState<string | null>(null);

  const { execute, isPending } = useServerAction(onboardRestaurantAction, {
    redirectTo: "/admin/restaurants",
    refresh: true,
    onError: (message, fieldErrors) =>
      setError(friendlyError(message, fieldErrors)),
  });

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    execute({
      name,
      ownerPhone: ownerPhone || undefined,
      ownerEmail: ownerEmail.trim() || undefined,
      ownerName: ownerName || undefined,
      city: city || undefined,
      country: "IN",
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <Field>
        <FieldLabel htmlFor="name">Restaurant name</FieldLabel>
        <Input
          id="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Vashnavi Cafe"
          required
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="ownerPhone">Owner phone</FieldLabel>
        <PhoneInput
          id="ownerPhone"
          onChange={setOwnerPhone}
          invalid={Boolean(error)}
        />
        <FieldDescription>
          Phone or email is required. An existing manager with this phone or
          email is reused.
        </FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor="ownerEmail">Owner email</FieldLabel>
        <Input
          id="ownerEmail"
          type="email"
          value={ownerEmail}
          onChange={(event) => setOwnerEmail(event.target.value)}
          placeholder="owner@example.com"
          aria-invalid={Boolean(error)}
        />
        <FieldDescription>
          For owners who sign in with email and password.
        </FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor="ownerName">Owner name (optional)</FieldLabel>
        <Input
          id="ownerName"
          value={ownerName}
          onChange={(event) => setOwnerName(event.target.value)}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="city">City (optional)</FieldLabel>
        <Input
          id="city"
          value={city}
          onChange={(event) => setCity(event.target.value)}
        />
      </Field>
      {error ? (
        <FieldDescription className="text-destructive">{error}</FieldDescription>
      ) : null}
      <div>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Onboarding…" : "Onboard restaurant"}
        </Button>
      </div>
    </form>
  );
}
