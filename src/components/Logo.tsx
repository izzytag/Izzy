import { Link } from "@tanstack/react-router";

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-1.5 font-display text-[1.375rem] font-black tracking-[-0.04em] text-primary">
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-sm text-primary-foreground">i</span>
      izzy<span className="text-primary">.</span>
    </Link>
  );
}
