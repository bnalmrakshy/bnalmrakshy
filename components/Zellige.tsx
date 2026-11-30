// زخرفة النجمة الثمانية (زليج مراكشي): شبكة خطوط رفيعة بتتكرر. بتتحط خلفية داخل عنصر relative.
export default function Zellige({ id = "zl", className = "", size = 40 }: { id?: string; className?: string; size?: number }) {
  return (
    <svg aria-hidden className={`absolute inset-0 w-full h-full ${className}`}>
      <defs><pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse" patternTransform="translate(-4 -4)">
        <path d="M20 0 24 10.3 34.1 5.9 29.7 16 40 20 29.7 24 34.1 34.1 24 29.7 20 40 16 29.7 5.9 34.1 10.3 24 0 20 10.3 16 5.9 5.9 16 10.3Z" fill="none" stroke="currentColor" strokeWidth="1" />
      </pattern></defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>);
}
