import { cn } from '@/lib/utils';

const Skeleton = ({ className }: { className: string }) => (
  <span
    aria-hidden="true"
    className={cn(
      'skeleton block shrink-0 rounded bg-foreground/10',
      className,
    )}
  />
);

export { Skeleton };
