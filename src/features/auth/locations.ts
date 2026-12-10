// Same dataset and ordering as reffer-me/src/lib/locations.ts.
import { City, Country, State } from 'country-state-city';

export const countryOptions = Country.getAllCountries()
  .map(country => ({ value: country.isoCode, label: country.name }))
  .sort((a, b) => a.label.localeCompare(b.label, 'en'));

export function cityOptions(country: string) {
  return [...new Set((City.getCitiesOfCountry(country) ?? []).map(city => city.name))]
    .sort((a, b) => a.localeCompare(b, 'en')).map(name => ({ value: name, label: name }));
}

export function regionOptions(country: string) {
  const names = country === 'AE'
    ? ['Abu Dhabi', 'Dubai', 'Sharjah', 'Ajman', 'Umm Al Quwain', 'Ras Al Khaimah', 'Fujairah']
    : State.getStatesOfCountry(country).map(state => state.name);
  return names.map(name => ({ value: name, label: name }));
}

export function validCountryCity(country: string, city: string) {
  const cities = cityOptions(country);
  return countryOptions.some(option => option.value === country) && city.trim().length > 0 && city.trim().length <= 100
    && (!cities.length || cities.some(option => option.value === city));
}
