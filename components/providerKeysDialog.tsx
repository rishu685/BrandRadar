'use client';

import { useState } from 'react';
import { KeyRoundIcon, ShieldCheckIcon, Trash2Icon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Field, FieldLabel } from '@/components/ui/field';
import type { ClientProviderKeys } from '@/hooks/use-provider-keys';

type ProviderKeysDialogProps = {
  keys: ClientProviderKeys;
  customKeyCount: number;
  onSave: (next: ClientProviderKeys) => void;
  onClear: () => void;
};

const keyFields: Array<{
  name: keyof ClientProviderKeys;
  label: string;
  placeholder: string;
  hint: string;
}> = [
  {
    name: 'perplexityApiKey',
    label: 'Perplexity API Key (Live Citations)',
    placeholder: 'pplx-...',
    hint: 'Queries live Perplexity Sonar with real source URLs.',
  },
  {
    name: 'openaiApiKey',
    label: 'OpenAI API Key (ChatGPT)',
    placeholder: 'sk-...',
    hint: 'Queries live ChatGPT (gpt-4o-mini) directly.',
  },
  {
    name: 'anthropicApiKey',
    label: 'Anthropic API Key (Claude)',
    placeholder: 'sk-ant-...',
    hint: 'Adds live Claude visibility checks.',
  },
  {
    name: 'serperApiKey',
    label: 'Serper.dev API Key (Google SERP Grounding)',
    placeholder: 'serper-...',
    hint: 'Grounds keyword research in live Google SERP rankings.',
  },
  {
    name: 'tavilyApiKey',
    label: 'Tavily API Key (Web Search Grounding)',
    placeholder: 'tvly-...',
    hint: 'Alternative live web search grounding provider.',
  },
  {
    name: 'googleApiKey',
    label: 'Google Gemini API Key (Override)',
    placeholder: 'AIza...',
    hint: 'Optional override for the default server Gemini key.',
  },
];

export function ProviderKeysDialog({
  keys,
  customKeyCount,
  onSave,
  onClear,
}: ProviderKeysDialogProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ClientProviderKeys>(keys);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setDraft(keys);
    }
    setOpen(nextOpen);
  };

  const handleSave = () => {
    onSave(draft);
    setOpen(false);
  };

  const handleClear = () => {
    setDraft({});
    onClear();
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button
            type='button'
            variant='outline'
            size='sm'
            className='h-8 gap-1.5 text-xs font-medium tracking-normal normal-case'
          />
        }
      >
        <KeyRoundIcon className='size-3.5 text-primary' />
        <span>
          {customKeyCount > 0
            ? `Live API Keys (${customKeyCount} active)`
            : 'Bring Your Own Keys'}
        </span>
      </DialogTrigger>

      <DialogContent className='max-h-[85vh] overflow-y-auto sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle className='flex items-center gap-2'>
            <KeyRoundIcon className='size-4 text-primary' />
            Optional Live Engine &amp; Search Keys
          </DialogTitle>
          <DialogDescription>
            BrandRadar works out of the box for free using Gemini. Add your own keys
            below to query live Perplexity, ChatGPT, Claude, or SERP results.
          </DialogDescription>
        </DialogHeader>

        <div className='flex items-start gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs text-muted-foreground'>
          <ShieldCheckIcon className='mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400' />
          <span>
            Keys are stored only in your browser&apos;s localStorage and sent only
            during scans—never saved in our database.
          </span>
        </div>

        <div className='space-y-3 py-1'>
          {keyFields.map((field) => (
            <Field key={field.name} className='gap-1'>
              <FieldLabel
                htmlFor={`byok-${field.name}`}
                className='text-xs font-semibold tracking-normal normal-case'
              >
                {field.label}
              </FieldLabel>
              <Input
                id={`byok-${field.name}`}
                type='password'
                autoComplete='off'
                placeholder={field.placeholder}
                value={draft[field.name] ?? ''}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, [field.name]: e.target.value }))
                }
              />
              <p className='text-[11px] text-muted-foreground'>{field.hint}</p>
            </Field>
          ))}
        </div>

        <DialogFooter className='flex flex-row items-center justify-between gap-2 sm:justify-between'>
          <Button
            type='button'
            variant='ghost'
            size='sm'
            onClick={handleClear}
            className='text-xs text-destructive hover:text-destructive'
          >
            <Trash2Icon className='mr-1.5 size-3.5' />
            Clear all
          </Button>
          <div className='flex gap-2'>
            <Button
              type='button'
              variant='outline'
              size='sm'
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type='button' size='sm' onClick={handleSave}>
              Save keys
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
