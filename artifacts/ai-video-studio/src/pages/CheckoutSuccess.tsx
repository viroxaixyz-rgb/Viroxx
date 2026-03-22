import { useEffect } from "react";
import { useLocation } from "wouter";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";

export default function CheckoutSuccess() {
  const [, setLocation] = useLocation();

  useEffect(() => {
    const timer = setTimeout(() => {
      setLocation("/dashboard");
    }, 4000);
    return () => clearTimeout(timer);
  }, [setLocation]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-6 px-4">
      <motion.div
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 20 }}
        className="w-20 h-20 rounded-full bg-green-500/20 flex items-center justify-center"
      >
        <CheckCircle2 className="w-10 h-10 text-green-400" />
      </motion.div>

      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.2 }}
        className="text-center"
      >
        <h1 className="text-3xl font-display font-bold mb-2">Welcome to Pro!</h1>
        <p className="text-muted-foreground max-w-sm">
          Your subscription is now active. Enjoy unlimited HD videos, priority rendering, and no watermarks.
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="flex items-center gap-2 text-muted-foreground text-sm"
      >
        <Loader2 className="w-4 h-4 animate-spin" />
        Redirecting to your dashboard...
      </motion.div>

      <Button variant="outline" onClick={() => setLocation("/dashboard")}>
        Go to Dashboard Now
      </Button>
    </div>
  );
}
