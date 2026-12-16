import type { Activity, Campaign, Lead, Reward } from './domain';

type Read = <T>(path: string) => Promise<T>;
type Page = { hasMore?: boolean; nextPage?: number | null };
export type CustomerSearch = {
  campaigns: Pick<Campaign, 'id' | 'name' | 'lifecycle'>[];
  leads: Pick<Lead, 'id' | 'fullName' | 'stage' | 'campaignId'>[];
  navigation: { label: string; path: string }[];
  pagination?: Record<string, Page & { total?: number }>;
};
export async function searchCustomer(read: Read, query: string): Promise<CustomerSearch> {
  const result: CustomerSearch = { campaigns: [], leads: [], navigation: [] };
  for (let page = 1; ; page++) {
    const response = await read<CustomerSearch>(`/workspace/search?q=${encodeURIComponent(query)}&limit=100&page=${page}`);
    result.campaigns.push(...response.campaigns);
    result.leads.push(...response.leads);
    result.navigation = response.navigation;
    if (!Object.values(response.pagination ?? {}).some(group => group.hasMore)) return result;
  }
}
export async function readRewardStatement(read: Read, path: string): Promise<Reward> {
  const events: Activity[] = [];
  for (let page = 1; ; page++) {
    const response = await read<Reward & { eventsPage?: Page }>(`${path}?limit=100&page=${page}`);
    events.push(...(response.events ?? []));
    if (!response.eventsPage?.hasMore) return { ...response, events };
  }
}
export function percentageReward(lead?: Lead) {
  const reward = lead?.acceptedTermsSnapshot?.reward;
  return reward && (reward.kind ?? reward.rewardKind) === 'PERCENTAGE' ? reward : undefined;
}

export function notificationTarget(path?: string) {
  if (path === '/me/profile' || path === '/customer/profile') return '/customer/profile';
  const match = path?.match(/^\/(?:customer\/)?(leads|campaigns|rewards)\/(\d+)$/);
  return match ? `/customer/${match[1]}/${match[2]}` : undefined;
}
