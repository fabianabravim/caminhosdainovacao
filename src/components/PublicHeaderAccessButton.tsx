import { ArrowUpRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import "./public-header.css";

/** Shared platform access styling, restricted to public headers. */
export function PublicHeaderAccessButton({ className = "" }: { className?: string }) {
  return (
    <Button asChild size="sm" className={`public-header-access ${className}`}>
      <Link to="/entrar">
        Entrar na ROTA <ArrowUpRight aria-hidden="true" />
      </Link>
    </Button>
  );
}
