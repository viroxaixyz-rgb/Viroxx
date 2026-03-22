import { useState, useEffect } from "react";
import { useLanguage, LANGUAGES, type Language } from "@/context/LanguageContext";
import { Moon, Sun, Globe, Layout, Bell, Palette, ChevronDown, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

function ToggleSetting({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between py-3">
      <div className="flex-1 min-w-0 pr-4">
        <p className="text-sm font-medium text-foreground">{label}</p>
        {description && <p className="text-xs text-muted-foreground mt-0.5">{description}</p>}
      </div>
      <button
        onClick={() => onChange(!value)}
        className={cn(
          "relative w-10 h-5 rounded-full transition-all shrink-0",
          value ? "bg-white" : "bg-white/20"
        )}
        role="switch"
        aria-checked={value}
      >
        <span
          className={cn(
            "absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-black transition-transform",
            value ? "translate-x-5" : "translate-x-0"
          )}
        />
      </button>
    </div>
  );
}

function Section({ icon: Icon, title, children }: { icon: React.ElementType; title: string; children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl border border-border bg-card p-5 mb-4"
    >
      <div className="flex items-center gap-2 mb-4">
        <Icon className="w-4 h-4 text-muted-foreground" />
        <h2 className="text-sm font-semibold">{title}</h2>
      </div>
      <div className="divide-y divide-border">
        {children}
      </div>
    </motion.div>
  );
}

export default function Settings() {
  const { language, setLanguage } = useLanguage();
  const [langOpen, setLangOpen] = useState(false);

  const [compactSidebar, setCompactSidebar] = useState(() =>
    localStorage.getItem("ai-studio-compact-sidebar") === "true"
  );
  const [showCreditCosts, setShowCreditCosts] = useState(() =>
    localStorage.getItem("ai-studio-show-costs") !== "false"
  );
  const [autoSaveProjects, setAutoSaveProjects] = useState(() =>
    localStorage.getItem("ai-studio-auto-save") !== "false"
  );
  const [generationNotifs, setGenerationNotifs] = useState(() =>
    localStorage.getItem("ai-studio-gen-notifs") !== "false"
  );
  const [creditAlerts, setCreditAlerts] = useState(() =>
    localStorage.getItem("ai-studio-credit-alerts") !== "false"
  );
  const [reducedMotion, setReducedMotion] = useState(() =>
    localStorage.getItem("ai-studio-reduced-motion") === "true"
  );

  useEffect(() => { localStorage.setItem("ai-studio-compact-sidebar", String(compactSidebar)); }, [compactSidebar]);
  useEffect(() => { localStorage.setItem("ai-studio-show-costs", String(showCreditCosts)); }, [showCreditCosts]);
  useEffect(() => { localStorage.setItem("ai-studio-auto-save", String(autoSaveProjects)); }, [autoSaveProjects]);
  useEffect(() => { localStorage.setItem("ai-studio-gen-notifs", String(generationNotifs)); }, [generationNotifs]);
  useEffect(() => { localStorage.setItem("ai-studio-credit-alerts", String(creditAlerts)); }, [creditAlerts]);
  useEffect(() => { localStorage.setItem("ai-studio-reduced-motion", String(reducedMotion)); }, [reducedMotion]);

  const selectedLang = LANGUAGES.find((l) => l.code === language);

  return (
    <div className="px-8 py-8 max-w-2xl">
      <div className="mb-8">
        <h1 className="text-xl font-semibold mb-1">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Customize your Virox AI experience.
        </p>
      </div>

      <Section icon={Globe} title="Language">
        <div className="py-3">
          <div className="flex items-center justify-between mb-2">
            <div>
              <p className="text-sm font-medium text-foreground">App Language</p>
              <p className="text-xs text-muted-foreground mt-0.5">Changes the sidebar and interface language</p>
            </div>
            <div className="relative">
              <button
                onClick={() => setLangOpen(!langOpen)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border bg-card text-sm hover:bg-white/5 transition-colors"
              >
                <span>{selectedLang?.flag}</span>
                <span>{selectedLang?.label}</span>
                <ChevronDown className={cn("w-3.5 h-3.5 text-muted-foreground transition-transform", langOpen && "rotate-180")} />
              </button>
              {langOpen && (
                <div className="absolute right-0 top-full mt-1.5 z-50 w-44 rounded-xl border border-border bg-popover shadow-xl overflow-hidden">
                  {LANGUAGES.map((lang) => (
                    <button
                      key={lang.code}
                      onClick={() => { setLanguage(lang.code as Language); setLangOpen(false); }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm hover:bg-white/5 transition-colors text-left"
                    >
                      <span className="text-base">{lang.flag}</span>
                      <span className="flex-1">{lang.label}</span>
                      {lang.code === language && <Check className="w-3.5 h-3.5 text-white" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </Section>

      <Section icon={Layout} title="Interface">
        <ToggleSetting
          label="Show credit costs in sidebar"
          description="Display credit cost next to each tool name"
          value={showCreditCosts}
          onChange={setShowCreditCosts}
        />
        <ToggleSetting
          label="Compact sidebar"
          description="Reduce spacing in the navigation sidebar"
          value={compactSidebar}
          onChange={setCompactSidebar}
        />
        <ToggleSetting
          label="Reduced motion"
          description="Minimize animations and transitions"
          value={reducedMotion}
          onChange={setReducedMotion}
        />
      </Section>

      <Section icon={Bell} title="Notifications">
        <ToggleSetting
          label="Generation complete alerts"
          description="Show a notification when your video or image is ready"
          value={generationNotifs}
          onChange={setGenerationNotifs}
        />
        <ToggleSetting
          label="Low credit alerts"
          description="Warn when your credit balance drops below 10"
          value={creditAlerts}
          onChange={setCreditAlerts}
        />
      </Section>

      <Section icon={Palette} title="Projects">
        <ToggleSetting
          label="Auto-save to My Projects"
          description="Automatically save all generations to your project library"
          value={autoSaveProjects}
          onChange={setAutoSaveProjects}
        />
      </Section>

      <div className="mt-6 text-center">
        <p className="text-xs text-muted-foreground">
          Virox AI · Settings are saved locally in your browser
        </p>
      </div>
    </div>
  );
}
