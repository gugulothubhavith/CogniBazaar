import { Button, StatePanel } from "@/components/ui/primitives";
import { useNavigate } from "react-router-dom";

export function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <StatePanel title="Page not found" icon={<span className="text-3xl">🧭</span>}>
      <p>That control-plane route doesn't exist.</p>
      <Button variant="aurora" className="mt-4" onClick={() => navigate("/")}>
        Back to dashboard
      </Button>
    </StatePanel>
  );
}
