import { Check, Circle } from 'lucide-react';

interface PasswordStrengthMeterProps {
  password: string;
}

interface StrengthEvaluation {
  score: number;
  label: string;
  barColor: string;
  textColor: string;
  hasLength: boolean;
  hasLetter: boolean;
  hasNumber: boolean;
}

function evaluatePassword(password: string): StrengthEvaluation {
  const hasLength = password.length >= 8;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasUpperAndLower = /[A-Z]/.test(password) && /[a-z]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);

  if (!password) {
    return {
      score: 0,
      label: 'Enter a password',
      barColor: 'bg-white/15',
      textColor: 'text-indigo-200/70',
      hasLength,
      hasLetter,
      hasNumber,
    };
  }

  let score = 1;
  if (hasLength && (hasLetter || hasNumber)) score = 2;
  if (hasLength && hasLetter && hasNumber) score = 3;
  if (hasLength && hasLetter && hasNumber && (hasSpecial || (hasUpperAndLower && password.length >= 11))) {
    score = 4;
  }

  const levels = [
    { label: 'Weak', barColor: 'bg-red-400', textColor: 'text-red-300' },
    { label: 'Fair', barColor: 'bg-amber-400', textColor: 'text-amber-300' },
    { label: 'Good', barColor: 'bg-cyan-400', textColor: 'text-cyan-300' },
    { label: 'Strong', barColor: 'bg-emerald-400', textColor: 'text-emerald-300' },
  ];

  const picked = levels[score - 1];
  return {
    score,
    label: picked.label,
    barColor: picked.barColor,
    textColor: picked.textColor,
    hasLength,
    hasLetter,
    hasNumber,
  };
}

export function PasswordStrengthMeter({ password }: PasswordStrengthMeterProps) {
  const result = evaluatePassword(password);

  return (
    <div className="space-y-2 pt-0.5" aria-live="polite">
      <div className="flex items-center justify-between text-xs">
        <span className="text-indigo-200/75">Password strength</span>
        <span className={`font-medium ${result.textColor}`}>{result.label}</span>
      </div>

      <div className="grid grid-cols-4 gap-1.5" role="progressbar" aria-valuenow={result.score} aria-valuemin={0} aria-valuemax={4} aria-label={`Password strength: ${result.label}`}>
        {[1, 2, 3, 4].map((segment) => (
          <div
            key={segment}
            className={`h-1.5 rounded-full transition-colors duration-200 ${
              segment <= result.score ? result.barColor : 'bg-white/12'
            }`}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-indigo-200/75">
        <span className={`inline-flex items-center gap-1 ${result.hasLength ? 'text-emerald-300' : ''}`}>
          {result.hasLength ? <Check className="h-3 w-3" /> : <Circle className="h-2.5 w-2.5 opacity-60" />}
          8+ characters
        </span>
        <span className={`inline-flex items-center gap-1 ${result.hasLetter ? 'text-emerald-300' : ''}`}>
          {result.hasLetter ? <Check className="h-3 w-3" /> : <Circle className="h-2.5 w-2.5 opacity-60" />}
          1 letter
        </span>
        <span className={`inline-flex items-center gap-1 ${result.hasNumber ? 'text-emerald-300' : ''}`}>
          {result.hasNumber ? <Check className="h-3 w-3" /> : <Circle className="h-2.5 w-2.5 opacity-60" />}
          1 number
        </span>
      </div>
    </div>
  );
}
