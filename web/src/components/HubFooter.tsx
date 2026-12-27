import {
  BookOpenIcon,
  CreditCardIcon,
  GraduationCapIcon,
  MessagesSquareIcon,
  TerminalIcon,
  VideoIcon,
} from 'lucide-react';
import { siDiscord, siGithub } from 'simple-icons';

import { currentLanguage, t } from '@/lib/i18n';

const DISCORD_URL = 'https://discord.gg/finki-studenti-810997107376914444';
const GITHUB_URL = 'https://github.com/finki-hub';

const platforms = [
  { href: 'https://courses.finki-hub.com', icon: BookOpenIcon, id: 'courses' },
  {
    href: 'https://recordings.finki-hub.com',
    icon: VideoIcon,
    id: 'recordings',
  },
  {
    href: 'https://theses.finki-hub.com',
    icon: GraduationCapIcon,
    id: 'theses',
  },
  {
    href: 'https://payments.finki-hub.com',
    icon: CreditCardIcon,
    id: 'payments',
  },
  { href: 'https://chat.finki-hub.com', icon: MessagesSquareIcon, id: 'chat' },
  { href: 'https://shell.finki-hub.com', icon: TerminalIcon, id: 'shell' },
] as const;

// Sorted by their names in the language.
const platformLinks = () => {
  const collator = new Intl.Collator(currentLanguage());

  return platforms
    .map(({ href, icon, id }) => ({
      href,
      icon,
      label: t.footer.platforms[id],
    }))
    .toSorted((left, right) => collator.compare(left.label, right.label));
};

const socials = [
  { href: GITHUB_URL, icon: siGithub },
  { href: DISCORD_URL, icon: siDiscord },
];

export const HubFooter = () => (
  <footer
    className="hub-footer mt-auto border-t bg-card print:hidden"
    id="hub-footer"
  >
    <div className="container mx-auto grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-3 py-5 text-sm text-muted-foreground lg:grid-cols-[auto_1fr_auto] 2xl:max-w-[1480px]">
      <a
        className="-ms-1 inline-flex w-fit items-center gap-1.5 rounded-sm py-1 text-base font-bold tracking-tight text-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        href="https://finki-hub.com"
      >
        <img
          alt=""
          className="size-8 object-contain"
          height={32}
          src="/logo.png"
          width={32}
        />
        {t.app.home}
      </a>
      <div className="col-span-full row-start-2 grid gap-1 text-pretty lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:border-s lg:ps-5">
        <p>{t.footer.disclaimer}</p>
      </div>
      <div className="col-start-2 row-start-1 flex items-center gap-2 lg:col-start-3">
        {socials.map(({ href, icon }) => (
          <a
            aria-label={icon.title}
            className="rounded-lg p-2 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            href={href}
            key={href}
            rel="noopener noreferrer"
            target="_blank"
          >
            <svg
              aria-hidden="true"
              className="size-5"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d={icon.path} />
            </svg>
          </a>
        ))}
      </div>
      <nav
        aria-label={t.footer.otherPlatforms}
        className="col-span-full grid gap-y-1 lg:grid-cols-subgrid lg:items-center"
      >
        <span className="font-medium">{t.footer.otherPlatforms}</span>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-foreground min-[23rem]:grid-cols-3 md:flex md:flex-wrap md:gap-x-6 lg:col-span-2 lg:ps-5">
          {platformLinks().map(({ href, icon: Icon, label }) => (
            <a
              className="inline-flex min-h-9 items-center gap-1.5 rounded-sm py-1.5 font-medium underline-offset-4 hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              href={href}
              key={href}
              rel="noopener noreferrer"
              target="_blank"
            >
              <Icon
                aria-hidden="true"
                className="size-4 shrink-0 text-primary"
              />
              {label}
            </a>
          ))}
        </div>
      </nav>
    </div>
  </footer>
);
