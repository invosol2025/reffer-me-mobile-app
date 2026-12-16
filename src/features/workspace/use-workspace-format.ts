import { useLanguage } from '@/i18n/provider';
import { compactMoney, date, money, reward, type Campaign } from './domain';

export function useWorkspaceFormat() {
  const { locale } = useLanguage();
  return {
    date: (value?: string | null) => date(value, locale),
    money: (value?: string | number | null, currency?: string, decimals?: boolean) => money(value, currency, decimals, locale),
    compactMoney: (value?: string | number | null, currency?: string) => compactMoney(value, currency, locale),
    reward: (campaign: Campaign) => reward(campaign, locale),
  };
}
