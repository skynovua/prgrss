import { Link } from "@tanstack/react-router";
import {
  ChevronLeft,
  Download,
  Monitor,
  MoreVertical,
  Plus,
  Share,
  Smartphone,
  Sparkles,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";

import { useAuth } from "@/shared/auth";
import { detectPlatform, isStandalone, type Platform } from "@/shared/lib";
import { Button, Card, CardContent, CardHeader, CardTitle, PageHeader } from "@/shared/ui";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default function InstallPage() {
  const { user } = useAuth();
  const [platform] = useState<Platform>(() => detectPlatform());
  const [installed, setInstalled] = useState(() => isStandalone());
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const backTo = user ? "/settings" : "/login";

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setInstalled(true);
    }
    setDeferredPrompt(null);
  };

  const header = (
    <PageHeader className="-mx-4 gap-2 px-4 md:-mx-4 md:px-4">
      <Button
        variant="ghost"
        size="icon"
        render={<Link to={backTo} />}
        nativeButton={false}
        aria-label="Повернутися назад"
      >
        <ChevronLeft />
      </Button>
      <h1 className="text-xl font-medium tracking-tight">Встановлення</h1>
    </PageHeader>
  );

  if (installed) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-6 px-4 pt-[env(safe-area-inset-top)] pb-4">
        {header}
        <Card className="overflow-hidden p-0">
          <CardContent className="relative px-4 py-5 text-center">
            <div className="from-muted absolute inset-x-0 top-0 h-24 bg-linear-to-b to-transparent" />
            <div className="relative flex flex-col items-center gap-3">
              <div className="bg-muted text-muted-foreground flex h-14 w-14 items-center justify-center rounded-2xl">
                <Download className="h-6 w-6" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-2xl font-bold tracking-tight">PRGRSS уже встановлено</h2>
                <p className="text-muted-foreground mx-auto max-w-sm text-sm leading-relaxed">
                  Застосунок уже працює на цьому пристрої в окремому режимі.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 pt-[env(safe-area-inset-top)] pb-4">
      {header}
      <Card className="overflow-hidden p-0">
        <CardContent className="relative px-4 py-5 text-center">
          <div className="from-muted absolute inset-x-0 top-0 h-24 bg-linear-to-b to-transparent" />
          <div className="relative flex flex-col items-center gap-4">
            <div className="bg-foreground text-background flex h-16 w-16 items-center justify-center rounded-2xl shadow-sm">
              <span className="text-2xl font-black">P</span>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-center gap-2">
                <span className="bg-muted text-muted-foreground rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-[0.14em] uppercase">
                  Встановлення
                </span>
              </div>
              <h2 className="text-2xl font-bold tracking-tight">Встанови PRGRSS</h2>
              <p className="text-muted-foreground mx-auto max-w-sm text-sm leading-relaxed">
                Додай застосунок на головний екран, щоб запускати його миттєво й користуватися як
                окремим тренувальним застосунком.
              </p>
            </div>

            <div className="grid w-full grid-cols-3 gap-3">
              <BenefitPill icon={<Zap className="h-4 w-4" />} label="Швидкий старт" />
              <BenefitPill icon={<Smartphone className="h-4 w-4" />} label="Завжди поруч" />
              <BenefitPill icon={<Sparkles className="h-4 w-4" />} label="Як застосунок" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Нативний prompt (Chrome / Edge / Samsung) */}
      {deferredPrompt && (
        <Card className="border-border bg-card p-0">
          <CardContent className="flex flex-col items-center gap-3 p-4">
            <Button
              variant="primary"
              onClick={handleInstallClick}
              size="lg"
              className="w-full justify-center gap-2"
            >
              <Download className="mr-2 h-5 w-5" />
              Встановити додаток
            </Button>
            <p className="text-muted-foreground text-center text-sm">
              Браузер уже готовий відкрити вікно встановлення.
            </p>
          </CardContent>
        </Card>
      )}

      {/* iOS Safari */}
      {platform === "ios" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Smartphone className="h-5 w-5" />
              iPhone / iPad (Safari)
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Step number={1}>
              Натисни кнопку{" "}
              <span className="bg-muted inline-flex items-center gap-1 rounded px-1.5 py-0.5">
                <Share className="h-4 w-4" /> Поділитися
              </span>{" "}
              внизу екрана
            </Step>
            <Step number={2}>
              Прокрути вниз і натисни{" "}
              <span className="bg-muted inline-flex items-center gap-1 rounded px-1.5 py-0.5">
                <Plus className="h-4 w-4" /> На Початковий екран
              </span>
            </Step>
            <Step number={3}>
              Натисни <strong>Додати</strong> у верхньому правому куті
            </Step>
          </CardContent>
        </Card>
      )}

      {/* Android Chrome */}
      {platform === "android" && !deferredPrompt && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Smartphone className="h-5 w-5" />
              Android (Chrome)
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Step number={1}>
              Натисни{" "}
              <span className="bg-muted inline-flex items-center gap-1 rounded px-1.5 py-0.5">
                <MoreVertical className="h-4 w-4" /> меню
              </span>{" "}
              (три крапки вгорі)
            </Step>
            <Step number={2}>
              Обери{" "}
              <span className="bg-muted inline-flex items-center gap-1 rounded px-1.5 py-0.5">
                <Plus className="h-4 w-4" /> Додати на головний екран
              </span>
            </Step>
            <Step number={3}>
              Натисни <strong>Встановити</strong>
            </Step>
          </CardContent>
        </Card>
      )}

      {/* Desktop */}
      {platform === "desktop" && !deferredPrompt && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Monitor className="h-5 w-5" />
              Комп’ютер (Chrome / Edge)
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Step number={1}>
              Натисни іконку{" "}
              <span className="bg-muted inline-flex items-center gap-1 rounded px-1.5 py-0.5">
                <Download className="h-4 w-4" /> встановлення
              </span>{" "}
              в адресному рядку (праворуч)
            </Step>
            <Step number={2}>
              Натисни <strong>Встановити</strong> у спливаючому вікні
            </Step>
          </CardContent>
        </Card>
      )}

      {/* Переваги */}
      <Card className="p-0">
        <CardHeader>
          <CardTitle className="text-base">Що ти отримаєш</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="text-muted-foreground flex flex-col gap-2 text-sm">
            <li className="flex items-start gap-2">
              <span className="text-foreground mt-0.5">✓</span>
              Повноекранний режим без адресного рядка
            </li>
            <li className="flex items-start gap-2">
              <span className="text-foreground mt-0.5">✓</span>
              Іконка на головному екрані
            </li>
            <li className="flex items-start gap-2">
              <span className="text-foreground mt-0.5">✓</span>
              Зручний запуск з головного екрана
            </li>
            <li className="flex items-start gap-2">
              <span className="text-foreground mt-0.5">✓</span>
              Миттєвий запуск як нативний додаток
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

function BenefitPill({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="bg-background/70 rounded-2xl border px-3 py-3 text-center backdrop-blur-sm">
      <div className="text-foreground mb-2 flex justify-center">{icon}</div>
      <p className="text-xs font-medium">{label}</p>
    </div>
  );
}

function Step({ number, children }: { number: number; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <div className="bg-foreground text-background flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold">
        {number}
      </div>
      <p className="text-sm leading-relaxed">{children}</p>
    </div>
  );
}
