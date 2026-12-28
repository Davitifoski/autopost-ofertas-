import { AlertCircle } from 'lucide-react';
import { SUPABASE_PROJECT_ID, SUPABASE_URL } from '../lib/supabase';

interface SupabaseConfigNoticeProps {
  compact?: boolean;
}

export function SupabaseConfigNotice({ compact = false }: SupabaseConfigNoticeProps) {
  return (
    <div
      role="status"
      className={`rounded-xl border border-amber-500/25 bg-amber-500/[0.06] ${
        compact ? 'p-4' : 'p-5'
      }`}
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
        <div className="min-w-0 space-y-1.5 text-sm leading-relaxed text-[#E2E8F0]">
          <p className="font-medium text-amber-200">
            Variável de ambiente Supabase pendente
          </p>
          <p className="text-[#CBD5E1]">
            Configure a chave pública publishable em{' '}
            <code className="rounded bg-[#0B0E11] px-1.5 py-0.5 font-mono text-xs text-amber-200">
              VITE_SUPABASE_ANON_KEY
            </code>{' '}
            e mantenha{' '}
            <code className="rounded bg-[#0B0E11] px-1.5 py-0.5 font-mono text-xs text-[#E2E8F0]">
              VITE_SUPABASE_URL
            </code>{' '}
            apontando para o projeto{' '}
            <span className="font-mono text-xs text-[#F1F5F9]">{SUPABASE_PROJECT_ID}</span>.
          </p>
          {!compact && (
            <p className="text-xs text-[#94A3B8]">
              Endpoint configurado: <span className="font-mono">{SUPABASE_URL}</span> · Nunca
              utilize <span className="font-mono">service_role</span> no frontend.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
