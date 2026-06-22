import clsx from 'clsx';
import { ValidationStatus, LinkStatus, SessionStatus } from '../../types';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'success' | 'warning' | 'danger' | 'neutral' | 'primary' | 'info';
  size?: 'sm' | 'md';
  className?: string;
}

export function Badge({ children, variant = 'neutral', size = 'sm', className }: BadgeProps) {
  return (
    <span className={clsx(
      'inline-flex items-center rounded-full font-medium',
      size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-sm',
      variant === 'success' && 'bg-green-100 text-green-800',
      variant === 'warning' && 'bg-amber-100 text-amber-800',
      variant === 'danger' && 'bg-red-100 text-red-800',
      variant === 'neutral' && 'bg-gray-100 text-gray-700',
      variant === 'primary' && 'bg-blue-100 text-blue-800',
      variant === 'info' && 'bg-sky-100 text-sky-800',
      className,
    )}>
      {children}
    </span>
  );
}

export function ValidationBadge({ status }: { status: ValidationStatus }) {
  const map: Record<ValidationStatus, { label: string; variant: BadgeProps['variant']; dot: string }> = {
    matched: { label: 'Matched', variant: 'success', dot: 'bg-green-500' },
    partial_match: { label: 'Partial Match', variant: 'warning', dot: 'bg-amber-500' },
    mismatched: { label: 'Mismatched', variant: 'danger', dot: 'bg-red-500' },
    skipped: { label: 'Skipped', variant: 'neutral', dot: 'bg-gray-400' },
    error: { label: 'Error', variant: 'danger', dot: 'bg-red-400' },
    pending: { label: 'Pending', variant: 'info', dot: 'bg-sky-400' },
  };
  const { label, variant, dot } = map[status] || map.pending;
  return (
    <Badge variant={variant}>
      <span className={clsx('mr-1 h-1.5 w-1.5 rounded-full inline-block', dot)} />
      {label}
    </Badge>
  );
}

export function LinkStatusBadge({ status }: { status: LinkStatus }) {
  const map: Record<LinkStatus, { label: string; variant: BadgeProps['variant'] }> = {
    accessible: { label: 'Accessible', variant: 'success' },
    inaccessible: { label: 'Inaccessible', variant: 'danger' },
    missing: { label: 'Missing', variant: 'neutral' },
    unchecked: { label: 'Unchecked', variant: 'info' },
  };
  const { label, variant } = map[status] || map.unchecked;
  return <Badge variant={variant}>{label}</Badge>;
}

export function SessionStatusBadge({ status }: { status: SessionStatus }) {
  const map: Record<SessionStatus, { label: string; variant: BadgeProps['variant'] }> = {
    uploaded: { label: 'Uploaded', variant: 'info' },
    parsing: { label: 'Parsing...', variant: 'primary' },
    parsed: { label: 'Parsed', variant: 'primary' },
    link_checking: { label: 'Checking Links...', variant: 'primary' },
    links_checked: { label: 'Links Checked', variant: 'primary' },
    validating: { label: 'Validating...', variant: 'warning' },
    completed: { label: 'Completed', variant: 'success' },
    failed: { label: 'Failed', variant: 'danger' },
  };
  const { label, variant } = map[status] || { label: status, variant: 'neutral' };
  return <Badge variant={variant}>{label}</Badge>;
}
