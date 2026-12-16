import { useCopy } from '@/i18n/provider';
import { View } from 'react-native';
import { editablePayout, UAE_WALLETS, type PayoutDetails, type PayoutField } from '../payout-details';
import { Copy, Field, FormFields, SelectField } from './ui';

export function PayoutFields({ value, onChange, errors = {}, disabled = false }: {
  value: PayoutDetails; onChange: (value: PayoutDetails) => void;
  errors?: Partial<Record<PayoutField, string>>; disabled?: boolean;
}) {
  const t = useCopy();
  const details = editablePayout(value);
  const wallet = details.method === 'LOCAL_WALLET';
  return <FormFields>
    <SelectField required label={t("Mode of payment")} value={wallet ? details.walletProvider ?? '' : 'BANK_TRANSFER'}
      options={[{ value: 'BANK_TRANSFER', label: t("Bank Transfer") }, ...UAE_WALLETS]} disabled={disabled}
      error={errors.paymentMethod || errors.walletProvider} onChange={method => onChange(method === 'BANK_TRANSFER'
        ? { method: 'BANK_TRANSFER', paymentMethod: 'Bank Transfer', holderName: details.holderName, bankName: '', accountNumber: '' }
        : { method: 'LOCAL_WALLET', holderName: details.holderName, walletProvider: method, walletNumber: '' })} />
    <Field required label={wallet ? t("Wallet holder name") : t("Account holder")} value={details.holderName} maxLength={200} editable={!disabled} error={errors.holderName}
      placeholder={t("Enter account or wallet holder name")} onChangeText={holderName => onChange({ ...details, holderName })} />
    {wallet ? <>
      <Field required label={t("Wallet mobile number")} value={details.walletNumber ?? ''} maxLength={30} keyboardType="phone-pad" editable={!disabled} error={errors.walletNumber}
        placeholder="+971 50 000 0000" onChangeText={walletNumber => onChange({ ...details, walletNumber })} />
      <Copy tone="muted" style={{ fontSize: 12 }}>{t("Enter the UAE mobile number registered with your selected wallet.")}</Copy>
    </> : <View style={{ gap: 12 }}>
      <Field required label={t("Bank name")} value={details.bankName ?? ''} maxLength={200} editable={!disabled} error={errors.bankName}
        placeholder={t("Enter your bank name")} onChangeText={bankName => onChange({ ...details, bankName })} />
      <Field required ltr label={t("Account / IBAN number")} value={details.accountNumber ?? ''} maxLength={50} editable={!disabled} error={errors.accountNumber}
        placeholder="AE07 0331 2345 6789 0123 456" onChangeText={accountNumber => onChange({ ...details, accountNumber })} />
    </View>}
  </FormFields>;
}
