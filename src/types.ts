export interface BillingRule {
  startMonth: number
  endMonth: number | -1
  pricePerPeriod: number
  periodMonths: number
}

export interface Plan {
  id: string
  name: string
  color: string
  rules: BillingRule[]
  giftMonths: number
  deduction: number
  contractMonths: number
}

export interface AppSettings {
  theme: 'dark' | 'light'
  glass: boolean
}