import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  ShieldAlert,
  Skull,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import {
  ADVISORY_STATE_META,
  getPrimaryObservationCategory,
  REGISTRY_STATE_META,
  SEVERITY_META,
  VERSION_STATE_META,
} from '@/utils/classification';

const TONE_ICONS = {
  exists: CheckCircle2,
  absent: AlertTriangle,
  vuln: ShieldAlert,
  malicious: Skull,
  suspicious: AlertCircle,
  uncertain: HelpCircle,
  unsupported: HelpCircle,
};

function ToneIcon({ tone }) {
  const Icon = TONE_ICONS[tone] || HelpCircle;
  return <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
}

export function RegistryBadge({ state }) {
  const meta = REGISTRY_STATE_META[state] || REGISTRY_STATE_META.unknown;
  return (
    <Badge tone={meta.tone} title={meta.description}>
      <ToneIcon tone={meta.tone} />
      {meta.label}
    </Badge>
  );
}

export function VersionBadge({ state }) {
  const meta = VERSION_STATE_META[state] || VERSION_STATE_META.unknown;
  return (
    <Badge tone={meta.tone} title={meta.description}>
      <ToneIcon tone={meta.tone} />
      {meta.label}
    </Badge>
  );
}

export function AdvisoryBadge({ state, count = 0 }) {
  const meta = ADVISORY_STATE_META[state] || ADVISORY_STATE_META.unknown;
  const label =
    state === 'matched' && count > 0
      ? `${count} Confirmed Security Issue${count > 1 ? 's' : ''}`
      : meta.label;
  return (
    <Badge tone={meta.tone} title={meta.description}>
      <ToneIcon tone={meta.tone} />
      {label}
    </Badge>
  );
}

export function SeverityBadge({ severity }) {
  const meta = SEVERITY_META[severity] || SEVERITY_META.info;
  return (
    <Badge tone={meta.tone}>
      <ToneIcon tone={meta.tone} />
      {meta.label}
    </Badge>
  );
}

export function PrimaryCategoryBadge({ pkgResult }) {
  const cat = getPrimaryObservationCategory(pkgResult);
  return (
    <Badge tone={cat.tone}>
      <ToneIcon tone={cat.tone} />
      {cat.label}
    </Badge>
  );
}
