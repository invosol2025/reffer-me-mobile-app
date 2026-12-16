import { useCopy } from '@/i18n/provider';
import { useMemo } from 'react';
import { cityOptions, countryOptions, regionOptions } from '../locations';
import { Field, SelectField } from './ui';
import type { FormErrors } from '../validation';

type Location = { country: string; city: string; region?: string };
export function LocationFields({ value, onChange, errors = {}, disabled = false }: {
  value: Location; onChange: (value: Location) => void; errors?: FormErrors; disabled?: boolean;
}) {
  const t = useCopy();
  const cities = useMemo(() => cityOptions(value.country), [value.country]);
  const regions = useMemo(() => regionOptions(value.country), [value.country]);
  const regionLabel = value.country === 'AE' ? 'Emirate' : 'State / Region';
  return <>
    <SelectField required label={t("Country")} value={value.country} options={countryOptions} searchable disabled={disabled} error={errors.country}
      onChange={country => onChange({ ...value, country, city: '', ...(value.region !== undefined ? { region: '' } : {}) })} />
    {value.region !== undefined && (regions.length > 0
      ? <SelectField required label={regionLabel} value={value.region} options={regions} searchable disabled={disabled} error={errors.region} placeholder={t("Select a state or region")} onChange={region => onChange({ ...value, region })} />
      : <Field required label={regionLabel} value={value.region} maxLength={100} editable={!disabled} error={errors.region} placeholder={t("Enter your state or region")} onChangeText={region => onChange({ ...value, region })} />)}
    {cities.length > 0
      ? <SelectField required label={t("City")} value={value.city} options={cities} searchable disabled={disabled} error={errors.city} placeholder={t("Select a city")} onChange={city => onChange({ ...value, city })} />
      : <Field required label={t("City")} value={value.city} maxLength={100} editable={!disabled} error={errors.city} placeholder={t("Enter your city")} onChangeText={city => onChange({ ...value, city })} />}
  </>;
}
