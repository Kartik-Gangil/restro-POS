"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"

import { CoffeeIcon } from "lucide-react"

import {
  startLoginAction,
  verifyPinAction,
} from "@/actions/pin.actions"
import {
  emailLoginAction,
  emailSignupAction,
  requestPasswordResetAction,
  verifyFirebaseAction,
} from "@/actions/auth.actions"
import { PhoneInput } from "@/components/phone-input"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useServerAction } from "@/hooks/use-server-action"
import { cn } from "@/lib/utils"
import {
  emailLoginSchema,
  emailSignupSchema,
  forgotPasswordSchema,
} from "@/lib/validators/auth"
import { phoneSchema } from "@/lib/validators/shared"
import {
  initFirebaseClient,
  signInWithPhoneNumber,
  RecaptchaVerifier,
  getFirebaseAuth,
} from "@/lib/firebase-client"
import type { ConfirmationResult } from "firebase/auth"

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  OTP_USER_NOT_FOUND:
    "This phone number isn't registered. Ask your administrator to add you.",
  PIN_INVALID: "Incorrect PIN.",
  PIN_LOCKED: "Too many attempts. Use a one-time code to sign in.",
  FB_AUTH_ERROR: "Failed to verify with Firebase. Please try again.",
  EMAIL_ALREADY_IN_USE:
    "An account with this email already exists. Try signing in instead.",
  INVALID_EMAIL_CREDENTIALS: "Incorrect email or password.",
}

const toAuthMessage = (raw: string) => AUTH_ERROR_MESSAGES[raw] ?? raw

type Step = "phone" | "pin" | "code"
type AuthMethod = "phone" | "email"
type EmailMode = "signup" | "login" | "forgot"

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const router = useRouter()
  const [authMethod, setAuthMethod] = useState<AuthMethod>("phone")
  const [emailMode, setEmailMode] = useState<EmailMode>("signup")
  const [step, setStep] = useState<Step>("phone")
  const [phone, setPhone] = useState("")
  const [pin, setPin] = useState("")
  const [code, setCode] = useState("")
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [sendingSms, setSendingSms] = useState(false)
  const [resetSent, setResetSent] = useState(false)

  // Firebase confirmation result (returned by signInWithPhoneNumber)
  const confirmationRef = useRef<ConfirmationResult | null>(null)
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null)
  // Hidden container for the invisible reCAPTCHA verifier.
  // Must stay in the DOM (not display:none) so MutationObserver can measure it.
  const recaptchaContainerRef = useRef<HTMLDivElement>(null)

  const clearRecaptcha = useCallback(() => {
    if (recaptchaVerifierRef.current) {
      try {
        recaptchaVerifierRef.current.clear()
      } catch {
        // Ignore cleanup errors if the widget was already torn down.
      }
      recaptchaVerifierRef.current = null
    }
    recaptchaContainerRef.current?.replaceChildren()
  }, [])

  useEffect(() => clearRecaptcha, [clearRecaptcha])

  /** Trigger Firebase to send the SMS OTP to the entered phone number. */
  const handleSendFirebaseOtp = useCallback(async () => {
    setSendingSms(true)
    setError(null)
    try {
      const { auth } = initFirebaseClient()
      if (!recaptchaContainerRef.current) {
        throw new Error("reCAPTCHA container not mounted")
      }
      clearRecaptcha()
      const appVerifier = new RecaptchaVerifier(
        auth,
        recaptchaContainerRef.current,
        { size: "invisible" }
      )
      recaptchaVerifierRef.current = appVerifier
      const confirmation = await signInWithPhoneNumber(auth, phone, appVerifier)
      confirmationRef.current = confirmation
      setPin("")
      setCode("")
      setStep("code")
    } catch (error: unknown) {
      clearRecaptcha()
      const msg =
        error instanceof Error
          ? error.message.includes("Firebase client config is not set")
            ? "SMS login is not configured. Please contact your administrator."
            : error.message
          : "Failed to send verification code."
      setError(msg)
    } finally {
      setSendingSms(false)
    }
  }, [phone, clearRecaptcha])

  const start = useServerAction(startLoginAction, {
    onSuccess: (data) => {
      setError(null)
      if (data?.method === "pin") {
        setStep("pin")
      } else {
        void handleSendFirebaseOtp()
      }
    },
    onError: (message) => setError(toAuthMessage(message)),
  })

  const verifyPin = useServerAction(verifyPinAction, {
    onSuccess: (data) => {
      router.push(data?.redirectTo ?? "/dashboard")
    },
    onError: (message) => {
      setError(toAuthMessage(message))
      if (message === "PIN_LOCKED") {
        // Steer to Firebase OTP flow
        void handleSendFirebaseOtp()
      }
    },
  })

  const verifyFirebase = useServerAction(verifyFirebaseAction, {
    onSuccess: (data) => {
      router.push(data?.redirectTo ?? "/dashboard")
    },
    onError: (message) => setError(toAuthMessage(message)),
  })

  const emailSignup = useServerAction(emailSignupAction, {
    redirectTo: "/dashboard",
    onError: (message) => setError(toAuthMessage(message)),
  })

  const emailLogin = useServerAction(emailLoginAction, {
    onSuccess: (data) => {
      router.push(data?.redirectTo ?? "/dashboard")
    },
    onError: (message) => setError(toAuthMessage(message)),
  })

  const forgotPassword = useServerAction(requestPasswordResetAction, {
    onSuccess: () => {
      setError(null)
      setResetSent(true)
    },
    onError: (message) => setError(toAuthMessage(message)),
  })

  const handlePhoneSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const parsed = phoneSchema.safeParse(phone)
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a valid phone number")
      return
    }
    setError(null)
    start.execute({ phone })
  }

  const handlePinSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!/^\d{4,6}$/.test(pin)) {
      setError("Enter your 4–6 digit PIN")
      return
    }
    setError(null)
    verifyPin.execute({ phone, pin })
  }

  const handleCodeSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!/^\d{6}$/.test(code)) {
      setError("Enter the 6-digit code")
      return
    }
    setError(null)
    try {
      const confirmation = confirmationRef.current
      if (!confirmation) {
        setError("No verification session. Please request a new code.")
        return
      }
      await confirmation.confirm(code)
      const firebaseUser = getFirebaseAuth().currentUser
      if (!firebaseUser) {
        setError("No authenticated user. Please try again.")
        return
      }
      const idToken = await firebaseUser.getIdToken()
      verifyFirebase.execute({ idToken })
    } catch (error: unknown) {
      const msg =
        error instanceof Error
          ? error.message.includes("code") || error.message.includes("verification")
            ? "Incorrect verification code."
            : error.message
          : "Verification failed."
      setError(msg)
    }
  }

  const changeNumber = () => {
    clearRecaptcha()
    confirmationRef.current = null
    setPin("")
    setCode("")
    setError(null)
    setStep("phone")
  }

  const handleAuthMethodChange = (next: string) => {
    if (next !== "phone" && next !== "email") {
      return
    }
    setError(null)
    setAuthMethod(next)
  }

  const toggleEmailMode = () => {
    setError(null)
    setPassword("")
    setResetSent(false)
    setEmailMode((prev) => (prev === "signup" ? "login" : "signup"))
  }

  const openForgotPassword = () => {
    setError(null)
    setPassword("")
    setResetSent(false)
    setEmailMode("forgot")
  }

  const handleEmailSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (emailMode === "forgot") {
      const parsed = forgotPasswordSchema.safeParse({ email })
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? "Enter a valid email")
        return
      }
      setError(null)
      forgotPassword.execute(parsed.data)
      return
    }
    if (emailMode === "signup") {
      const parsed = emailSignupSchema.safeParse({ name, email, password })
      if (!parsed.success) {
        setError(
          parsed.error.issues[0]?.message ?? "Check your signup details"
        )
        return
      }
      setError(null)
      emailSignup.execute(parsed.data)
      return
    }

    const parsed = emailLoginSchema.safeParse({ email, password })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your email and password")
      return
    }
    setError(null)
    emailLogin.execute(parsed.data)
  }

  const emailBusy = emailSignup.isPending || emailLogin.isPending || forgotPassword.isPending

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      {/* Hidden container for Firebase reCAPTCHA verifier (invisible badge). */}
      <div ref={recaptchaContainerRef} className="absolute -top-[9999px] -left-[9999px] w-[1px] h-[1px] overflow-hidden" />
      <div className="flex flex-col items-center gap-2 text-center">
        <span className="flex size-10 items-center justify-center rounded-md bg-primary/10 text-primary">
          <CoffeeIcon className="size-6" />
        </span>
        <h1 className="text-xl font-bold">Sign in to Vashnavi Cafe</h1>
        <FieldDescription>
          Manage Vashnavi Cafe&apos;s orders, inventory, and billing in one place.
        </FieldDescription>
      </div>

      <Tabs
        value={authMethod}
        onValueChange={handleAuthMethodChange}
        className="gap-4"
      >
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="phone">Phone OTP</TabsTrigger>
          <TabsTrigger value="email">Email &amp; Password</TabsTrigger>
        </TabsList>

        <TabsContent value="phone">
          {step === "phone" ? (
            <form onSubmit={handlePhoneSubmit}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="phone">Phone number</FieldLabel>
                  <PhoneInput
                    id="phone"
                    initialValue={phone || undefined}
                    onChange={(value) => {
                      setPhone(value)
                      if (error) {
                        setError(null)
                      }
                    }}
                    invalid={Boolean(error)}
                    disabled={start.isPending || sendingSms}
                  />
                  <FieldDescription>
                    Enter your PIN, or we&apos;ll text you a one-time code.
                  </FieldDescription>
                  {error ? (
                    <FieldDescription className="text-destructive">
                      {error}
                    </FieldDescription>
                  ) : null}
                </Field>
                <Field>
                  <Button type="submit" disabled={start.isPending || sendingSms}>
                    {sendingSms
                      ? "Sending code…"
                      : start.isPending
                        ? "Please wait…"
                        : "Continue"}
                  </Button>
                </Field>
              </FieldGroup>
            </form>
          ) : null}

          {step === "pin" ? (
            <form onSubmit={handlePinSubmit}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="pin">PIN</FieldLabel>
                  <Input
                    id="pin"
                    type="password"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={6}
                    placeholder="••••••"
                    value={pin}
                    onChange={(event) => {
                      setPin(event.target.value.replace(/\D/g, "").slice(0, 6))
                      if (error) {
                        setError(null)
                      }
                    }}
                    aria-invalid={error ? true : undefined}
                    autoFocus
                  />
                  <FieldDescription>
                    Signing in as {phone}.{" "}
                    <button
                      type="button"
                      className="underline"
                      onClick={changeNumber}
                    >
                      Change number
                    </button>
                  </FieldDescription>
                  {error ? (
                    <FieldDescription className="text-destructive">
                      {error}
                    </FieldDescription>
                  ) : null}
                </Field>
                <Field>
                  <Button type="submit" disabled={verifyPin.isPending || sendingSms}>
                    {verifyPin.isPending ? "Verifying…" : "Sign in"}
                  </Button>
                  <FieldDescription className="text-center">
                    Forgot your PIN?{" "}
                    <button
                      type="button"
                      className="underline"
                      onClick={() => void handleSendFirebaseOtp()}
                      disabled={sendingSms}
                    >
                      {sendingSms ? "Sending code…" : "Sign in with a code instead"}
                    </button>
                  </FieldDescription>
                </Field>
              </FieldGroup>
            </form>
          ) : null}

          {step === "code" ? (
            <form onSubmit={handleCodeSubmit}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="code">Verification code</FieldLabel>
                  <Input
                    id="code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="123456"
                    value={code}
                    onChange={(event) => {
                      setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                      if (error) {
                        setError(null)
                      }
                    }}
                    aria-invalid={error ? true : undefined}
                    autoFocus
                  />
                  <FieldDescription>
                    Sent to {phone}.{" "}
                    <button
                      type="button"
                      className="underline"
                      onClick={changeNumber}
                    >
                      Change number
                    </button>
                  </FieldDescription>
                  {error ? (
                    <FieldDescription className="text-destructive">
                      {error}
                    </FieldDescription>
                  ) : null}
                </Field>
                <Field>
                  <Button type="submit" disabled={verifyFirebase.isPending || sendingSms}>
                    {verifyFirebase.isPending ? "Verifying…" : "Verify & continue"}
                  </Button>
                  <FieldDescription className="text-center">
                    Didn&apos;t get it?{" "}
                    <button
                      type="button"
                      className="underline"
                      onClick={() => void handleSendFirebaseOtp()}
                      disabled={sendingSms || verifyFirebase.isPending}
                    >
                      {sendingSms ? "Sending code…" : "Resend code"}
                    </button>
                  </FieldDescription>
                </Field>
              </FieldGroup>
            </form>
          ) : null}
        </TabsContent>

        <TabsContent value="email">
          <form onSubmit={handleEmailSubmit} noValidate>
            <FieldGroup>
              {emailMode === "signup" ? (
                <Field>
                  <FieldLabel htmlFor="signup-name">Name (optional)</FieldLabel>
                  <Input
                    id="signup-name"
                    type="text"
                    autoComplete="name"
                    placeholder="Your name"
                    value={name}
                    onChange={(event) => {
                      setName(event.target.value)
                      if (error) {
                        setError(null)
                      }
                    }}
                    disabled={emailBusy}
                  />
                </Field>
              ) : null}
              <Field>
                <FieldLabel htmlFor="auth-email">Email</FieldLabel>
                <Input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value)
                    if (error) {
                      setError(null)
                    }
                  }}
                  aria-invalid={error ? true : undefined}
                  disabled={emailBusy}
                  required
                />
              </Field>
              {emailMode !== "forgot" ? (
                <Field>
                  <div className="flex items-center justify-between">
                    <FieldLabel htmlFor="auth-password">Password</FieldLabel>
                    {emailMode === "login" ? (
                      <button
                        type="button"
                        className="text-xs text-muted-foreground underline hover:text-foreground"
                        onClick={openForgotPassword}
                        disabled={emailBusy}
                      >
                        Forgot password?
                      </button>
                    ) : null}
                  </div>
                  <Input
                    id="auth-password"
                    type="password"
                    autoComplete={
                      emailMode === "signup" ? "new-password" : "current-password"
                    }
                    placeholder={
                      emailMode === "signup" ? "At least 8 characters" : "••••••••"
                    }
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value)
                      if (error) {
                        setError(null)
                      }
                    }}
                    aria-invalid={error ? true : undefined}
                    disabled={emailBusy}
                    required
                  />
                  {error ? (
                    <FieldDescription className="text-destructive">
                      {error}
                    </FieldDescription>
                  ) : null}
                </Field>
              ) : (
                <>
                  {error ? (
                    <FieldDescription className="text-destructive">
                      {error}
                    </FieldDescription>
                  ) : null}
                  {resetSent ? (
                    <FieldDescription className="text-foreground">
                      If an account exists for that email, a password reset link
                      has been sent. Check your inbox (valid for 30 minutes).
                    </FieldDescription>
                  ) : (
                    <FieldDescription>
                      Enter your registered email and we&apos;ll send you a
                      password reset link.
                    </FieldDescription>
                  )}
                </>
              )}
              <Field>
                <Button type="submit" disabled={emailBusy}>
                  {forgotPassword.isPending
                    ? "Sending reset link…"
                    : emailSignup.isPending
                      ? "Creating account…"
                      : emailLogin.isPending
                        ? "Signing in…"
                        : emailMode === "forgot"
                          ? resetSent
                            ? "Resend reset link"
                            : "Send reset link"
                          : emailMode === "signup"
                            ? "Create account"
                            : "Sign in"}
                </Button>
                <FieldDescription className="text-center">
                  {emailMode === "forgot" ? (
                    <button
                      type="button"
                      className="underline"
                      onClick={() => {
                        setError(null)
                        setResetSent(false)
                        setEmailMode("login")
                      }}
                      disabled={emailBusy}
                    >
                      Back to sign in
                    </button>
                  ) : emailMode === "signup" ? (
                    <>
                      Already have an account?{" "}
                      <button
                        type="button"
                        className="underline"
                        onClick={toggleEmailMode}
                        disabled={emailBusy}
                      >
                        Sign in
                      </button>
                    </>
                  ) : (
                    <>
                      New here?{" "}
                      <button
                        type="button"
                        className="underline"
                        onClick={toggleEmailMode}
                        disabled={emailBusy}
                      >
                        Create an account
                      </button>
                    </>
                  )}
                </FieldDescription>
              </Field>
            </FieldGroup>
          </form>
        </TabsContent>
      </Tabs>

      <FieldDescription className="px-6 text-center">
        By continuing, you agree to our <a href="#">Terms of Service</a> and{" "}
        <a href="#">Privacy Policy</a>.
      </FieldDescription>
    </div>
  )
}
