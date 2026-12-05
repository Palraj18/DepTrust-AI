import { useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { Eraser, Plus, Trash2, Sparkles, Play } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input, NativeSelect } from '@/components/ui/Input';
import { StrategySelector } from '@/components/scanner/StrategySelector';
import { ScanErrorBanner, ScanProgressNotice } from '@/components/scanner/ScanProgressNotice';
import { DemoReplacePrompt, DemoStatusBar } from '@/components/scanner/DemoBanner';
import { EXAMPLE_MANUAL_PACKAGES } from '@/utils/validation';

export function ManualScannerForm({ mutation, onSuccessReport }) {
  const [scanName, setScanName] = useState('');
  const [strategy, setStrategy] = useState('hybrid');
  const [aiOrigin, setAiOrigin] = useState(false);
  const [demoActive, setDemoActive] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    reset,
    getValues,
    formState: { errors },
  } = useForm({
    defaultValues: {
      packages: [{ ecosystem: 'npm', name: '', version: '' }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'packages',
  });

  const onSubmit = async (values) => {
    const cleaned = values.packages.map((p) => ({
      ecosystem: p.ecosystem,
      name: p.name.trim(),
      version: p.version?.trim() ? p.version.trim() : null,
    }));
    try {
      const res = await mutation.mutateAsync({
        packages: cleaned,
        strategy,
        ai_generated_origin: aiOrigin,
        scan_name: scanName.trim() || undefined,
      });
      onSuccessReport?.(res.report);
    } catch {
      // Handled by mutation.error
    }
  };

  const applyDemo = () => {
    reset({
      packages: EXAMPLE_MANUAL_PACKAGES.map((item) => ({ ...item })),
    });
    setScanName('DepTrust Manual Package Demo');
    setDemoActive(true);
    setConfirmReplace(false);
  };

  const loadExample = () => {
    const hasCustomRows = getValues('packages').some(
      (p) => (p.name && p.name.trim()) || (p.version && p.version.trim())
    );
    if (!demoActive && (hasCustomRows || scanName.trim())) {
      setConfirmReplace(true);
      return;
    }
    applyDemo();
  };

  const clearExample = () => {
    reset({ packages: [{ ecosystem: 'npm', name: '', version: '' }] });
    setScanName('');
    setDemoActive(false);
    setConfirmReplace(false);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[var(--text-secondary)]">
          Add one or more packages. Include an exact version (like <code className="font-mono">4.17.20</code> or{' '}
          <code className="font-mono">==2.19.1</code>) to check for confirmed security issues.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={loadExample}>
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Load Demo Example
          </Button>
          {!demoActive && fields.length > 1 && (
            <Button type="button" variant="ghost" size="sm" onClick={clearExample}>
              <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
              Clear Rows
            </Button>
          )}
        </div>
      </div>

      <DemoReplacePrompt open={confirmReplace} onConfirm={applyDemo} onCancel={() => setConfirmReplace(false)} />
      <DemoStatusBar demoActive={demoActive} onClear={clearExample} label="Demo Packages Loaded" />

      <div className="space-y-2.5">
        {fields.map((field, index) => (
          <div
            key={field.id}
            className="grid gap-2.5 sm:grid-cols-12 items-start rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/45 p-3.5"
          >
            <div className="sm:col-span-3">
              <label
                htmlFor={`pkg-eco-${index}`}
                className="mb-1 block font-mono text-[11px] font-medium text-[var(--text-muted)]"
              >
                Package Source
              </label>
              <NativeSelect
                id={`pkg-eco-${index}`}
                {...register(`packages.${index}.ecosystem`, { required: true })}
              >
                <option value="npm">npm (JavaScript)</option>
                <option value="PyPI">PyPI (Python)</option>
              </NativeSelect>
            </div>

            <div className="sm:col-span-5">
              <label
                htmlFor={`pkg-name-${index}`}
                className="mb-1 block font-mono text-[11px] font-medium text-[var(--text-muted)]"
              >
                Package Name
              </label>
              <Input
                id={`pkg-name-${index}`}
                placeholder="e.g. lodash, @types/is-number, requests"
                className="font-mono text-xs"
                {...register(`packages.${index}.name`, {
                  required: 'Please enter a package name',
                  maxLength: { value: 256, message: 'Maximum 256 characters' },
                  validate: (v) => v.trim().length > 0 || 'Package name cannot be blank',
                })}
              />
              {errors.packages?.[index]?.name && (
                <p className="mt-1 text-[11px] text-rose-500">
                  {errors.packages[index].name.message}
                </p>
              )}
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor={`pkg-ver-${index}`}
                className="mb-1 block font-mono text-[11px] font-medium text-[var(--text-muted)]"
              >
                Version (optional)
              </label>
              <Input
                id={`pkg-ver-${index}`}
                placeholder="4.17.20 or ==2.19.1"
                className="font-mono text-xs"
                {...register(`packages.${index}.version`, {
                  maxLength: { value: 256, message: 'Maximum 256 characters' },
                })}
              />
            </div>

            <div className="sm:col-span-1 flex sm:justify-end sm:pt-6">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={fields.length <= 1}
                onClick={() => remove(index)}
                aria-label={`Remove package row ${index + 1}`}
              >
                <Trash2 className="h-4 w-4 text-[var(--text-muted)]" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 items-end">
        <div className="space-y-1.5">
          <label htmlFor="manual-scan-name" className="block text-xs font-semibold text-[var(--text-primary)]">
            Project or scan name (optional)
          </label>
          <Input
            id="manual-scan-name"
            maxLength={80}
            value={scanName}
            onChange={(e) => setScanName(e.target.value)}
            placeholder="For example, Checkout service"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={fields.length >= 100}
            onClick={() => append({ ecosystem: 'npm', name: '', version: '' })}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Another Package ({fields.length}/100)
          </Button>

          <Button type="submit" size="lg" disabled={mutation.isPending}>
            <Play className="h-4 w-4" />
            {mutation.isPending ? 'Scanning...' : 'Scan Packages'}
          </Button>
        </div>
      </div>

      <StrategySelector
        strategy={strategy}
        onStrategyChange={setStrategy}
        aiGeneratedOrigin={aiOrigin}
        onAiGeneratedOriginChange={setAiOrigin}
        idPrefix="manual"
      />

      <ScanProgressNotice isPending={mutation.isPending} sourceLabel="package list" />
      <ScanErrorBanner error={mutation.error} />
    </form>
  );
}
