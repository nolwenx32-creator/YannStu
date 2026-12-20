import { useEffect, useState } from 'react';

function formatParisParts(date: Date) {
  const timeFmt = new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const dateFmt = new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const shortDateFmt = new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  const time = timeFmt.format(date);
  const fullDateRaw = dateFmt.format(date);
  const fullDate = fullDateRaw.charAt(0).toUpperCase() + fullDateRaw.slice(1);
  const shortDate = shortDateFmt.format(date).replace(/\./g, '');
  const hourNum = Number(
    new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'Europe/Paris',
      hour: '2-digit',
      hour12: false,
    }).format(date)
  );

  return { time, fullDate, shortDate, hourNum };
}

export function useParisTime() {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  return formatParisParts(now);
}

interface ParisClockProps {
  variant?: 'header' | 'hero';
}

export function ParisClock({ variant = 'header' }: ParisClockProps) {
  const { time, fullDate, shortDate } = useParisTime();

  if (variant === 'hero') {
    const [hm, sec] = (() => {
      const parts = time.split(':');
      if (parts.length === 3) {
        return [`${parts[0]}:${parts[1]}`, parts[2]];
      }
      return [time, '00'];
    })();

    return (
      <div className="glass-panel rounded-2xl p-6 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-4">
          <span className="text-xs font-medium text-slate-300/90">
            Heure de Paris · Europe/Paris
          </span>
          <span className="text-xs font-mono text-slate-400">24h</span>
        </div>
        <div className="mt-4 flex items-baseline gap-2">
          <span className="font-mono text-5xl sm:text-6xl font-semibold tracking-tight text-white tabular-nums">
            {hm}
          </span>
          <span className="font-mono text-2xl sm:text-3xl font-medium text-sky-300/90 tabular-nums">
            :{sec}
          </span>
        </div>
        <p className="mt-3 text-sm text-slate-200/90">{fullDate}</p>
      </div>
    );
  }

  return (
    <div
      className="flex items-center gap-2.5 text-right whitespace-nowrap shrink-0"
      aria-label={`Heure de Paris : ${time}, ${fullDate}`}
    >
      <span className="hidden sm:inline text-xs text-slate-300/85 capitalize">
        {shortDate}
      </span>
      <span className="hidden sm:inline text-slate-500" aria-hidden="true">
        ·
      </span>
      <span className="font-mono text-sm font-medium text-white tabular-nums">
        {time}
      </span>
      <span className="hidden lg:inline text-[11px] text-slate-400">Paris</span>
    </div>
  );
}
