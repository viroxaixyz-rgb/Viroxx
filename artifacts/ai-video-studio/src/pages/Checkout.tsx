import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { loadStripe } from "@stripe/stripe-js";
import { EmbeddedCheckoutProvider, EmbeddedCheckout } from "@stripe/react-stripe-js";
import { useCreateElementsCheckoutSession } from "@workspace/api-client-react";
import { Loader2, ArrowLeft, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Checkout() {
  const [, setLocation] = useLocation();
  const [stripePromise, setStripePromise] = useState<ReturnType<typeof loadStripe> | null>(null);
  const [clientSecret, setClientSecret] = useState<string | null>(null);

  const mutation = useCreateElementsCheckoutSession({
    mutation: {
      onSuccess: (data) => {
        setStripePromise(loadStripe(data.publishableKey));
        setClientSecret(data.clientSecret);
      },
    },
  });

  useEffect(() => {
    mutation.mutate(undefined);
  }, []);

  if (mutation.isPending) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <p className="text-muted-foreground">Setting up secure checkout...</p>
      </div>
    );
  }

  const pageHeader = (
    <div className="flex items-center gap-3 mb-8">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setLocation("/upgrade")}
        className="text-muted-foreground hover:text-white"
      >
        <ArrowLeft className="w-4 h-4 mr-1" /> Back
      </Button>
      <div className="flex-1" />
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <ShieldCheck className="w-4 h-4 text-green-500" />
        Secured by Stripe
      </div>
    </div>
  );

  const pageTitle = (
    <div className="mb-6">
      <h1 className="text-2xl font-display font-bold">Upgrade to Pro</h1>
      <p className="text-muted-foreground mt-1">Unlimited videos, HD export, no watermark — $29/month</p>
    </div>
  );

  if (mutation.isError) {
    const rawMsg = mutation.error instanceof Error ? mutation.error.message : "";
    const isNotConfigured = rawMsg.includes("not configured") || rawMsg.includes("503");
    const errMsg = isNotConfigured
      ? "Stripe payments are not yet set up for this studio. Please contact the administrator."
      : rawMsg || "Failed to initialize checkout. Please try again.";
    return (
      <div className="min-h-screen bg-background">
        <div className="max-w-2xl mx-auto px-4 py-8">
          {pageHeader}
          {pageTitle}
          <div className="rounded-xl bg-amber-400/10 border border-amber-400/20 p-6 text-center">
            <p className="text-amber-400 mb-1 font-medium">Payments not available</p>
            <p className="text-sm text-muted-foreground mb-4">{errMsg}</p>
            <Button variant="outline" onClick={() => setLocation("/upgrade")}>
              <ArrowLeft className="w-4 h-4 mr-2" /> Back to Upgrade
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-2xl mx-auto px-4 py-8">
        {pageHeader}
        {pageTitle}

        {!clientSecret ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : stripePromise && (
          <EmbeddedCheckoutProvider
            stripe={stripePromise}
            options={{ clientSecret }}
          >
            <EmbeddedCheckout />
          </EmbeddedCheckoutProvider>
        )}
      </div>
    </div>
  );
}
