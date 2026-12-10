import { Platform } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { countryFlags } from '../data/country-flags';

export function CountryFlag({ country }: { country: string }) {
  const xml = countryFlags[country];
  return xml ? <SvgXml xml={xml} width={24} height={16} {...(Platform.OS === 'web' ? {} : { accessible: false })} aria-hidden /> : null;
}
