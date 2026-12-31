import { useId, useLayoutEffect, useRef, useState } from 'react';

import logo from '@app/assets/logo.svg';
import ApiSettingsModal from '@app/components/ApiSettingsModal';
import InfoModal from '@app/components/InfoModal';
import ThemeSelector from '@app/components/ThemeSelector';
import { IS_RUNNING_LOCALLY } from '@app/constants';
import {
  MODEL_AUDIT_ROUTES as audit,
  REDTEAM_ROUTES as red,
  ROUTES as routes,
  EVAL_ROUTES as runs,
} from '@app/constants/routes';
import LanguageButton from '@app/LanguageButton';
import { labZh } from '@app/labLocale';
import { ChevronDown, CircleHelp, Menu, Plus, Settings } from 'lucide-react';
import { Link, useLocation } from 'react-router';

const t = (zh: string, en: string) => (labZh ? zh : en);
const primary = [
  [runs.LIST, t('评估记录', 'Evaluations')],
  [routes.HISTORY, t('历史对比', 'History')],
  [routes.PROMPTS, t('提示词', 'Prompts')],
  [routes.DATASETS, t('数据集', 'Datasets')],
  [audit.SETUP, t('模型审计', 'Model audit')],
];
const secondary = [
  [runs.ROOT, t('最近一次评估', 'Latest evaluation')],
  [audit.LIST, t('扫描历史', 'Scan history')],
  [audit.ROOT, t('最近一次扫描', 'Latest scan')],
  [red.SETUP, t('红队测试', 'Red teaming')],
  [red.REPORTS, t('红队报告', 'Red team reports')],
  [routes.MEDIA, t('媒体库', 'Media library')],
];
const nativePopover = typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype;
function SiteLinks() {
  const { pathname, search } = useLocation();
  const id = useId();
  const row = useRef<HTMLElement>(null);
  const links = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [collapsed, collapse] = useState(false);
  const [expanded, expand] = useState(false);
  useLayoutEffect(() => {
    const slot = row.current;
    const list = links.current;
    if (!slot || !list) {
      return;
    }
    const measure = () => collapse(list.scrollWidth + 104 > slot.clientWidth);
    measure();
    const obs = new ResizeObserver(measure);
    obs.observe(slot);
    obs.observe(list);
    return () => obs.disconnect();
  }, []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: close disclosure on route or layout changes.
  useLayoutEffect(() => {
    const panel = menu.current;
    if (!panel) {
      return;
    }
    if (nativePopover && panel.matches(':popover-open')) {
      panel.hidePopover();
    }
    expand(false);
  }, [pathname, search, collapsed]);
  const active = (url: string) =>
    pathname === url ||
    (url === runs.LIST && pathname.startsWith(runs.ROOT + '/')) ||
    (url === audit.ROOT && pathname.startsWith(audit.ROOT + '/') && pathname !== audit.SETUP);
  const item = ([url, name]: string[]) => (
    <Link
      key={url}
      to={url}
      aria-current={active(url) ? 'page' : undefined}
      onClick={() => {
        if (nativePopover && menu.current?.matches(':popover-open')) {
          menu.current.hidePopover();
        }
        expand(false);
      }}
    >
      {name}
    </Link>
  );
  const toggleLabel = collapsed ? t('导航', 'Menu') : t('更多', 'More');
  return (
    <nav
      className="bp-nav"
      ref={row}
      aria-label={t('主导航', 'Primary')}
      data-compact={collapsed}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
          if (nativePopover && menu.current?.matches(':popover-open')) {
            menu.current.hidePopover();
          }
          expand(false);
        }
      }}
      onKeyDown={(event) => {
        if (!nativePopover && event.key === 'Escape') {
          expand(false);
          trigger.current?.focus();
        }
      }}
    >
      <div ref={links} className="bp-links">
        {primary.map(item)}
      </div>
      <button
        ref={trigger}
        type="button"
        className="bp-menu-trigger"
        aria-expanded={expanded}
        aria-controls={id}
        popoverTarget={nativePopover ? id : undefined}
        onClick={nativePopover ? undefined : () => expand(!expanded)}
      >
        {collapsed && <Menu aria-hidden="true" size={17} />} {toggleLabel}{' '}
        <ChevronDown aria-hidden="true" size={14} />
      </button>
      <div
        id={id}
        className="bp-menu"
        ref={menu}
        popover={nativePopover ? 'auto' : undefined}
        hidden={!nativePopover && !expanded}
        onToggle={(e) => expand(e.newState === 'open')}
      >
        {collapsed && primary.map(item)}
        {secondary.map(item)}
      </div>
    </nav>
  );
}
export default function Navigation() {
  const [info, setInfo] = useState(false);
  const [api, setApi] = useState(false);
  const { pathname } = useLocation();
  const create = pathname !== routes.SETUP && pathname !== runs.LIST;
  return (
    <>
      <a href="#bp-main" className="bp-skip">
        {t('跳至正文', 'Skip to content')}
      </a>
      <header className="bp-bar print:hidden">
        <div className="bp-bar-row">
          <Link to={routes.HOME} className="bp-mark" aria-label="Promptfoo">
            <img src={logo} alt="" width="30" height="30" />
            <span>promptfoo</span>
          </Link>
          <SiteLinks />
          <div className="bp-tools">
            {create && (
              <Link
                className="bp-new"
                aria-label={t('新建评估', 'New evaluation')}
                to={routes.SETUP}
              >
                <Plus size={17} aria-hidden="true" />
                <span>{t('新建评估', 'New evaluation')}</span>
              </Link>
            )}
            <button
              type="button"
              aria-label={t('关于', 'Information')}
              title={t('关于', 'Information')}
              onClick={() => setInfo(true)}
            >
              <CircleHelp size={18} aria-hidden="true" />
            </button>
            {IS_RUNNING_LOCALLY && (
              <button
                type="button"
                aria-label={t('API 与分享设置', 'API and Sharing Settings')}
                title={t('API 与分享设置', 'API and Sharing Settings')}
                onClick={() => setApi(true)}
              >
                <Settings size={18} aria-hidden="true" />
              </button>
            )}
            <LanguageButton />
            <ThemeSelector />
          </div>
        </div>
      </header>
      <InfoModal open={info} onClose={() => setInfo(false)} />
      <ApiSettingsModal open={api} onClose={() => setApi(false)} />
    </>
  );
}
