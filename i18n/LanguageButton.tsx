import { Button } from '@app/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@app/components/ui/tooltip';
import { changeLanguage, labZh } from '@app/labLocale';
import { Languages } from 'lucide-react';

export default function LanguageButton() {
  const label = labZh ? '切换到英文 · Switch to English' : 'Switch to Chinese · 切换到简体中文';
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          onClick={changeLanguage}
          aria-label={label}
          className="h-11 shrink-0 gap-1 px-1.5 sm:h-9 sm:px-2"
        >
          <Languages className="hidden size-4 sm:block" aria-hidden="true" />
          <span className="text-xs font-medium" lang={labZh ? 'en' : 'zh-CN'}>
            {labZh ? 'EN' : '中文'}
          </span>
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}
