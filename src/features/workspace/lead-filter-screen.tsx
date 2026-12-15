import { Redirect, useLocalSearchParams } from 'expo-router';
import { filterCampaign, filterStage } from './lead-filters';

// Preserve old links while opening filters on My Leads instead of a separate page.
export function LeadFilterScreen() {
  const params = useLocalSearchParams<{ stage?: string; campaign?: string }>();
  return <Redirect href={{ pathname: '/freelancer/leads', params: { stage: filterStage(params.stage), campaign: filterCampaign(params.campaign), filters: 'open' } }} />;
}
