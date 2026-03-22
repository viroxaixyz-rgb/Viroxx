import { Smile } from "lucide-react";
import { SplitToolPage, PageHeader, ComingSoon } from "@/components/ToolPageShell";

export default function LipSync() {
  const leftPanel = (
    <div className="flex flex-col h-full gap-6">
      <PageHeader icon={Smile} title="Lip Sync" subtitle="Sync lip movements to any audio track" accent="#60a5fa" creditCost={10} />
      <ComingSoon
        title="Lip Sync"
        description="Upload a video and audio file to automatically synchronize the character's lip movements to any audio track."
      />
    </div>
  );

  const rightPanel = (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed" style={{ borderColor: "rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.01)", minHeight: "60vh" }}>
      <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "rgba(59,130,246,0.06)", border: "1px solid rgba(59,130,246,0.15)" }}>
        <Smile className="w-5 h-5 text-blue-400/30" />
      </div>
      <p className="text-sm text-white/20 text-center">Lip-synced video will appear here</p>
    </div>
  );

  return <SplitToolPage left={leftPanel} right={rightPanel} />;
}
