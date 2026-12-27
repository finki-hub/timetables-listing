import { GlobeIcon } from 'lucide-react';
import { useRef } from 'react';

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { isLanguage, type Language, languageNames } from '@/lib/i18n';

type LanguageSelectProps = {
  label: string;
  language: Language;
  setLanguage: (language: Language) => void;
};

const languages = Object.keys(languageNames).filter(isLanguage);

// The language menu of the FINKI Hub homepage.
const LanguageSelect = ({
  label,
  language,
  setLanguage,
}: LanguageSelectProps) => {
  const triggerRef = useRef<HTMLButtonElement>(null);
  // Radix restores focus from script, which browsers treat as keyboard focus,
  // so a mouse pick would otherwise leave the focus ring on the trigger.
  const usedPointerRef = useRef(false);
  const markPointer = () => {
    usedPointerRef.current = true;
  };
  const markKeyboard = () => {
    usedPointerRef.current = false;
  };

  return (
    <Select
      onValueChange={(value) => {
        if (isLanguage(value)) setLanguage(value);
      }}
      value={language}
    >
      <SelectTrigger
        aria-label={label}
        className="h-9 w-auto gap-1.5 px-2.5 font-medium hover:bg-accent hover:text-accent-foreground"
        onKeyDown={markKeyboard}
        onPointerDown={markPointer}
        ref={triggerRef}
      >
        <GlobeIcon
          aria-hidden="true"
          className="size-4 max-[23rem]:hidden"
        />
        <SelectValue>
          <span title={languageNames[language]}>{language.toUpperCase()}</span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent
        align="end"
        aria-label={label}
        className="min-w-48"
        onCloseAutoFocus={(event) => {
          if (!usedPointerRef.current) return;
          event.preventDefault();
          triggerRef.current?.focus({
            focusVisible: false,
            preventScroll: true,
          });
        }}
        onKeyDown={markKeyboard}
        onPointerDown={markPointer}
        onPointerDownOutside={markPointer}
      >
        <SelectGroup>
          <SelectLabel>{label}</SelectLabel>
          {languages.map((code) => (
            <SelectItem
              key={code}
              textValue={languageNames[code]}
              value={code}
            >
              <span lang={code}>{languageNames[code]}</span>
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
};

export { LanguageSelect };
