'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export default function LocalTime() {
  const [time, setTime] = useState('');
  useEffect(() => {
    let next: number;
    function tick() {
      setTime(clock.format(new Date()));
      next = window.setTimeout(tick, 60000 - Date.now() % 60000);
    }
    tick();
    return () => window.clearTimeout(next);
  }, []);
  const night = time && (time < '06:00' || time >= '18:00');
  const Icon = night ? Moon : Sun;
  return (
    <span className="local-time">
      <Icon size={16} aria-hidden="true" /> Hyderabad, India
      {time && <time dateTime={time}>{time} IST</time>}
    </span>
  );
}
