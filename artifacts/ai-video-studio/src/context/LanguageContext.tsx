import { createContext, useContext, useState, useCallback, type ReactNode } from "react";

export type Language = "en" | "fr" | "de" | "es" | "hi" | "pt" | "ja" | "zh" | "ar";

export const LANGUAGES: Array<{ code: Language; label: string; flag: string }> = [
  { code: "en", label: "English", flag: "🇺🇸" },
  { code: "fr", label: "Français", flag: "🇫🇷" },
  { code: "de", label: "Deutsch", flag: "🇩🇪" },
  { code: "es", label: "Español", flag: "🇪🇸" },
  { code: "hi", label: "हिंदी", flag: "🇮🇳" },
  { code: "pt", label: "Português", flag: "🇧🇷" },
  { code: "ja", label: "日本語", flag: "🇯🇵" },
  { code: "zh", label: "中文", flag: "🇨🇳" },
  { code: "ar", label: "العربية", flag: "🇸🇦" },
];

const TRANSLATIONS: Record<Language, Record<string, string>> = {
  en: {
    "nav.studio": "Studio",
    "nav.models": "Models Market",
    "nav.pricing": "Pricing",
    "nav.billing": "Billing",
    "nav.usage": "Usage",
    "nav.settings": "Settings",
    "nav.projects": "My Projects",
    "nav.upgrade": "Get Credits & Pro",
    "nav.manage": "Manage Plan",
    "nav.chat": "Chat",
    "credits.label": "Credits",
    "credits.getMore": "Get more credits →",
    "credits.unlimited": "Pro Plan · Unlimited",
    "video.label": "Video Generation",
    "image.label": "Image Generation",
    "music.label": "Music Generation",
  },
  fr: {
    "nav.studio": "Studio",
    "nav.models": "Marché des modèles",
    "nav.pricing": "Tarifs",
    "nav.billing": "Facturation",
    "nav.usage": "Utilisation",
    "nav.settings": "Paramètres",
    "nav.projects": "Mes projets",
    "nav.upgrade": "Obtenir des crédits",
    "nav.manage": "Gérer l'abonnement",
    "nav.chat": "Discussion",
    "credits.label": "Crédits",
    "credits.getMore": "Obtenir plus →",
    "credits.unlimited": "Plan Pro · Illimité",
    "video.label": "Génération vidéo",
    "image.label": "Génération d'images",
    "music.label": "Génération musicale",
  },
  de: {
    "nav.studio": "Studio",
    "nav.models": "Modellmarkt",
    "nav.pricing": "Preise",
    "nav.billing": "Abrechnung",
    "nav.usage": "Nutzung",
    "nav.settings": "Einstellungen",
    "nav.projects": "Meine Projekte",
    "nav.upgrade": "Credits kaufen",
    "nav.manage": "Plan verwalten",
    "nav.chat": "Chat",
    "credits.label": "Credits",
    "credits.getMore": "Mehr kaufen →",
    "credits.unlimited": "Pro-Plan · Unbegrenzt",
    "video.label": "Videoerzeugung",
    "image.label": "Bilderzeugung",
    "music.label": "Musikerzeugung",
  },
  es: {
    "nav.studio": "Estudio",
    "nav.models": "Mercado de modelos",
    "nav.pricing": "Precios",
    "nav.billing": "Facturación",
    "nav.usage": "Uso",
    "nav.settings": "Ajustes",
    "nav.projects": "Mis proyectos",
    "nav.upgrade": "Obtener créditos",
    "nav.manage": "Gestionar plan",
    "nav.chat": "Chat",
    "credits.label": "Créditos",
    "credits.getMore": "Obtener más →",
    "credits.unlimited": "Plan Pro · Ilimitado",
    "video.label": "Generación de video",
    "image.label": "Generación de imágenes",
    "music.label": "Generación musical",
  },
  hi: {
    "nav.studio": "स्टूडियो",
    "nav.models": "मॉडल बाज़ार",
    "nav.pricing": "मूल्य निर्धारण",
    "nav.billing": "बिलिंग",
    "nav.usage": "उपयोग",
    "nav.settings": "सेटिंग्स",
    "nav.projects": "मेरे प्रोजेक्ट",
    "nav.upgrade": "क्रेडिट पाएं",
    "nav.manage": "प्लान प्रबंधित करें",
    "nav.chat": "चैट",
    "credits.label": "क्रेडिट",
    "credits.getMore": "और क्रेडिट पाएं →",
    "credits.unlimited": "प्रो प्लान · असीमित",
    "video.label": "वीडियो निर्माण",
    "image.label": "छवि निर्माण",
    "music.label": "संगीत निर्माण",
  },
  pt: {
    "nav.studio": "Estúdio",
    "nav.models": "Mercado de modelos",
    "nav.pricing": "Preços",
    "nav.billing": "Faturamento",
    "nav.usage": "Uso",
    "nav.settings": "Configurações",
    "nav.projects": "Meus projetos",
    "nav.upgrade": "Obter créditos",
    "nav.manage": "Gerenciar plano",
    "nav.chat": "Chat",
    "credits.label": "Créditos",
    "credits.getMore": "Obter mais →",
    "credits.unlimited": "Plano Pro · Ilimitado",
    "video.label": "Geração de vídeo",
    "image.label": "Geração de imagens",
    "music.label": "Geração musical",
  },
  ja: {
    "nav.studio": "スタジオ",
    "nav.models": "モデルマーケット",
    "nav.pricing": "料金",
    "nav.billing": "請求",
    "nav.usage": "使用状況",
    "nav.settings": "設定",
    "nav.projects": "マイプロジェクト",
    "nav.upgrade": "クレジットを取得",
    "nav.manage": "プランを管理",
    "nav.chat": "チャット",
    "credits.label": "クレジット",
    "credits.getMore": "もっと取得 →",
    "credits.unlimited": "プロプラン · 無制限",
    "video.label": "動画生成",
    "image.label": "画像生成",
    "music.label": "音楽生成",
  },
  zh: {
    "nav.studio": "工作室",
    "nav.models": "模型市场",
    "nav.pricing": "定价",
    "nav.billing": "账单",
    "nav.usage": "使用情况",
    "nav.settings": "设置",
    "nav.projects": "我的项目",
    "nav.upgrade": "获取积分",
    "nav.manage": "管理计划",
    "nav.chat": "聊天",
    "credits.label": "积分",
    "credits.getMore": "获取更多 →",
    "credits.unlimited": "专业版 · 无限制",
    "video.label": "视频生成",
    "image.label": "图像生成",
    "music.label": "音乐生成",
  },
  ar: {
    "nav.studio": "الاستوديو",
    "nav.models": "سوق النماذج",
    "nav.pricing": "الأسعار",
    "nav.billing": "الفواتير",
    "nav.usage": "الاستخدام",
    "nav.settings": "الإعدادات",
    "nav.projects": "مشاريعي",
    "nav.upgrade": "احصل على اعتمادات",
    "nav.manage": "إدارة الخطة",
    "nav.chat": "دردشة",
    "credits.label": "اعتمادات",
    "credits.getMore": "احصل على المزيد →",
    "credits.unlimited": "الخطة الاحترافية · غير محدود",
    "video.label": "توليد الفيديو",
    "image.label": "توليد الصور",
    "music.label": "توليد الموسيقى",
  },
};

interface LanguageContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  language: "en",
  setLanguage: () => {},
  t: (k) => k,
});

function detectBrowserLanguage(): Language {
  const nav = typeof navigator !== "undefined" ? navigator.language : "en";
  const code = nav.split("-")[0].toLowerCase() as Language;
  return Object.keys(TRANSLATIONS).includes(code) ? code : "en";
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLangState] = useState<Language>(() => {
    const stored = localStorage.getItem("ai-studio-language");
    if (stored && Object.keys(TRANSLATIONS).includes(stored)) return stored as Language;
    return detectBrowserLanguage();
  });

  const setLanguage = useCallback((lang: Language) => {
    localStorage.setItem("ai-studio-language", lang);
    setLangState(lang);
  }, []);

  const t = useCallback((key: string): string => {
    return TRANSLATIONS[language]?.[key] ?? TRANSLATIONS["en"]?.[key] ?? key;
  }, [language]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
