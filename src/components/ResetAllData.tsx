import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { RotateCcw } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { resetAllData } from "@/lib/storage";

export function ResetAllData({ variant = "full" }: { variant?: "full" | "compact" }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button
          variant="destructive"
          size={variant === "compact" ? "sm" : "default"}
          className="gap-2"
        >
          <RotateCcw className="size-4" />
          {variant === "compact" ? "Reset" : "Reset all data"}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Restart from scratch?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently deletes every course, chapter, uploaded document, generated paper,
            score, streak and focus session stored on this account. It cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={async () => {
              try {
                await resetAllData();
                toast.success("Everything wiped — blank slate ready.");
                navigate({ to: "/dashboard" });
              } catch {
                toast.error("Could not clear your cloud copy. Your saved data was kept.");
              }
            }}
          >
            Wipe everything
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
