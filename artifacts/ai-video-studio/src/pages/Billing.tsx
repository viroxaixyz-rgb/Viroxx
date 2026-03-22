import { useState } from "react";
import { useGetSubscription, useCreatePortalSession, useCreateElementsCheckoutSession } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Coins, Zap, CreditCard, Loader2, AlertCircle, CheckCircle2, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

const CREDIT_PACKS = [
  { id: "starter", label: "Starter", credits: 100, price: "$4", highlight: false },
  { id: "creator", label: "Creator", credits: 350, price: "$9", highlight: true, badge: "Best value" },
  { id: "studio", label: "Studio", credits: 1000, price: "$19", highlight: false },
];

export default function Billing() {
  const [, setLocation] = useLocation();
  const { data: subData, isLoading } = useGetSubscription();
  const portalMutation = useCreatePortalSession();
  const checkoutPreflight = useCreateElementsCheckoutSession();
  const [portalError, setPortalError] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const isPro = subData?.isPro ?? false;
  const credits = subData?.credits ?? 0;
  const plan = subData?.plan ?? "free";
  const periodEnd = subData?.currentPeriodEnd
    ? new Date(subData.currentPeriodEnd).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })
    : null;

  const handleCheckout = () => {
    setCheckoutError(null);
    checkoutPreflight.mutate(undefined, {
      onSuccess: () => setLocation("/upgrade/checkout"),
      onError: (err) => {
        const msg = err instanceof Error ? err.message : "Failed to start checkout";
        setCheckoutError(msg.includes("not configured") || msg.includes("503")
          ? "Stripe payments are not yet configured. Contact the administrator."
          : msg);
      },
    });
  };

  const handlePortal = () => {
    setPortalError(null);
    portalMutation.mutate(undefined, {
      onSuccess: (res) => { window.location.href = res.url; },
      onError: (err) => {
        const msg = err instanceof Error ? err.message : "Failed to open billing portal";
        setPortalError(msg.includes("not configured") || msg.includes("503")
          ? "Billing portal is not available. Contact the administrator."
          : msg);
      },
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="px-8 py-8 max-w-3xl">
      <div className="mb-8">
        <h1 className="text-xl font-semibold mb-1">Billing</h1>
        <p className="text-sm text-muted-foreground">
          Manage your plan, credits, and payment method.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl border border-border bg-card p-5"
        >
          <div className="flex items-center gap-2 mb-4">
            <Coins className="w-4 h-4 text-yellow-400" />
            <h2 className="text-sm font-semibold">Credit Balance</h2>
          </div>
          {isPro ? (
            <div>
              <p className="text-3xl font-bold">∞</p>
              <p className="text-xs text-muted-foreground mt-1">Unlimited — Pro plan</p>
            </div>
          ) : (
            <div>
              <p className="text-3xl font-bold">{(credits ?? 0).toLocaleString()}</p>
              <p className="text-xs text-muted-foreground mt-1">Available credits</p>
              <div className="mt-3 w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-yellow-500 to-yellow-400 rounded-full"
                  style={{ width: `${Math.min(100, ((credits ?? 0) / 200) * 100)}%` }}
                />
              </div>
            </div>
          )}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="rounded-xl border border-border bg-card p-5"
        >
          <div className="flex items-center gap-2 mb-4">
            <Zap className="w-4 h-4 text-white" />
            <h2 className="text-sm font-semibold">Current Plan</h2>
          </div>
          <div>
            <p className="text-2xl font-bold capitalize">{plan}</p>
            {periodEnd && (
              <p className="text-xs text-muted-foreground mt-1">Renews {periodEnd}</p>
            )}
            {!isPro && (
              <p className="text-xs text-muted-foreground mt-1">Credits-based access</p>
            )}
          </div>
          {isPro ? (
            <div className="mt-4">
              <Button
                onClick={handlePortal}
                disabled={portalMutation.isPending}
                size="sm"
                variant="outline"
                className="w-full h-8 text-xs"
              >
                {portalMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Manage Subscription"}
              </Button>
              {portalError && <p className="text-xs text-red-400 mt-2">{portalError}</p>}
            </div>
          ) : (
            <div className="mt-4">
              <Button
                onClick={handleCheckout}
                disabled={checkoutPreflight.isPending}
                size="sm"
                className="w-full h-8 text-xs bg-white text-black hover:bg-white/90"
              >
                {checkoutPreflight.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Upgrade to Pro — $29/mo"}
              </Button>
            </div>
          )}
        </motion.div>
      </div>

      {!isPro && (
        <div className="mb-8">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Coins className="w-4 h-4 text-yellow-400" />
            Buy Credits
            <span className="text-xs font-normal text-muted-foreground">one-time, never expires</span>
          </h2>

          <div className="grid grid-cols-3 gap-3">
            {CREDIT_PACKS.map((pack, i) => (
              <motion.div
                key={pack.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + i * 0.05 }}
                className={cn(
                  "relative rounded-xl border p-4 flex flex-col gap-2",
                  pack.highlight ? "bg-yellow-400/10 border-yellow-400/30" : "bg-card border-border"
                )}
              >
                {pack.badge && (
                  <span className="absolute -top-2 left-1/2 -translate-x-1/2 text-[9px] font-bold px-2 py-0.5 rounded-full bg-yellow-400 text-black whitespace-nowrap">
                    {pack.badge}
                  </span>
                )}
                <p className="text-xs text-muted-foreground font-medium">{pack.label}</p>
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-bold">{pack.price}</span>
                </div>
                <div className="flex items-center gap-1">
                  <Coins className="w-3 h-3 text-yellow-400" />
                  <span className="text-xs font-bold text-yellow-400">{pack.credits} credits</span>
                </div>
                <Button
                  onClick={handleCheckout}
                  disabled={checkoutPreflight.isPending}
                  size="sm"
                  className={cn(
                    "w-full h-8 text-xs mt-1",
                    pack.highlight ? "bg-yellow-400 text-black hover:bg-yellow-300" : ""
                  )}
                  variant={pack.highlight ? "default" : "outline"}
                >
                  Buy
                </Button>
              </motion.div>
            ))}
          </div>

          {checkoutError && (
            <div className="flex items-start gap-2 mt-3 p-3 rounded-lg bg-red-400/10 border border-red-400/20">
              <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
              <p className="text-xs text-red-400">{checkoutError}</p>
            </div>
          )}
        </div>
      )}

      <div className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-center gap-2 mb-4">
          <CreditCard className="w-4 h-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold">Payment Method</h2>
        </div>
        {isPro ? (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-green-400" />
              <span className="text-sm text-muted-foreground">Card on file via Stripe</span>
            </div>
            <Button
              onClick={handlePortal}
              disabled={portalMutation.isPending}
              size="sm"
              variant="ghost"
              className="text-xs h-7 gap-1"
            >
              Manage <ArrowRight className="w-3 h-3" />
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No payment method on file. Add one when you purchase credits or upgrade.</p>
        )}
      </div>
    </div>
  );
}
