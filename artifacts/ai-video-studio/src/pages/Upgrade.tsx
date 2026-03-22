import { useState } from "react";
import { useGetSubscription, useCreatePortalSession, useCreateElementsCheckoutSession } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Loader2, AlertCircle, Coins, Zap, Video, Image, Music, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

const CREDIT_PACKS = [
  {
    id: "starter",
    label: "Starter Pack",
    credits: 100,
    price: "$4",
    priceNote: "one-time",
    highlight: false,
    description: "Top up for occasional use",
  },
  {
    id: "creator",
    label: "Creator Pack",
    credits: 350,
    price: "$9",
    priceNote: "one-time",
    highlight: true,
    badge: "Most Popular",
    description: "Best value for creators",
  },
  {
    id: "studio",
    label: "Studio Pack",
    credits: 1000,
    price: "$19",
    priceNote: "one-time",
    highlight: false,
    description: "High-volume production",
  },
];

const TOOL_CREDIT_COSTS: Array<{ label: string; cost: number; icon: React.ElementType; category: string }> = [
  { label: "Text to Video", cost: 20, icon: Video, category: "video" },
  { label: "Image to Video", cost: 15, icon: Video, category: "video" },
  { label: "Video to Video", cost: 10, icon: Video, category: "video" },
  { label: "Speech to Video", cost: 10, icon: Video, category: "video" },
  { label: "Lip Sync", cost: 10, icon: Video, category: "video" },
  { label: "Video Editing", cost: 5, icon: Video, category: "video" },
  { label: "Text to Image", cost: 5, icon: Image, category: "image" },
  { label: "Image to Image", cost: 5, icon: Image, category: "image" },
  { label: "Image Editing", cost: 5, icon: Image, category: "image" },
  { label: "Text to Music", cost: 5, icon: Music, category: "music" },
  { label: "Text to Speech", cost: 3, icon: Music, category: "music" },
  { label: "Audio to Audio", cost: 3, icon: Music, category: "music" },
  { label: "Speech to Text", cost: 2, icon: Music, category: "music" },
  { label: "AI Chat", cost: 0, icon: MessageSquare, category: "chat" },
];

const PRO_FEATURES = [
  "Unlimited generations — all 13 tools",
  "No credit deductions ever",
  "Priority rendering queue",
  "No watermark on videos",
  "Premium AI voices",
];

export default function Upgrade() {
  const [, setLocation] = useLocation();
  const { data: subData, isLoading: subLoading } = useGetSubscription();
  const portalMutation = useCreatePortalSession();
  const checkoutPreflight = useCreateElementsCheckoutSession();
  const [portalError, setPortalError] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const plan = subData?.plan || "free";
  const isPro = subData?.isPro ?? false;
  const credits = subData?.credits ?? 0;

  const handleCheckout = () => {
    setCheckoutError(null);
    checkoutPreflight.mutate(undefined, {
      onSuccess: () => {
        setLocation("/upgrade/checkout");
      },
      onError: (err) => {
        const msg = err instanceof Error ? err.message : "Failed to start checkout";
        const isNotConfigured = msg.includes("not configured") || msg.includes("503");
        setCheckoutError(
          isNotConfigured
            ? "Stripe payments are not yet set up. Please contact the administrator."
            : msg || "Failed to start checkout. Please try again."
        );
      },
    });
  };

  const handlePortal = () => {
    setPortalError(null);
    portalMutation.mutate(undefined, {
      onSuccess: (res) => {
        window.location.href = res.url;
      },
      onError: (err) => {
        const msg = err instanceof Error ? err.message : "Failed to open billing portal";
        const isNotConfigured = msg.includes("not configured") || msg.includes("503");
        setPortalError(isNotConfigured ? "Billing portal is not available. Please contact the administrator." : msg);
      },
    });
  };

  if (subLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="px-8 py-8 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-xl font-semibold mb-1">Credits & Plans</h1>
        <p className="text-sm text-muted-foreground">
          {isPro
            ? "You're on the Pro plan with unlimited access to all 13 AI tools."
            : `You have ${credits.toLocaleString()} credits. Each tool uses credits — new users get 100 free.`}
        </p>
      </div>

      {!isPro && (
        <div className="mb-10">
          <div className="flex items-center gap-2 mb-4">
            <Coins className="w-4 h-4 text-yellow-400" />
            <h2 className="text-sm font-semibold">Buy Credits</h2>
            <span className="text-xs text-muted-foreground">(one-time purchase, never expires)</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            {CREDIT_PACKS.map((pack, i) => (
              <motion.div
                key={pack.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className={cn(
                  "relative rounded-xl border p-5 flex flex-col gap-3 cursor-default",
                  pack.highlight
                    ? "bg-yellow-400/10 border-yellow-400/30"
                    : "bg-card border-border"
                )}
              >
                {pack.badge && (
                  <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-yellow-400 text-black whitespace-nowrap">
                    {pack.badge}
                  </span>
                )}
                <div>
                  <p className="text-xs text-muted-foreground font-medium mb-1">{pack.label}</p>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-3xl font-bold">{pack.price}</span>
                    <span className="text-xs text-muted-foreground">{pack.priceNote}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5 text-yellow-400" />
                  <span className="text-sm font-semibold text-yellow-400">{pack.credits.toLocaleString()} credits</span>
                </div>
                <p className="text-xs text-muted-foreground">{pack.description}</p>
                <Button
                  onClick={handleCheckout}
                  disabled={checkoutPreflight.isPending}
                  className={cn(
                    "w-full h-9 text-xs font-medium mt-auto",
                    pack.highlight
                      ? "bg-yellow-400 text-black hover:bg-yellow-300"
                      : ""
                  )}
                  variant={pack.highlight ? "default" : "outline"}
                >
                  {checkoutPreflight.isPending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    `Buy ${pack.credits} Credits`
                  )}
                </Button>
              </motion.div>
            ))}
          </div>

          {checkoutError && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-red-400/10 border border-red-400/20 mb-4">
              <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
              <p className="text-xs text-red-400">{checkoutError}</p>
            </div>
          )}
        </div>
      )}

      <div className="mb-10">
        <div className="flex items-center gap-2 mb-4">
          <Zap className="w-4 h-4 text-white" />
          <h2 className="text-sm font-semibold">Pro Plan</h2>
          <span className="text-xs text-muted-foreground">— unlimited access, no credits needed</span>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className={cn(
            "bg-white text-black rounded-xl p-6 flex flex-col md:flex-row gap-6 relative",
            isPro && "ring-2 ring-white"
          )}
        >
          {isPro && (
            <span className="absolute top-4 right-4 text-[10px] font-bold px-2 py-0.5 rounded-md bg-black/10 text-black/60 border border-black/10">
              Active plan
            </span>
          )}
          <div className="flex-1">
            <p className="text-xs text-black/50 uppercase tracking-wider font-medium mb-2">Pro</p>
            <div className="flex items-baseline gap-1 mb-4">
              <span className="text-4xl font-bold">$29</span>
              <span className="text-sm text-black/50">/ month</span>
            </div>
            <ul className="space-y-2">
              {PRO_FEATURES.map((f) => (
                <li key={f} className="flex items-center gap-2 text-sm text-black/80">
                  <CheckCircle2 className="w-3.5 h-3.5 text-black/50 shrink-0" />
                  {f}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col justify-center gap-3 md:w-44">
            {isPro ? (
              <>
                <Button
                  onClick={handlePortal}
                  disabled={portalMutation.isPending}
                  className="w-full h-10 bg-black text-white hover:bg-black/90 text-sm font-medium"
                >
                  {portalMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Manage subscription"}
                </Button>
                {portalError && (
                  <p className="text-xs text-black/50 text-center">{portalError}</p>
                )}
              </>
            ) : (
              <>
                <Button
                  onClick={handleCheckout}
                  disabled={checkoutPreflight.isPending}
                  className="w-full h-10 bg-black text-white hover:bg-black/90 text-sm font-medium"
                >
                  {checkoutPreflight.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Upgrade to Pro"}
                </Button>
                <p className="text-center text-[10px] text-black/40">
                  Secure payment via Stripe. Cancel anytime.
                </p>
              </>
            )}
          </div>
        </motion.div>
      </div>

      <div>
        <h2 className="text-sm font-semibold mb-4">Credit cost per tool</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
          {TOOL_CREDIT_COSTS.map((tool) => {
            const Icon = tool.icon;
            return (
              <div
                key={tool.label}
                className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-card border border-border"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Icon className="w-3 h-3 text-muted-foreground shrink-0" />
                  <span className="text-xs text-foreground truncate">{tool.label}</span>
                </div>
                <div className="flex items-center gap-1 ml-2 shrink-0">
                  {tool.cost === 0 ? (
                    <>
                      <Zap className="w-2.5 h-2.5 text-green-400" />
                      <span className="text-xs font-semibold text-green-400">Free</span>
                    </>
                  ) : (
                    <>
                      <Coins className="w-2.5 h-2.5 text-yellow-400" />
                      <span className="text-xs font-semibold text-yellow-400">{tool.cost}</span>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {isPro && (
          <p className="text-xs text-muted-foreground mt-3 text-center">
            Pro plan — no credit deductions on any tool.
          </p>
        )}
      </div>
    </div>
  );
}
