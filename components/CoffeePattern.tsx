// نقش حبوب البن: خطوط رفيعة (زي نقش على كيس بن) بتتكرر. بتتحط خلفية جوه عنصر relative.
const Bean = ({ x, y, r, s = 1 }: { x: number; y: number; r: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
    <ellipse rx="10" ry="14.5" /><path d="M0 -13.5C6.5 -5 -6.5 5 0 13.5" />
  </g>);
const Leaf = ({ x, y, r, s = 1 }: { x: number; y: number; r: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}><path d="M0 -13C9 -6 9 7 0 13C-9 7 -9 -6 0 -13Z" /><path d="M0 -9V11" /></g>);
export default function CoffeePattern({ id = "cp", className = "", size = 132 }: { id?: string; className?: string; size?: number }) {
  return (
    <svg aria-hidden className={`absolute inset-0 w-full h-full ${className}`}>
      <defs><pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse" patternTransform="rotate(-8)">
        <g fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
          <Bean x={24} y={26} r={-28} /><Bean x={88} y={18} r={38} s={0.8} /><Bean x={58} y={66} r={72} s={0.95} /><Bean x={112} y={84} r={-52} s={0.85} />
          <Bean x={22} y={104} r={18} s={0.8} /><Bean x={84} y={118} r={-12} s={0.7} />
          <Leaf x={116} y={44} r={30} s={0.8} /><Leaf x={44} y={92} r={-60} s={0.65} /><Leaf x={4} y={64} r={80} s={0.6} />
        </g>
      </pattern></defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>);
}
