export default function SkeletonLoader({ className = '' }: { className?: string }) {
  return <div className={`section-skeleton h-4 w-full bg-cockpit-surface-raised ${className}`} />;
}
