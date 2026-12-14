import { APP_NAME } from "@/lib/brand";

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <div className="flex items-center gap-2.5">
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="8" fill="#FF5C35" />
        <path d="M9 10.5h9M9 16h14M9 21.5h6" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="22" cy="10.5" r="2" fill="#fff" />
      </svg>
      <span className="font-display text-[17px] font-semibold tracking-tight">{APP_NAME}</span>
    </div>
  );
}
