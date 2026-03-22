import { useGetCreditsUsage, useGetSubscription } from "@workspace/api-client-react";
import { Loader2, Coins, TrendingDown, TrendingUp, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

const TOOL_LABELS: Record<string, string> = {
  "text-to-video": "Text to Video",
  "image-to-video": "Image to Video",
  "video-to-video": "Video to Video",
  "speech-to-video": "Speech to Video",
  "lip-sync": "Lip Sync",
  "video-editing": "Video Editing",
  "text-to-image": "Text to Image",
  "image-to-image": "Image to Image",
  "image-editing": "Image Editing",
  "text-to-music": "Text to Music",
  "text-to-speech": "Text to Speech",
  "audio-effects": "Audio to Audio",
  "speech-to-text": "Speech to Text",
  "ai-chat": "AI Chat",
  "welcome-bonus": "Welcome Bonus",
  "purchase": "Credit Purchase",
};

const TX_TYPE_COLORS: Record<string, string> = {
  deduct: "text-red-400",
  add: "text-green-400",
  welcome: "text-yellow-400",
};

const TX_TYPE_LABELS: Record<string, string> = {
  deduct: "Used",
  add: "Added",
  welcome: "Welcome",
};

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function Usage() {
  const { data: usageData, isLoading: usageLoading } = useGetCreditsUsage();
  const { data: subData } = useGetSubscription();

  const credits = subData?.credits ?? 0;
  const isPro = subData?.isPro ?? false;

  if (usageLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const totalUsed = usageData?.totalUsed ?? 0;
  const byTool = usageData?.byTool ?? {};
  const transactions = usageData?.transactions ?? [];

  const sortedTools = Object.entries(byTool)
    .sort(([, a], [, b]) => b - a)
    .filter(([, v]) => v > 0);

  const maxUsage = sortedTools[0]?.[1] ?? 1;

  return (
    <div className="px-8 py-8 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-xl font-semibold mb-1">Usage</h1>
        <p className="text-sm text-muted-foreground">
          Detailed breakdown of your credit usage across all AI tools.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl border border-border bg-card p-5"
        >
          <div className="flex items-center gap-1.5 mb-2">
            <TrendingDown className="w-3.5 h-3.5 text-red-400" />
            <p className="text-xs text-muted-foreground font-medium">Total Spent</p>
          </div>
          <div className="flex items-center gap-1.5">
            <Coins className="w-4 h-4 text-yellow-400" />
            <span className="text-3xl font-bold">{totalUsed.toLocaleString()}</span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">credits used</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.04 }}
          className="rounded-xl border border-border bg-card p-5"
        >
          <div className="flex items-center gap-1.5 mb-2">
            <Coins className="w-3.5 h-3.5 text-yellow-400" />
            <p className="text-xs text-muted-foreground font-medium">Remaining</p>
          </div>
          {isPro ? (
            <>
              <span className="text-3xl font-bold">∞</span>
              <p className="text-xs text-muted-foreground mt-1">Pro plan — unlimited</p>
            </>
          ) : (
            <>
              <span className="text-3xl font-bold">{(credits ?? 0).toLocaleString()}</span>
              <p className="text-xs text-muted-foreground mt-1">credits remaining</p>
            </>
          )}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="rounded-xl border border-border bg-card p-5"
        >
          <div className="flex items-center gap-1.5 mb-2">
            <TrendingUp className="w-3.5 h-3.5 text-green-400" />
            <p className="text-xs text-muted-foreground font-medium">Generations</p>
          </div>
          <span className="text-3xl font-bold">
            {transactions.filter((t) => t.type === "deduct").length}
          </span>
          <p className="text-xs text-muted-foreground mt-1">total tool uses</p>
        </motion.div>
      </div>

      {sortedTools.length > 0 ? (
        <div className="mb-8">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-white" />
            Credits used by tool
          </h2>
          <div className="rounded-xl border border-border bg-card p-5 space-y-3">
            {sortedTools.map(([tool, used], i) => (
              <motion.div
                key={tool}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.04 }}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs text-foreground font-medium">{TOOL_LABELS[tool] ?? tool}</span>
                  <div className="flex items-center gap-1">
                    <Coins className="w-2.5 h-2.5 text-yellow-400" />
                    <span className="text-xs font-bold text-yellow-400">{used}</span>
                  </div>
                </div>
                <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full bg-gradient-to-r from-yellow-500 to-yellow-300 rounded-full"
                    initial={{ width: 0 }}
                    animate={{ width: `${(used / maxUsage) * 100}%` }}
                    transition={{ duration: 0.6, delay: i * 0.04 }}
                  />
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      ) : (
        <div className="mb-8 rounded-xl border border-border bg-card p-8 text-center">
          <Coins className="w-8 h-8 text-muted-foreground/40 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">No usage yet. Start creating to see your stats here.</p>
        </div>
      )}

      <div>
        <h2 className="text-sm font-semibold mb-4">Transaction history</h2>
        <div className="rounded-xl border border-border overflow-hidden">
          {transactions.length === 0 ? (
            <div className="p-6 text-center">
              <p className="text-sm text-muted-foreground">No transactions yet.</p>
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-white/3">
                  <th className="text-left text-xs text-muted-foreground font-medium px-4 py-2.5">Tool</th>
                  <th className="text-left text-xs text-muted-foreground font-medium px-4 py-2.5">Date</th>
                  <th className="text-left text-xs text-muted-foreground font-medium px-4 py-2.5">Type</th>
                  <th className="text-right text-xs text-muted-foreground font-medium px-4 py-2.5">Credits</th>
                  <th className="text-right text-xs text-muted-foreground font-medium px-4 py-2.5">Balance</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx, i) => (
                  <tr key={tx.id} className={cn("border-b border-border last:border-0", i % 2 === 0 ? "" : "bg-white/2")}>
                    <td className="px-4 py-3 text-xs font-medium text-foreground">
                      {TOOL_LABELS[tx.tool] ?? tx.tool}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {formatDate(tx.createdAt.toString())}
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn("text-xs font-medium", TX_TYPE_COLORS[tx.type])}>
                        {TX_TYPE_LABELS[tx.type] ?? tx.type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className={cn("text-xs font-bold", tx.type === "deduct" ? "text-red-400" : "text-green-400")}>
                        {tx.type === "deduct" ? "−" : "+"}{tx.creditsUsed}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-xs text-muted-foreground">
                      {tx.creditsAfter.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
