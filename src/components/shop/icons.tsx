const P = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

const paths: Record<string, React.ReactNode> = {
  "engine-parts": <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1" /></>,
  "brake-system": <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="2.5" /><path d="M12 5.5v1M12 17.5v1M5.5 12h1M17.5 12h1M16.5 4.5a9 9 0 0 1 3 3" /></>,
  electrical: <><rect x="3" y="7" width="18" height="12" rx="1.5" /><path d="M7 7V5h3v2M14 7V5h3v2M7 13h3M15.5 11.5v3M14 13h3" /></>,
  "body-lights": <><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z" /></>,
  "tyres-tubes": <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><path d="M12 3v4M12 17v4M3 12h4M17 12h4" /></>,
  "oil-lubricants": <><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z" /><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5" /></>,
  "chain-sprocket": <><rect x="2.5" y="9" width="8" height="6" rx="3" /><rect x="13.5" y="9" width="8" height="6" rx="3" /><path d="M8 12h8" /></>,
  // spray bottle
  "care-cleaning": <><path d="M9 9h6l1 3v8a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1v-8l1-3Z" /><path d="M10 9V6h3l3-2v3h-3" /><path d="M18 5h2M18 8h2M17.5 2.5l1.5-1" /></>,
  // shield with a cross bar (guards, sliders, frame protection)
  "crash-protection": <><path d="M12 3 5 5.5V11c0 4.4 3 8.3 7 9.5 4-1.2 7-5.1 7-9.5V5.5L12 3Z" /><path d="M8.5 11.5h7M12 8v7" /></>,
  // round air / oil filter, pleats
  filters: <><ellipse cx="12" cy="6" rx="7" ry="2.5" /><path d="M5 6v12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6" /><path d="M8 9v9M10.7 9.4v9.3M13.3 9.4v9.3M16 9v9" /></>,
  // riding jacket
  "riding-gear": <><path d="M9 3h6l5 3-1.5 5H17v10H7V11H5.5L4 6l5-3Z" /><path d="M9 3c.5 1.7 1.5 2.5 3 2.5S14.5 4.7 15 3M12 5.5V21" /></>,
  accessories: <><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-.5-.5-2.5 2.5-2.5Z" /></>,
  helmets: <><path d="M3 15a9 9 0 0 1 18 0v2H8.5" /><path d="M3 15v2h3l2-4h13" /><path d="M12 6.5a6 6 0 0 1 6 5.5" /></>,
  "wheels-suspension": <><circle cx="8" cy="15" r="6" /><circle cx="8" cy="15" r="1.5" /><path d="M14 4l4 1-3 7M16.5 8.5 20 9.5" /></>,
  badge: <><path d="M12 3l2.4 1.8 3-.2.9 2.9 2.4 1.8-1 2.7 1 2.7-2.4 1.8-.9 2.9-3-.2L12 21l-2.4-1.8-3 .2-.9-2.9-2.4-1.8 1-2.7-1-2.7 2.4-1.8.9-2.9 3 .2z" /><path d="m9 12 2 2 4-4" /></>,
  all: <><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><rect x="14" y="14" width="6" height="6" rx="1" /></>,
  bike: <><circle cx="5.5" cy="16" r="3.5" /><circle cx="18.5" cy="16" r="3.5" /><path d="M5.5 16 9 9h5l4.5 7M9 9 7.5 6H5M14 9l1.5-3H18" /></>,
  cart: <><path d="M6 7h12l-1 13H7L6 7Z" /><path d="M9 7a3 3 0 0 1 6 0" /></>,
  home: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /><path d="M10 21v-6h4v6" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
  close: <><path d="M6 6l12 12M18 6 6 18" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  chat: <><path d="M4 5h16v11H9l-5 4V5Z" /><path d="M8 10h8M8 13h5" /></>,
  truck: <><path d="M2 7h12v9H2zM14 10h4l3 3v3h-7" /><circle cx="6" cy="17.5" r="1.5" /><circle cx="17" cy="17.5" r="1.5" /></>,
  shield: <><path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3Z" /><path d="m9 12 2 2 4-4" /></>,
  cash: <><rect x="2" y="6" width="20" height="12" rx="1.5" /><circle cx="12" cy="12" r="2.5" /></>,
  pin: <><path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12Z" /><circle cx="12" cy="9" r="2.5" /></>,
};

export function Icon({ name, className = "h-6 w-6" }: { name: string; className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} aria-hidden {...P}>{paths[name] ?? paths.bike}</svg>;
}
