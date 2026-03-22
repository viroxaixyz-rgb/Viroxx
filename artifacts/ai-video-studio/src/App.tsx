import { Switch, Route, Router as WouterRouter, Redirect, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { AnimatePresence, motion } from "framer-motion";

import { Layout } from "@/components/Layout";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { LanguageProvider } from "@/context/LanguageContext";

import Landing from "@/pages/Landing";
import Studio from "@/pages/Studio";
import Upgrade from "@/pages/Upgrade";
import Checkout from "@/pages/Checkout";
import CheckoutSuccess from "@/pages/CheckoutSuccess";
import ModelMarket from "@/pages/ModelMarket";
import Pricing from "@/pages/Pricing";
import Billing from "@/pages/Billing";
import Usage from "@/pages/Usage";
import Settings from "@/pages/Settings";

import TextToVideo from "@/pages/video/TextToVideo";
import ImageToVideo from "@/pages/video/ImageToVideo";
import VideoToVideo from "@/pages/video/VideoToVideo";
import VideoEditing from "@/pages/video/VideoEditing";
import SpeechToVideo from "@/pages/video/SpeechToVideo";
import LipSync from "@/pages/video/LipSync";

import TextToImage from "@/pages/image/TextToImage";
import ImageToImage from "@/pages/image/ImageToImage";
import ImageEditing from "@/pages/image/ImageEditing";

import TextToMusic from "@/pages/music/TextToMusic";
import SpeechToText from "@/pages/music/SpeechToText";
import TextToSpeech from "@/pages/music/TextToSpeech";
import AudioToAudio from "@/pages/music/AudioToAudio";

import Chat from "@/pages/chat/Chat";
import Projects from "@/pages/Projects";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const pageVariants = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -4 },
};

const pageTransition = {
  duration: 0.22,
  ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
};

function AnimatedPage({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      transition={pageTransition}
    >
      {children}
    </motion.div>
  );
}

function Router() {
  const [location] = useLocation();

  return (
    <Layout>
      <AnimatePresence mode="wait">
        <Switch key={location} location={location}>
          <Route path="/">
            <AnimatedPage><Landing /></AnimatedPage>
          </Route>

          <Route path="/studio">
            <ProtectedRoute>
              <AnimatedPage><Studio /></AnimatedPage>
            </ProtectedRoute>
          </Route>

          <Route path="/dashboard">
            <Redirect to="/studio" />
          </Route>
          <Route path="/create">
            <Redirect to="/video/text-to-video" />
          </Route>
          <Route path="/videos">
            <Redirect to="/studio" />
          </Route>

          <Route path="/video/text-to-video">
            <ProtectedRoute>
              <AnimatedPage><TextToVideo /></AnimatedPage>
            </ProtectedRoute>
          </Route>
          <Route path="/video/image-to-video">
            <ProtectedRoute>
              <AnimatedPage><ImageToVideo /></AnimatedPage>
            </ProtectedRoute>
          </Route>
          <Route path="/video/video-to-video">
            <ProtectedRoute>
              <AnimatedPage><VideoToVideo /></AnimatedPage>
            </ProtectedRoute>
          </Route>
          <Route path="/video/video-editing">
            <ProtectedRoute>
              <AnimatedPage><VideoEditing /></AnimatedPage>
            </ProtectedRoute>
          </Route>
          <Route path="/video/speech-to-video">
            <ProtectedRoute>
              <AnimatedPage><SpeechToVideo /></AnimatedPage>
            </ProtectedRoute>
          </Route>
          <Route path="/video/lip-sync">
            <ProtectedRoute>
              <AnimatedPage><LipSync /></AnimatedPage>
            </ProtectedRoute>
          </Route>

          <Route path="/image/text-to-image">
            <ProtectedRoute>
              <AnimatedPage><TextToImage /></AnimatedPage>
            </ProtectedRoute>
          </Route>
          <Route path="/image/image-to-image">
            <ProtectedRoute>
              <AnimatedPage><ImageToImage /></AnimatedPage>
            </ProtectedRoute>
          </Route>
          <Route path="/image/image-editing">
            <ProtectedRoute>
              <AnimatedPage><ImageEditing /></AnimatedPage>
            </ProtectedRoute>
          </Route>

          <Route path="/music/text-to-music">
            <ProtectedRoute>
              <AnimatedPage><TextToMusic /></AnimatedPage>
            </ProtectedRoute>
          </Route>
          <Route path="/music/speech-to-text">
            <ProtectedRoute>
              <AnimatedPage><SpeechToText /></AnimatedPage>
            </ProtectedRoute>
          </Route>
          <Route path="/music/text-to-speech">
            <ProtectedRoute>
              <AnimatedPage><TextToSpeech /></AnimatedPage>
            </ProtectedRoute>
          </Route>
          <Route path="/music/audio-to-audio">
            <ProtectedRoute>
              <AnimatedPage><AudioToAudio /></AnimatedPage>
            </ProtectedRoute>
          </Route>

          <Route path="/chat">
            <ProtectedRoute>
              <AnimatedPage><Chat /></AnimatedPage>
            </ProtectedRoute>
          </Route>

          <Route path="/projects">
            <ProtectedRoute>
              <AnimatedPage><Projects /></AnimatedPage>
            </ProtectedRoute>
          </Route>

          <Route path="/models">
            <ProtectedRoute>
              <AnimatedPage><ModelMarket /></AnimatedPage>
            </ProtectedRoute>
          </Route>
          <Route path="/pricing">
            <AnimatedPage><Pricing /></AnimatedPage>
          </Route>
          <Route path="/billing">
            <ProtectedRoute>
              <AnimatedPage><Billing /></AnimatedPage>
            </ProtectedRoute>
          </Route>
          <Route path="/usage">
            <ProtectedRoute>
              <AnimatedPage><Usage /></AnimatedPage>
            </ProtectedRoute>
          </Route>
          <Route path="/settings">
            <ProtectedRoute>
              <AnimatedPage><Settings /></AnimatedPage>
            </ProtectedRoute>
          </Route>

          <Route path="/upgrade">
            <ProtectedRoute>
              <AnimatedPage><Upgrade /></AnimatedPage>
            </ProtectedRoute>
          </Route>
          <Route path="/upgrade/checkout">
            <ProtectedRoute>
              <AnimatedPage><Checkout /></AnimatedPage>
            </ProtectedRoute>
          </Route>
          <Route path="/upgrade/success">
            <ProtectedRoute>
              <AnimatedPage><CheckoutSuccess /></AnimatedPage>
            </ProtectedRoute>
          </Route>

          <Route component={NotFound} />
        </Switch>
      </AnimatePresence>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <LanguageProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Router />
          </WouterRouter>
        </LanguageProvider>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
