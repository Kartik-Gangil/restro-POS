"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CreditCardIcon, LockIcon, Trash2Icon } from "lucide-react";

import {
  deletePaymentConfigAction,
  savePaymentConfigAction,
} from "@/actions/payment-config.actions";
import { Badge } from "@/components/ui/badge";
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
import type { ConfigurablePaymentProvider } from "@/lib/validators/payment-config";
import type { RestaurantPaymentConfigDTO } from "@/services/payment-config.service";

interface ProviderFieldMeta {
  readonly label: string;
  readonly keyIdLabel: string;
  readonly keyIdPlaceholder: string;
  readonly keySecretLabel: string;
  readonly keySecretPlaceholder: string;
  readonly webhookLabel: string;
  readonly webhookPlaceholder: string;
  readonly helpText: string;
}

const PROVIDER_META: Record<ConfigurablePaymentProvider, ProviderFieldMeta> = {
  RAZORPAY: {
    label: "Razorpay",
    keyIdLabel: "Key ID",
    keyIdPlaceholder: "rzp_test_xxxxxxxxxxxx",
    keySecretLabel: "Key Secret",
    keySecretPlaceholder: "Enter Razorpay Key Secret",
    webhookLabel: "Webhook Secret (optional)",
    webhookPlaceholder: "Enter Razorpay webhook secret",
    helpText: "Razorpay Dashboard → Account & Settings → API Keys.",
  },
  PAYTM: {
    label: "Paytm",
    keyIdLabel: "Merchant ID (MID)",
    keyIdPlaceholder: "Enter Paytm MID",
    keySecretLabel: "Merchant Key",
    keySecretPlaceholder: "Enter Paytm Merchant Key",
    webhookLabel: "Checksum / Webhook Secret (optional)",
    webhookPlaceholder: "Enter Paytm webhook verification secret",
    helpText: "Paytm for Business Dashboard → Developer Settings → API Keys.",
  },
  PHONEPE: {
    label: "PhonePe",
    keyIdLabel: "Merchant ID",
    keyIdPlaceholder: "Enter PhonePe Merchant ID",
    keySecretLabel: "Salt Key",
    keySecretPlaceholder: "Enter PhonePe Salt Key",
    webhookLabel: "Salt Index / Webhook Secret (optional)",
    webhookPlaceholder: "e.g. 1 (or webhook signing secret)",
    helpText: "PhonePe Business Dashboard → Developer Settings → API Keys.",
  },
  STRIPE: {
    label: "Stripe",
    keyIdLabel: "Publishable Key",
    keyIdPlaceholder: "pk_test_xxxxxxxxxxxx",
    keySecretLabel: "Secret Key",
    keySecretPlaceholder: "sk_test_xxxxxxxxxxxx",
    webhookLabel: "Webhook Signing Secret (optional)",
    webhookPlaceholder: "whsec_xxxxxxxxxxxx",
    helpText: "Stripe Dashboard → Developers → API Keys & Webhooks.",
  },
  PINE_LABS: {
    label: "Pine Labs",
    keyIdLabel: "Merchant ID",
    keyIdPlaceholder: "Enter Pine Labs Merchant ID",
    keySecretLabel: "Client Secret / Access Key",
    keySecretPlaceholder: "Enter Pine Labs Client Secret",
    webhookLabel: "Webhook Secret (optional)",
    webhookPlaceholder: "Enter Pine Labs webhook secret",
    helpText: "Pine Labs Plural / Online Merchant Portal → API Credentials.",
  },
  MOSAMBEE: {
    label: "Mosambee",
    keyIdLabel: "Merchant ID",
    keyIdPlaceholder: "Enter Mosambee Merchant ID",
    keySecretLabel: "API Key / Password",
    keySecretPlaceholder: "Enter Mosambee API Key or Password",
    webhookLabel: "Webhook Secret (optional)",
    webhookPlaceholder: "Enter Mosambee webhook secret",
    helpText: "Provided by your Mosambee merchant onboarding kit.",
  },
  BHARATPE: {
    label: "BharatPe",
    keyIdLabel: "Merchant ID",
    keyIdPlaceholder: "Enter BharatPe Merchant ID",
    keySecretLabel: "API Token / Secret",
    keySecretPlaceholder: "Enter BharatPe API Token",
    webhookLabel: "Webhook Secret (optional)",
    webhookPlaceholder: "Enter BharatPe webhook secret",
    helpText: "BharatPe Merchant Portal → Integration / API Settings.",
  },
};

export function PaymentProvidersCard({
  restaurantId,
  configs,
}: {
  readonly restaurantId: string;
  readonly configs: readonly RestaurantPaymentConfigDTO[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selected, setSelected] = useState<ConfigurablePaymentProvider>(
    configs.find((c) => c.isDefault)?.provider ?? "RAZORPAY",
  );

  const current = configs.find((c) => c.provider === selected) ?? configs[0];
  const meta = PROVIDER_META[selected];

  const [isEnabled, setIsEnabled] = useState(current?.isEnabled ?? false);
  const [isDefault, setIsDefault] = useState(current?.isDefault ?? false);
  const [mode, setMode] = useState<"TEST" | "LIVE">(current?.mode ?? "TEST");
  const [keyId, setKeyId] = useState("");
  const [keySecret, setKeySecret] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSelect = (provider: ConfigurablePaymentProvider) => {
    const next = configs.find((c) => c.provider === provider);
    setSelected(provider);
    setIsEnabled(next?.isEnabled ?? false);
    setIsDefault(next?.isDefault ?? false);
    setMode(next?.mode ?? "TEST");
    setKeyId("");
    setKeySecret("");
    setWebhookSecret("");
    setError(null);
    setNotice(null);
  };

  const handleSave = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);

    startTransition(async () => {
      const res = await savePaymentConfigAction({
        restaurantId,
        provider: selected,
        isEnabled,
        isDefault,
        mode,
        keyId: keyId.trim() || undefined,
        keySecret: keySecret.trim() || undefined,
        webhookSecret: webhookSecret.trim() || undefined,
      });
      if (!res.ok) {
        setError(res.error ?? "Failed to save configuration.");
        return;
      }
      setNotice(`${meta.label} saved securely (encrypted at rest).`);
      setKeyId("");
      setKeySecret("");
      setWebhookSecret("");
      router.refresh();
    });
  };

  const handleDelete = () => {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await deletePaymentConfigAction({
        restaurantId,
        provider: selected,
      });
      if (!res.ok) {
        setError(res.error ?? "Failed to remove configuration.");
        return;
      }
      setNotice(`${meta.label} configuration removed.`);
      setIsEnabled(false);
      setIsDefault(false);
      setKeyId("");
      setKeySecret("");
      setWebhookSecret("");
      router.refresh();
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <CreditCardIcon className="size-4" />
          Payment Providers
        </CardTitle>
        <CardDescription className="flex items-center gap-1.5">
          <LockIcon className="size-3.5 shrink-0" />
          Restaurant Admin only. Credentials are encrypted with AES-256-GCM in
          DB (Super Admins cannot view or edit these keys).
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="flex flex-wrap gap-2">
          {configs.map((cfg) => (
            <button
              key={cfg.provider}
              type="button"
              onClick={() => handleSelect(cfg.provider)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                selected === cfg.provider
                  ? "border-primary bg-primary/10 text-primary"
                  : "hover:bg-muted"
              }`}
            >
              <span>{PROVIDER_META[cfg.provider].label}</span>
              {cfg.isEnabled && (
                <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                  {cfg.isDefault ? "Default" : "On"}
                </Badge>
              )}
            </button>
          ))}
        </div>

        <form
          onSubmit={handleSave}
          className="grid gap-4 rounded-lg border bg-muted/20 p-4 sm:grid-cols-2"
        >
          <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isEnabled}
                onChange={(e) => setIsEnabled(e.target.checked)}
              />
              Enable {meta.label}
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
              />
              Set as default provider
            </label>
            <select
              aria-label="Mode"
              value={mode}
              onChange={(e) =>
                setMode(e.target.value === "LIVE" ? "LIVE" : "TEST")
              }
              className="border-input bg-background h-8 rounded-md border px-2 text-xs"
            >
              <option value="TEST">TEST mode</option>
              <option value="LIVE">LIVE mode</option>
            </select>
          </div>

          <Field>
            <FieldLabel htmlFor="pg-key-id">{meta.keyIdLabel}</FieldLabel>
            <Input
              id="pg-key-id"
              type="text"
              value={keyId}
              onChange={(e) => setKeyId(e.target.value)}
              placeholder={
                current?.keyIdHint
                  ? `Saved (${current.keyIdHint}) — leave blank to keep`
                  : meta.keyIdPlaceholder
              }
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="pg-key-secret">
              {meta.keySecretLabel}
            </FieldLabel>
            <Input
              id="pg-key-secret"
              type="password"
              autoComplete="new-password"
              value={keySecret}
              onChange={(e) => setKeySecret(e.target.value)}
              placeholder={
                current?.hasKeySecret
                  ? "Saved — leave blank to keep"
                  : meta.keySecretPlaceholder
              }
            />
          </Field>

          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="pg-webhook-secret">
              {meta.webhookLabel}
            </FieldLabel>
            <Input
              id="pg-webhook-secret"
              type="password"
              autoComplete="new-password"
              value={webhookSecret}
              onChange={(e) => setWebhookSecret(e.target.value)}
              placeholder={
                current?.hasWebhookSecret
                  ? "Saved — leave blank to keep"
                  : meta.webhookPlaceholder
              }
            />
            <FieldDescription>
              {meta.helpText} Webhook endpoint:{" "}
              <code>
                /api/customer/webhooks/payments/{selected.toLowerCase()}
              </code>
            </FieldDescription>
          </Field>

          <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-2">
            {current?.isConfigured ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isPending}
                onClick={handleDelete}
                className="text-destructive hover:text-destructive"
              >
                <Trash2Icon className="mr-1 size-3.5" />
                Remove {meta.label}
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving..." : `Save ${meta.label}`}
            </Button>
          </div>
        </form>

        {error && (
          <p className="text-destructive text-sm font-medium">{error}</p>
        )}
        {notice && <p className="text-primary text-sm font-medium">{notice}</p>}
      </CardContent>
    </Card>
  );
}
