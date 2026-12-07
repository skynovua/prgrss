import { useNavigate } from "@tanstack/react-router";
import { Loader2, LogOut } from "lucide-react";
import { type ComponentProps, useState } from "react";

import { createClient } from "@/shared/api";
import { cn } from "@/shared/lib";
import { Button, ConfirmDialog } from "@/shared/ui";

interface LogoutButtonProps {
  className?: string;
  variant?: ComponentProps<typeof Button>["variant"];
}

export function LogoutButton({ className, variant = "destructive" }: LogoutButtonProps) {
  const navigate = useNavigate();
  const supabase = createClient();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleLogout = async () => {
    try {
      setLoading(true);
      setError(null);

      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        setError("Не вдалося вийти з акаунта.");
        setLoading(false);
        return;
      }

      navigate({ to: "/login" });
    } catch {
      setError("Не вдалося вийти з акаунта.");
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <Button
        variant={variant}
        className={cn("w-full gap-2", className)}
        onClick={() => setConfirmOpen(true)}
        disabled={loading}
      >
        {loading ? (
          <Loader2 data-icon="inline-start" className="animate-spin" />
        ) : (
          <LogOut data-icon="inline-start" />
        )}
        Вийти з акаунта
      </Button>

      {error && <p className="text-destructive text-sm">{error}</p>}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Вийти з акаунта?"
        description="Незбережені дані на цьому пристрої можуть бути втрачені."
        confirmText="Вийти"
        isDestructive
        isLoading={loading}
        onConfirm={handleLogout}
      />
    </div>
  );
}
