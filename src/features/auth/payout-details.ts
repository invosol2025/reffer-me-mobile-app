// Keep aligned with reffer-me/src/features/freelancer/payout-details.ts.
export type PayoutDetails = {method:'BANK_TRANSFER'|'LOCAL_WALLET';holderName:string;paymentMethod?:string;accountNumber?:string;bankName?:string;iban?:string;walletProvider?:string;walletNumber?:string};
export type PayoutField='paymentMethod'|'accountNumber'|'holderName'|'bankName'|'iban'|'walletProvider'|'walletNumber';
export const UAE_WALLETS=[{value:'E_AND_MONEY',label:'e& money'},{value:'PAYIT',label:'Payit'},{value:'DU_PAY',label:'du Pay'}];
export const emptyPayout=(holderName=''):PayoutDetails=>({method:'BANK_TRANSFER',holderName,bankName:'',iban:'',walletProvider:'',walletNumber:''});
export function bankDetailsPayout(value:PayoutDetails):PayoutDetails {
 return {method:'BANK_TRANSFER',holderName:value.holderName,paymentMethod:value.paymentMethod??(value.method==='LOCAL_WALLET'?'UAE Local Wallet':'Bank Transfer'),bankName:value.bankName??walletLabel(value.walletProvider),accountNumber:value.accountNumber??value.iban??value.walletNumber??''};
}
export function normalizedPayout(value:PayoutDetails):PayoutDetails {
 if(value.paymentMethod!==undefined)return {method:'BANK_TRANSFER',paymentMethod:value.paymentMethod.trim(),holderName:value.holderName.trim(),bankName:value.bankName?.trim(),accountNumber:value.accountNumber?.trim()};
 return value.method==='BANK_TRANSFER'?{method:value.method,holderName:value.holderName.trim(),bankName:value.bankName?.trim(),iban:value.iban?.replace(/\s/g,'').toUpperCase()}:{method:value.method,holderName:value.holderName.trim(),walletProvider:value.walletProvider,walletNumber:value.walletNumber?.replace(/[\s()-]/g,'')};
}
export function payoutErrors(value:PayoutDetails):Partial<Record<PayoutField,string>> {
 const result:Partial<Record<PayoutField,string>>={};const p=normalizedPayout(value);
 if(p.holderName.length<2||p.holderName.length>200)result.holderName='Enter the account holder name (2–200 characters).';
 if(p.paymentMethod!==undefined){
  if(p.paymentMethod.length<2||p.paymentMethod.length>100)result.paymentMethod='Enter your payment method (2–100 characters).';
  if(!p.bankName||p.bankName.length<2||p.bankName.length>200)result.bankName='Enter your bank or wallet name.';
  if(!p.accountNumber||p.accountNumber.length>50)result.accountNumber='Enter your account, IBAN or wallet number (up to 50 characters).';
  return result;
 }
 if(p.method==='BANK_TRANSFER'){
  if(!p.bankName||p.bankName.length<2||p.bankName.length>200)result.bankName='Enter your bank name.';
  let valid=/^AE\d{21}$/.test(p.iban||'');
  if(valid){let remainder=0;const digits=p.iban!.slice(4)+'1014'+p.iban!.slice(2,4);for(const digit of digits)remainder=(remainder*10+Number(digit))%97;valid=remainder===1;}
  if(!valid)result.iban='Enter a valid UAE IBAN (AE followed by 21 digits).';
 }else{
  if(!UAE_WALLETS.some(w=>w.value===p.walletProvider))result.walletProvider='Choose a UAE wallet provider.';
  if(!/^\+9715[024568]\d{7}$/.test(p.walletNumber||''))result.walletNumber='Enter a valid UAE wallet mobile number.';
 }
 return result;
}
export const walletLabel=(value?:string)=>UAE_WALLETS.find(w=>w.value===value)?.label??value??'';

export function editablePayout(value:PayoutDetails):PayoutDetails {
 if(value.method==='LOCAL_WALLET')return {method:'LOCAL_WALLET',holderName:value.holderName,walletProvider:value.walletProvider,walletNumber:value.walletNumber};
 const legacyWallet=UAE_WALLETS.find(wallet=>[value.paymentMethod,value.bankName].some(label=>label?.trim().toLowerCase()===wallet.label.toLowerCase()));
 if(legacyWallet)return {method:'LOCAL_WALLET',holderName:value.holderName,walletProvider:legacyWallet.value,walletNumber:value.accountNumber??''};
 return {...bankDetailsPayout(value),paymentMethod:'Bank Transfer'};
}

export type PayoutAccount = { id: number; details: PayoutDetails };
