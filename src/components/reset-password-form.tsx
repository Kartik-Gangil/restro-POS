"use client"

import { useState } from "react"
import Link from "next/link"
import { CoffeeIcon } from "lucide-react"

import { resetPasswordAction } from "@/actions/auth.actions"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useServerAction } from "@/hooks/use-server-action"
import { cn } from "@/lib/utils"
import { resetPasswordSchema } from "@/lib/validators/auth"

const RESET_ERROR_MESSAGES: Record<string, string> = {
  INVALID_RESET_TOKEN:
    "This reset link is invalid, expired, or has already been used. Please request a new one.",
}

const toResetMessage = (raw: string) => RESET_ERROR_MESSAGES[raw] ?? raw

export function ResetPasswordForm({
  token,
  className,
  ...props
}: React.ComponentProps<"div"> & { token: string | null }) {
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const reset = useServerAction(resetPasswordAction, {
    onSuccess: () => {
      setError(null)
      setDone(true)
    },
    onError: (message) => setError(toResetMessage(message)),
  })

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!token) {
      setError("Missing reset token. Please request a new password reset link.")
      return
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.")
      return
    }
    const parsed = resetPasswordSchema.safeParse({ token, password })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your new password")
      return
    }
    setError(null)
    reset.execute(parsed.data)
  }

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <div className="flex flex-col items-center gap-2 text-center">
        <span className="flex size-10 items-center justify-center rounded-md bg-primary/10 text-primary">
          <CoffeeIcon className="size-6" />
        </span>
        <h1 className="text-xl font-bold">Reset your password</h1>
        <FieldDescription>
          Choose a new password for your account.
        </FieldDescription>
      </div>

      {done ? (
        <FieldGroup>
          <FieldDescription className="text-center text-foreground">
            Your password has been updated. You can now sign in with your new
            password.
          </FieldDescription>
          <Field>
            <Link
              href="/login"
              className="inline-flex h-9 w-full items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-xs hover:bg-primary/90"
            >
              Back to sign in
            </Link>
          </Field>
        </FieldGroup>
      ) : !token ? (
        <FieldGroup>
          <FieldDescription className="text-center text-destructive">
            This reset link is missing a valid token. Please request a new one
            from the sign-in page.
          </FieldDescription>
          <Field>
            <Link
              href="/login"
              className="inline-flex h-9 w-full items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-xs hover:bg-primary/90"
            >
              Back to sign in
            </Link>
          </Field>
        </FieldGroup>
      ) : (
        <form onSubmit={handleSubmit} noValidate>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="new-password">New password</FieldLabel>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                placeholder="At least 8 characters"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value)
                  if (error) {
                    setError(null)
                  }
                }}
                aria-invalid={error ? true : undefined}
                disabled={reset.isPending}
                required
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="confirm-password">
                Confirm new password
              </FieldLabel>
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                placeholder="Re-enter your new password"
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value)
                  if (error) {
                    setError(null)
                  }
                }}
                aria-invalid={error ? true : undefined}
                disabled={reset.isPending}
                required
              />
              {error ? (
                <FieldDescription className="text-destructive">
                  {error}
                </FieldDescription>
              ) : null}
            </Field>
            <Field>
              <Button type="submit" disabled={reset.isPending}>
                {reset.isPending ? "Updating password…" : "Update password"}
              </Button>
              <FieldDescription className="text-center">
                <Link href="/login" className="underline">
                  Back to sign in
                </Link>
              </FieldDescription>
            </Field>
          </FieldGroup>
        </form>
      )}
    </div>
  )
}
